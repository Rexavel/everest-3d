import pytest

from everest_terrain.geo import project

BOUNDS = {"west": 86.79, "south": 27.945, "east": 86.99, "north": 28.045}


def test_centre_projects_to_origin():
    assert project(86.89, 27.995, 5000, BOUNDS) == pytest.approx((0, 50, 0))


def test_north_is_negative_z_and_east_is_positive_x():
    x, _, z = project(86.90, 28.005, 0, BOUNDS)
    assert x > 0 and z < 0


def test_one_unit_is_100_metres_north_to_south():
    _, _, z = project(86.89, 27.995 - 0.01, 0, BOUNDS)
    assert z == pytest.approx(11.132)
