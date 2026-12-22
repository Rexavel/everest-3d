"""Weather at a camp's real altitude, blended between pressure levels.

Surface forecasts are far too calm high on Everest, because the forecast model's ground there is
thousands of metres too low.
"""

import math


class BadForecast(Exception):
    """The forecast is incomplete or makes no sense, so it must not be published."""


def _bracket(heights_m, altitude_m):
    order = sorted(range(len(heights_m)), key=lambda i: heights_m[i])
    for a, b in zip(order, order[1:]):
        if heights_m[a] <= altitude_m <= heights_m[b]:
            return a, b, (altitude_m - heights_m[a]) / (heights_m[b] - heights_m[a])
    raise BadForecast(f"{altitude_m:.0f} m is outside the forecast levels")


def at_altitude(heights_m, values, altitude_m):
    a, b, t = _bracket(heights_m, altitude_m)
    return values[a] + (values[b] - values[a]) * t


def wind_direction_at(heights_m, speeds, directions, altitude_m):
    """Direction the wind comes from. Blended as arrows, so 350 and 10 degrees meet at 0."""
    east = [s * math.sin(math.radians(d)) for s, d in zip(speeds, directions)]
    north = [s * math.cos(math.radians(d)) for s, d in zip(speeds, directions)]
    x, y = at_altitude(heights_m, east, altitude_m), at_altitude(heights_m, north, altitude_m)
    return math.degrees(math.atan2(x, y)) % 360
