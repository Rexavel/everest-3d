import pytest

from everest_weather.correction import correction_for, errors, fit, load_calibration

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
    assert correction_for(8849) == high
