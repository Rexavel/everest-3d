"""Builds calibration.csv from downloaded station readings and past forecasts in ml/cache.

Only needed to change the calibration: uv run python -m everest_weather.calibrate
"""

import csv
import json

from .altitude import at_altitude
from .correction import ROOT, STATIONS
from .fetch import LEVELS

FILES = {
    "base-camp": "QC_Base_Camp_Rover.csv",
    "camp-2": "QC_CampII_May2019_April2025rhi.csv",
    "south-col": "QC_SC_May2022_April2025rhi.csv",
    "bishop-rock": "QC_BR_May2022_to_Jan2024rhi.csv",
}
# Dates from here on are only used for testing.
TEST_FROM = {"base-camp": "2023", "camp-2": "2023", "south-col": "2022-09", "bishop-rock": "2022"}
# 200 m apart, so both use the same forecast column at different altitudes.
FORECAST_FROM = {"bishop-rock": "south-col"}


def reading(row, *names):
    """The first usable value. Faulty readings are stored as -999."""
    for name in names:
        try:
            value = float(row.get(name) or "nan")
        except ValueError:
            continue
        if value > -900:
            return round(value, 2)
    return None


def main():
    rows = []
    for station, name in FILES.items():
        with (ROOT / "cache/stations" / name).open(encoding="utf-8-sig") as f:
            real = {r["TIMESTAMP"][:13]: r for r in csv.DictReader(f)}
        for path in sorted((ROOT / "cache/forecasts").glob(f"{FORECAST_FROM.get(station, station)}_*.json")):
            hourly = json.loads(path.read_text())["hourly"]
            for i, time in enumerate(hourly["time"]):
                row = real.get(time.replace("T", " ")[:13])
                if row is None or int(time[11:13]) % 3:
                    continue
                heights = [hourly[f"geopotential_height_{level}hPa"][i] for level in LEVELS]
                if None in heights:
                    continue
                value = lambda kind: round(
                    at_altitude(heights, [hourly[f"{kind}_{level}hPa"][i] for level in LEVELS], STATIONS[station]), 2
                )
                rows.append({
                    "station": station, "time": time, "split": "test" if time >= TEST_FROM[station] else "fit",
                    "station_c": reading(row, "T_HMP"), "forecast_c": value("temperature"),
                    "station_ms": reading(row, "WS", "WS_2"), "forecast_ms": value("wind_speed"),
                })
    with (ROOT / "calibration.csv").open("w", newline="") as f:
        writer = csv.DictWriter(f, rows[0].keys(), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)
    print(len(rows), "rows")


if __name__ == "__main__":
    main()
