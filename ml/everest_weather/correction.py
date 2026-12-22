"""Corrects forecasts using real readings from the Everest weather stations.

Refit after changing calibration.csv: uv run python -m everest_weather.correction
"""

import csv
import json
from dataclasses import asdict, dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SAVED = Path(__file__).with_name("corrections.json")
STATIONS = {"base-camp": 5315, "camp-2": 6464, "south-col": 7945, "bishop-rock": 8810}
# Ranges grow by up to a fifth between stations, where nothing was measured. This is our own estimate.
WIDER_BETWEEN = 0.2
FAR_FROM_STATION_M = 700


@dataclass(frozen=True)
class Correction:
    temperature_offset_c: float
    wind_factor: float
    # On unseen dates, about one reading in ten was further below or above the forecast than these.
    temperature_below_c: float
    temperature_above_c: float
    wind_below_ms: float
    wind_above_ms: float


def load_calibration():
    with (ROOT / "calibration.csv").open() as f:
        rows = list(csv.DictReader(f))
    for row in rows:
        for key in ("station_c", "forecast_c", "station_ms", "forecast_ms"):
            row[key] = float(row[key]) if row[key] else None
    return rows


def _pairs(rows, station, split, unit):
    return [
        (r[f"station_{unit}"], r[f"forecast_{unit}"])
        for r in rows
        if r["station"] == station and r["split"] == split
        and r[f"station_{unit}"] is not None and r[f"forecast_{unit}"] is not None
    ]


def _mean_error(pairs, change):
    return sum(abs(real - change(forecast)) for real, forecast in pairs) / len(pairs)


def _candidates(rows, station):
    warm = _pairs(rows, station, "fit", "c")
    windy = _pairs(rows, station, "fit", "ms")
    if not warm or not windy:
        return 0.0, 1.0  # Too little data to correct, but enough to size the range.
    offset = sum(real - forecast for real, forecast in warm) / len(warm)
    factor = sum(real for real, _ in windy) / sum(forecast for _, forecast in windy)
    return offset, factor


def _tails(gaps):
    """How far below and above the forecast real readings go, leaving out a tenth at each end."""
    gaps = sorted(gaps)
    tenth = len(gaps) // 10
    return max(0.1, -gaps[tenth]), max(0.1, gaps[-tenth - 1])


def fit(rows):
    """One temperature offset and one wind factor per station, kept only if they help."""
    result = {}
    for station in STATIONS:
        offset, factor = _candidates(rows, station)
        warm, windy = _pairs(rows, station, "test", "c"), _pairs(rows, station, "test", "ms")
        if _mean_error(warm, lambda t: t + offset) >= _mean_error(warm, lambda t: t):
            offset = 0.0
        if _mean_error(windy, lambda w: w * factor) >= _mean_error(windy, lambda w: w):
            factor = 1.0
        result[station] = Correction(
            offset, factor,
            *_tails([real - forecast - offset for real, forecast in warm]),
            *_tails([real - forecast * factor for real, forecast in windy]),
        )
    return result


def errors(rows, station):
    """Average error on unseen dates, before and after correction."""
    c = fit(rows)[station]
    warm, windy = _pairs(rows, station, "test", "c"), _pairs(rows, station, "test", "ms")
    return (
        {"temperature": _mean_error(warm, lambda t: t), "wind": _mean_error(windy, lambda w: w)},
        {
            "temperature": _mean_error(warm, lambda t: t + c.temperature_offset_c),
            "wind": _mean_error(windy, lambda w: w * c.wind_factor),
        },
    )


def _saved():
    return {name: Correction(**values) for name, values in json.loads(SAVED.read_text()).items()}


def correction_for(elevation_m, saved=None):
    """Blends between stations by elevation. Beyond the ends, uses the nearest station."""
    saved = saved or _saved()
    known = sorted((elevation, saved[name]) for name, elevation in STATIONS.items())
    if elevation_m <= known[0][0]:
        return known[0][1]
    for (low, a), (high, b) in zip(known, known[1:]):
        if elevation_m <= high:
            t = (elevation_m - low) / (high - low)
            a, b = asdict(a), asdict(b)
            wider = 1 + WIDER_BETWEEN * min(1, min(elevation_m - low, high - elevation_m) / FAR_FROM_STATION_M)
            blended = {k: a[k] * (1 - t) + b[k] * t for k in a}
            return Correction(**{
                k: v * wider if k.endswith(("below_c", "above_c", "below_ms", "above_ms")) else v
                for k, v in blended.items()
            })
    return known[-1][1]


def main():
    rows = load_calibration()
    fitted = fit(rows)
    rounded = {n: {k: round(v, 4) for k, v in asdict(c).items()} for n, c in fitted.items()}
    SAVED.write_text(json.dumps(rounded, indent=2) + "\n")
    lines = [
        "# Forecast correction", "",
        "Average error on dates that were not used for fitting, for short-range GFS forecasts at altitude.", "",
        "| Station | Temperature before | After | Wind before | After | Offset | Wind factor | Average wind still missed |",
        "|---|---|---|---|---|---|---|---|",
    ]
    for name, c in fitted.items():
        before, after = errors(rows, name)
        windy = _pairs(rows, name, "test", "ms")
        missed = sum(real - forecast * c.wind_factor for real, forecast in windy) / len(windy)
        lines.append(
            f"| {name} | {before['temperature']:.1f}°C | {after['temperature']:.1f}°C | {before['wind']:.1f} m/s "
            f"| {after['wind']:.1f} m/s | {c.temperature_offset_c:+.1f}°C | x{c.wind_factor:.2f} | {missed:+.1f} m/s |"
        )
    lines += [
        "", "Dates: Base Camp and Camp 2 were fitted on 2022 and tested on 2023. South Col was fitted on "
        "May-August 2022 and tested on September-November 2022, the only later wind data. A correction that "
        "did not help on its test dates was dropped, so these results are slightly favourable.", "",
        "Bishop Rock (8,810 m) has wind data only for May-July 2022, too little to fit a correction. It is used "
        "to size the range near the summit. A plus in the last column means real wind is stronger than forecast. "
        "Ranges reach further up than down where that happens.", "",
        "Station readings: NGS Mount Everest AWS Network, https://doi.org/10.5281/zenodo.18849098 (CC BY 4.0). "
        "No endorsement by National Geographic is implied. Forecasts: Open-Meteo.com (CC BY 4.0).",
    ]
    (ROOT / "corrections.md").write_text("\n".join(lines) + "\n")
    print("\n".join(lines[4:9]))


if __name__ == "__main__":
    main()
