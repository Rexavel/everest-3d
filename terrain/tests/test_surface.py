import numpy as np

from everest_terrain.surface import pack_detail, sky_view


def test_flat_ground_sees_the_whole_sky():
    assert np.allclose(sky_view(np.full((20, 20), 5000.0), 30.0), 1.0)


def test_valley_floor_sees_less_sky_than_the_ridge():
    x = np.abs(np.arange(41) - 20) * 30.0  # a V-shaped valley with 45 degree walls
    view = sky_view(np.repeat(x[None, :], 41, axis=0), 30.0)
    assert view[20, 20] < 0.75
    assert view[20, 1] > view[20, 20] + 0.15
    assert view.min() >= 0 and view.max() <= 1


def test_packed_detail_keeps_normals_and_evens_out_brightness():
    colour = np.full((8, 8, 3), 90, dtype="uint8")
    colour[:4] = 130
    normal = np.zeros((8, 8, 3), dtype="uint8") + np.array([128, 200, 255], dtype="uint8")
    packed = pack_detail(colour, normal)
    assert (packed[..., 0] == 128).all() and (packed[..., 1] == 200).all()
    assert abs(packed[..., 2].mean() - 128) < 2
    assert packed[0, 0, 2] > packed[7, 0, 2]
