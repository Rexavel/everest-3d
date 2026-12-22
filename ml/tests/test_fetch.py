import pytest

from everest_weather.altitude import BadForecast
from everest_weather.fetch import fetch_hours, forecast_url

from .sample import CHECKPOINTS, NOW, sample


def fetch(response):
    return fetch_hours(CHECKPOINTS, NOW, get=lambda _: response)


def test_every_checkpoint_has_every_hour():
    hours = fetch(sample())
    assert len(hours) == 8 * 11 * 24
    assert {h.checkpoint_id for h in hours} == {c["id"] for c in CHECKPOINTS}
    assert all(h.valid_time.tzinfo for h in hours)


def test_higher_camps_are_colder():
    at = {h.checkpoint_id: h.temperature_c for h in fetch(sample()) if h.valid_time.hour == 0}
    assert at["stop-7"] < at["stop-3"] < at["stop-0"]


def test_ranges_surround_the_forecast_and_are_never_negative():
    for h in fetch(sample()):
        assert h.temperature_low_c < h.temperature_c < h.temperature_high_c
        assert 0 <= h.wind_low_ms <= h.wind_ms <= h.wind_high_ms


def test_later_days_are_less_certain():
    hours = [h for h in fetch(sample()) if h.checkpoint_id == "stop-3" and h.valid_time > NOW]
    assert hours[-1].wind_high_ms > hours[0].wind_high_ms


@pytest.mark.parametrize("name", ["temperature_400hPa", "wind_speed_300hPa", "snowfall", "cloud_cover"])
def test_missing_value_fails_the_run(name):
    response = sample()
    response[4]["hourly"][name][100] = None
    with pytest.raises(BadForecast):
        fetch(response)


def test_missing_place_fails_the_run():
    with pytest.raises(BadForecast):
        fetch(sample()[:-1])


def test_error_response_fails_the_run():
    with pytest.raises(BadForecast):
        fetch({"error": True, "reason": "limit"})


def test_live_forecast_uses_the_model_the_correction_was_fitted_on():
    assert "models=gfs_seamless" in forecast_url(CHECKPOINTS)
