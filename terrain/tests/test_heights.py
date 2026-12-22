import numpy as np
import pytest

from everest_terrain.heights import decode_heights, encode_heights, read_grid


def test_heights_round_trip_within_10_cm():
    grid = np.linspace(4800, 8800, 641 * 385).reshape(385, 641)
    encoded, lo, hi = encode_heights(grid)
    assert encoded.dtype == np.dtype("<u2")
    assert np.abs(decode_heights(encoded, lo, hi) - grid).max() < 0.1


def test_encode_rejects_missing_elevation():
    with pytest.raises(ValueError):
        encode_heights(np.array([[5000.0, np.nan]]))


def _write_tile(path, south):
    """A 1-degree tile on the Copernicus grid, holding a plane that rises northwards."""
    import rasterio
    from rasterio.transform import Affine

    size, step = 360, 1 / 360
    top = south + 1 + step / 2
    lats = top - step * (np.arange(size) + 0.5)
    data = np.repeat((lats * 100_000 - 2_700_000)[:, None], size, axis=1).astype("float32")
    with rasterio.open(
        path, "w", driver="GTiff", width=size, height=size, count=1, dtype="float32",
        crs="EPSG:4326", transform=Affine(step, 0, 86 - step / 2, 0, -step, top),
    ) as out:
        out.write(data, 1)


def test_no_seam_where_two_tiles_meet(tmp_path):
    _write_tile(tmp_path / "south.tif", 27)
    _write_tile(tmp_path / "north.tif", 28)
    bounds = {"west": 86.4, "south": 27.9437, "east": 86.6, "north": 28.0437}
    grid = read_grid([tmp_path / "south.tif", tmp_path / "north.tif"], bounds, 21, 41)
    expected = np.linspace(28.0437, 27.9437, 41) * 100_000 - 2_700_000
    assert np.abs(grid - expected[:, None]).max() < 2
