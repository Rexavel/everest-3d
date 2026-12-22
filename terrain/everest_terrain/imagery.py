from concurrent.futures import ThreadPoolExecutor

import numpy as np
import rasterio
from PIL import Image
from rasterio.crs import CRS
from rasterio.transform import from_bounds
from rasterio.vrt import WarpedVRT
from rasterio.warp import Resampling

from .geo import project

REFLECTANCE_SCALE = 10_000


def tone_map(reflectance):
    """Turn surface reflectance into 8-bit sRGB, rolling off instead of clipping snow."""
    linear = 0.95 * (1 - np.exp(-1.6 * np.clip(reflectance, 0, None)))
    srgb = np.where(linear <= 0.0031308, linear * 12.92, 1.055 * linear ** (1 / 2.4) - 0.055)
    return np.round(np.clip(srgb, 0, 1) * 255).astype("uint8")


def _read_band(source, bounds, width, height):
    transform = from_bounds(
        bounds["west"], bounds["south"], bounds["east"], bounds["north"], width, height
    )
    # GDAL reads only the parts of the remote file that this window needs.
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR"), rasterio.open(source) as src:
        with WarpedVRT(
            src, crs=CRS.from_epsg(4326), transform=transform, width=width, height=height,
            resampling=Resampling.bilinear,
        ) as vrt:
            return vrt.read(1)


def build_image(bands, bounds, width, output):
    """Warp red, green and blue satellite bands onto the terrain area."""
    x0, _, z0 = project(bounds["west"], bounds["north"], 0, bounds)
    x1, _, z1 = project(bounds["east"], bounds["south"], 0, bounds)
    height = round(width * (z1 - z0) / (x1 - x0))
    with ThreadPoolExecutor(3) as pool:
        rgb = np.stack(list(pool.map(lambda b: _read_band(b, bounds, width, height), bands)))
    empty = float((rgb.max(axis=0) == 0).mean())
    if empty > 0.001:
        raise ValueError(f"{empty:.1%} of the satellite image is empty")
    pixels = tone_map(rgb / REFLECTANCE_SCALE)
    Image.fromarray(np.moveaxis(pixels, 0, -1)).save(output, quality=82, method=6)
