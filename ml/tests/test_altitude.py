import pytest

from everest_weather.altitude import BadForecast, at_altitude, wind_direction_at


def test_blends_between_levels():
    assert at_altitude([7500, 9500], [-20, -40], 8500) == pytest.approx(-30)


def test_level_order_does_not_matter():
    assert at_altitude([9500, 7500], [-40, -20], 8000) == pytest.approx(-25)


def test_altitude_outside_levels_is_an_error():
    with pytest.raises(BadForecast):
        at_altitude([7500, 9500], [-20, -40], 3000)


def test_direction_blends_across_north():
    d = wind_direction_at([0, 100], [10, 10], [350, 10], 50)
    assert min(d, 360 - d) == pytest.approx(0, abs=0.01)
    assert 0 <= d <= 360
