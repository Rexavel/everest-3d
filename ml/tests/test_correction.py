import pytest

from everest_weather.correction import STATIONS, correction_for, errors, fit, load_calibration

ROWS = load_calibration()


@pytest.mark.parametrize("station", ["base-camp", "camp-2", "south-col"])
def test_correction_never_hurts_on_unseen_dates(station):
    before, after = errors(ROWS, station)
    assert after["temperature"] <= before["temperature"]
    assert after["wind"] <= before["wind"]


def test_fitting_and_testing_dates_never_mix():
    for station in ("base-camp", "camp-2", "south-col"):
        fitted = {r["time"] for r in ROWS if r["station"] == station and r["split"] == "fit"}
        tested = {r["time"] for r in ROWS if r["station"] == station and r["split"] == "test"}
        assert fitted and tested and max(fitted) < min(tested)


def test_saved_corrections_match_a_fresh_fit():
    saved, fresh = correction_for(7945), fit(ROWS)["south-col"]
    assert saved.wind_factor == pytest.approx(fresh.wind_factor, abs=0.001)


def test_camps_between_stations_are_blended():
    low, middle, high = correction_for(6464), correction_for(7200), correction_for(7945)
    assert min(low.wind_factor, high.wind_factor) <= middle.wind_factor <= max(low.wind_factor, high.wind_factor)


def test_ranges_hold_most_real_readings():
    """About one reading in ten may fall beyond each end, even high on the mountain."""
    for station, elevation in STATIONS.items():
        c = correction_for(elevation)
        gaps = [
            r["station_ms"] - r["forecast_ms"] * c.wind_factor
            for r in ROWS if r["station"] == station and r["split"] == "test" and r["station_ms"] is not None
        ]
        above = sum(g > c.wind_above_ms for g in gaps) / len(gaps)
        below = sum(-g > c.wind_below_ms for g in gaps) / len(gaps)
        assert above <= 0.11 and below <= 0.11, station


def test_ranges_are_wider_away_from_a_station():
    at_station, away = correction_for(6464), correction_for(7100)
    blend = (7100 - 6464) / (7945 - 6464)
    plain = at_station.wind_above_ms * (1 - blend) + correction_for(7945).wind_above_ms * blend
    assert away.wind_above_ms > plain
