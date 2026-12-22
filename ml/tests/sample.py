"""A made-up Open-Meteo response with the same shape as the real one."""

from datetime import UTC, datetime, timedelta

START = datetime(2026, 12, 20, tzinfo=UTC)
NOW = datetime(2026, 12, 23, 9, 23, tzinfo=UTC)
CHECKPOINTS = [{"id": f"stop-{i}", "lat": 28.0, "lon": 86.9, "elevationM": 5400 + 490 * i} for i in range(8)]
LEVELS = {300: 9500.0, 400: 7500.0, 500: 5800.0, 600: 4300.0}


def sample():
    hours = 11 * 24
    hourly = {"time": [(START + timedelta(hours=h)).strftime("%Y-%m-%dT%H:%M") for h in range(hours)]}
    for level, height in LEVELS.items():
        hourly[f"geopotential_height_{level}hPa"] = [height] * hours
        hourly[f"temperature_{level}hPa"] = [30 - height / 125] * hours
        hourly[f"wind_speed_{level}hPa"] = [height / 500] * hours
        hourly[f"wind_direction_{level}hPa"] = [270.0] * hours
    hourly["snowfall"] = [0.5] * hours
    hourly["cloud_cover"] = [40] * hours
    return [{"hourly": {k: list(v) for k, v in hourly.items()}} for _ in CHECKPOINTS]
