import json
import urllib.parse
import urllib.request
from dataclasses import dataclass
from datetime import UTC, datetime

from .altitude import BadForecast, at_altitude, wind_direction_at
from .correction import correction_for

LEVELS = (300, 400, 500, 600)
# Named on purpose. The correction was fitted on GFS, and Open-Meteo's default model is a different one.
MODEL = "gfs_seamless"
_AT_LEVELS = ("geopotential_height", "temperature", "wind_speed", "wind_direction")
VARIABLES = [f"{kind}_{level}hPa" for kind in _AT_LEVELS for level in LEVELS] + ["snowfall", "cloud_cover"]
# Forecasts get less certain with time. Ranges widen by a tenth per day, which is our own estimate
# until enough saved forecasts have been scored.
WIDER_PER_DAY = 0.1


@dataclass(frozen=True)
class Hour:
    checkpoint_id: str
    valid_time: datetime
    temperature_c: float
    temperature_low_c: float
    temperature_high_c: float
    wind_ms: float
    wind_low_ms: float
    wind_high_ms: float
    wind_direction_deg: float
    snowfall_cm: float
    cloud_percent: float


def http_get(url):
    with urllib.request.urlopen(url, timeout=60) as response:
        return json.load(response)


def forecast_url(checkpoints):
    joined = lambda key: ",".join(str(c[key]) for c in checkpoints)
    query = {
        "latitude": joined("lat"), "longitude": joined("lon"), "elevation": joined("elevationM"),
        "hourly": ",".join(VARIABLES), "past_days": 3, "forecast_days": 8,
        "wind_speed_unit": "ms", "timezone": "GMT", "models": MODEL,
    }
    return "https://api.open-meteo.com/v1/forecast?" + urllib.parse.urlencode(query, safe=",")


def fetch_hours(checkpoints, now, get=http_get):
    """Every hour at every checkpoint, or BadForecast. Never a partial answer."""
    response = get(forecast_url(checkpoints))
    if not isinstance(response, list) or len(response) != len(checkpoints):
        raise BadForecast("Open-Meteo did not return every checkpoint")
    return [hour for c, place in zip(checkpoints, response) for hour in _hours(c, place, now)]


def _hours(checkpoint, place, now):
    hourly = place.get("hourly", {})
    times = hourly.get("time", [])
    for name in VARIABLES:
        values = hourly.get(name, [])
        if not times or len(values) != len(times) or None in values:
            raise BadForecast(f"{name} has missing values at {checkpoint['id']}")

    altitude = checkpoint["elevationM"]
    fix = correction_for(altitude)
    for i, time in enumerate(times):
        level = lambda kind: [hourly[f"{kind}_{p}hPa"][i] for p in LEVELS]
        heights = level("geopotential_height")
        valid_time = datetime.fromisoformat(time).replace(tzinfo=UTC)
        days_ahead = max(0.0, (valid_time - now).total_seconds() / 86400)
        wider = 1 + WIDER_PER_DAY * days_ahead
        temperature = at_altitude(heights, level("temperature"), altitude) + fix.temperature_offset_c
        wind = at_altitude(heights, level("wind_speed"), altitude) * fix.wind_factor
        yield Hour(
            checkpoint["id"], valid_time,
            temperature, temperature - fix.temperature_below_c * wider, temperature + fix.temperature_above_c * wider,
            wind, max(0.0, wind - fix.wind_below_ms * wider), wind + fix.wind_above_ms * wider,
            wind_direction_at(heights, level("wind_speed"), level("wind_direction"), altitude),
            max(0.0, hourly["snowfall"][i]), min(100.0, max(0.0, hourly["cloud_cover"][i])),
        )
