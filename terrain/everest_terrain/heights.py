import numpy as np
import rasterio
from rasterio.crs import CRS
from rasterio.merge import merge
from rasterio.transform import Affine
from rasterio.warp import Resampling, reproject

WGS84 = CRS.from_epsg(4326)


def encode_heights(grid):
    """Pack metres into uint16. Returns (encoded, lowest, highest)."""
    if not np.isfinite(grid).all():
        raise ValueError("Elevation grid has missing values")
    lo, hi = float(grid.min()), float(grid.max())
    span = hi - lo or 1.0
    return np.round((grid - lo) / span * 65535).astype("<u2"), lo, hi


def decode_heights(encoded, lo, hi):
    return lo + encoded.astype(float) / 65535 * (hi - lo)


def read_grid(paths, bounds, cols, rows):
    """Sample elevation so the first and last samples sit exactly on the bounds."""
    dx = (bounds["east"] - bounds["west"]) / (cols - 1)
    dy = (bounds["north"] - bounds["south"]) / (rows - 1)
    target = Affine(dx, 0, bounds["west"] - dx / 2, 0, -dy, bounds["north"] + dy / 2)

    # Merge whole tiles on their own grid. Cropping here would shift one tile against the other.
    sources = [rasterio.open(p) for p in paths]
    try:
        mosaic, transform = merge(sources, nodata=np.nan, dtype="float32")
    finally:
        for source in sources:
            source.close()

    grid = np.full((rows, cols), np.nan, dtype="float32")
    reproject(
        mosaic[0], grid, src_transform=transform, src_crs=WGS84, src_nodata=np.nan,
        dst_transform=target, dst_crs=WGS84, dst_nodata=np.nan, resampling=Resampling.bilinear,
    )
    return grid.astype(float)
