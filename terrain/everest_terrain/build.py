"""Build every static file for the mountain: uv run python -m everest_terrain.build"""

import json
import shutil
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from . import config
from .geo import distance_m
from .heights import encode_heights, read_grid
from .imagery import build_image
from .route import fetch_way, join_ways, snap_checkpoints
from .surface import save_detail, save_sky_view

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "cache"
OUTPUT = ROOT.parent / "web" / "public" / "data" / config.OUTPUT_ID


def download(url):
    path = CACHE / url.rsplit("/", 1)[-1]
    if not path.exists():
        partial = path.with_suffix(".part")
        request = urllib.request.Request(url, headers={"User-Agent": "terrain-builder/1.0"})
        with urllib.request.urlopen(request, timeout=120) as response, partial.open("wb") as out:
            shutil.copyfileobj(response, out)
        partial.rename(path)
    return path


def height_at(grid, lon, lat):
    b = config.BOUNDS
    col = (lon - b["west"]) / (b["east"] - b["west"]) * (config.COLS - 1)
    row = (b["north"] - lat) / (b["north"] - b["south"]) * (config.ROWS - 1)
    c, r = min(int(col), config.COLS - 2), min(int(row), config.ROWS - 2)
    fc, fr = col - c, row - r
    top = grid[r, c] * (1 - fc) + grid[r, c + 1] * fc
    bottom = grid[r + 1, c] * (1 - fc) + grid[r + 1, c + 1] * fc
    return top * (1 - fr) + bottom * fr


def write_report(grid, points, checkpoints, length_km):
    lines = [
        "# Terrain check", "",
        f"Route length: {length_km:.1f} km. "
        f"Terrain range: {grid.min():.0f} to {grid.max():.0f} m.", "",
        "| Checkpoint | Published (m) | Terrain (m) | Difference (m) | From route (m) |",
        "|---|---|---|---|---|",
    ]
    for c in checkpoints:
        lon, lat = points[c["pointIndex"]]
        terrain = height_at(grid, lon, lat)
        offset = distance_m((c["lon"], c["lat"]), (lon, lat))
        lines.append(
            f"| {c['name']} | {c['elevationM']:.0f} | {terrain:.0f} "
            f"| {terrain - c['elevationM']:+.0f} | {offset:.0f} |"
        )
    notes = ROOT / "report-notes.md"
    if notes.exists():
        lines += ["", notes.read_text().strip()]
    (ROOT / "report.md").write_text("\n".join(lines) + "\n")


def main():
    CACHE.mkdir(exist_ok=True)
    OUTPUT.mkdir(parents=True, exist_ok=True)

    with ThreadPoolExecutor(4) as pool:
        image = pool.submit(
            build_image, config.IMAGE_BANDS, config.BOUNDS, config.IMAGE_WIDTH,
            OUTPUT / "surface.webp",
        )
        tiles = list(pool.map(download, config.DEM_URLS))
        ways = list(pool.map(lambda w: fetch_way(w, CACHE), config.WAY_IDS))
        image.result()

    grid = read_grid(tiles, config.BOUNDS, config.COLS, config.ROWS)
    encoded, lo, hi = encode_heights(grid)
    (OUTPUT / "heights.bin").write_bytes(encoded.tobytes())
    cell_m = distance_m(
        (config.BOUNDS["west"], config.BOUNDS["south"]),
        (config.BOUNDS["west"], config.BOUNDS["north"]),
    ) / (config.ROWS - 1)
    save_sky_view(grid, cell_m, OUTPUT / "sky-view.webp")
    for name, urls in config.DETAIL.items():
        save_detail(*map(download, urls), OUTPUT / f"{name}-detail.webp")
    meta = {
        "cols": config.COLS, "rows": config.ROWS, **config.BOUNDS,
        "minM": round(lo, 3), "maxM": round(hi, 3), "imageYear": config.IMAGE_YEAR,
    }
    (OUTPUT / "terrain.json").write_text(json.dumps(meta))

    points = join_ways(ways)
    checkpoints = snap_checkpoints(points, config.CHECKPOINTS)
    route = {"name": config.NAME, "points": points, "checkpoints": checkpoints}
    (OUTPUT / "route.json").write_text(json.dumps(route, ensure_ascii=False))

    length_km = sum(distance_m(a, b) for a, b in zip(points, points[1:])) / 1000
    write_report(grid, points, checkpoints, length_km)
    total = sum(f.stat().st_size for f in OUTPUT.iterdir()) / 1e6
    print(f"Route {length_km:.1f} km, {total:.2f} MB in {OUTPUT}")


if __name__ == "__main__":
    main()
