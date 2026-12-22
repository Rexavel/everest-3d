"""Extra surface detail: how open each point is to the sky, and close-up rock and snow."""

import numpy as np
from PIL import Image


def sky_view(grid, cell_m, reach=48, directions=16):
    """Share of the sky visible from each point, from 0 to 1. Darkens valleys and gullies."""
    rows, cols = grid.shape
    r, c = np.mgrid[0:rows, 0:cols]
    blocked = np.zeros_like(grid)
    steps = np.unique(np.round(np.geomspace(1, reach, 14)).astype(int))
    for angle in np.arange(directions) * 2 * np.pi / directions:
        steepest = np.zeros_like(grid)
        for step in steps:
            rr = np.clip(np.round(r + np.sin(angle) * step).astype(int), 0, rows - 1)
            cc = np.clip(np.round(c + np.cos(angle) * step).astype(int), 0, cols - 1)
            distance = np.hypot(rr - r, cc - c) * cell_m
            rise = np.divide(grid[rr, cc] - grid, distance, out=np.zeros_like(grid), where=distance > 0)
            steepest = np.maximum(steepest, rise)
        blocked += steepest**2 / (1 + steepest**2)  # sin squared of the horizon angle
    return 1 - blocked / directions


def pack_detail(colour, normal):
    """One image holding a normal map (red, green) and brightness variation (blue)."""
    luminance = colour.astype(float) @ np.array([0.2126, 0.7152, 0.0722])
    spread = luminance.std() or 1.0
    variation = np.clip(128 + (luminance - luminance.mean()) / spread * 42, 0, 255)
    return np.dstack([normal[..., 0], normal[..., 1], np.round(variation).astype("uint8")])


def save_sky_view(grid, cell_m, output):
    view = sky_view(grid, cell_m)
    Image.fromarray(np.round(view * 255).astype("uint8")).save(output, quality=88, method=6)


def save_detail(colour_path, normal_path, output):
    colour = np.asarray(Image.open(colour_path).convert("RGB"))
    normal = np.asarray(Image.open(normal_path).convert("RGB"))
    Image.fromarray(pack_detail(colour, normal)).save(output, quality=84, method=6)
