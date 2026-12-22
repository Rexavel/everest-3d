"""Longitude/latitude to scene units. web/src/lib/geo.ts must match this."""

import math

METRES_PER_DEGREE = 111_320
METRES_PER_UNIT = 100


def project(lon, lat, elev_m, bounds):
    """Return (x east, y up, z south); one unit is 100 m."""
    lon0 = (bounds["west"] + bounds["east"]) / 2
    lat0 = (bounds["south"] + bounds["north"]) / 2
    x = (lon - lon0) * METRES_PER_DEGREE * math.cos(math.radians(lat0)) / METRES_PER_UNIT
    z = -(lat - lat0) * METRES_PER_DEGREE / METRES_PER_UNIT
    return x, elev_m / METRES_PER_UNIT, z


def distance_m(a, b):
    """Ground distance between two nearby (lon, lat) points."""
    scale = math.cos(math.radians((a[1] + b[1]) / 2))
    return math.hypot(
        (a[0] - b[0]) * METRES_PER_DEGREE * scale, (a[1] - b[1]) * METRES_PER_DEGREE
    )
