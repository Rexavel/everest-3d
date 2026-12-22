"""Everything specific to Everest. A new mountain needs a new version of this file."""

NAME = "Everest South Col route"
OUTPUT_ID = "everest"

BOUNDS = {"west": 86.79, "south": 27.945, "east": 86.99, "north": 28.045}
COLS, ROWS = 641, 385

_DEM = "https://copernicus-dem-30m.s3.amazonaws.com/{0}/{0}.tif"
DEM_URLS = [
    _DEM.format("Copernicus_DSM_COG_10_N27_00_E086_00_DEM"),
    _DEM.format("Copernicus_DSM_COG_10_N28_00_E086_00_DEM"),
]

# Red, green and blue reflectance. The ready-made colour image clips snow to white.
_SCENE = (
    "https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/"
    "45/R/VM/2025/11/S2B_45RVM_20251117_0_L2A/"
)
IMAGE_BANDS = [_SCENE + band for band in ("B04.tif", "B03.tif", "B02.tif")]
IMAGE_YEAR = 2025
IMAGE_WIDTH = 2048

# OpenStreetMap ways, Base Camp to summit, in climbing order.
WAY_IDS = [759644765, 1248164526, 1380301536, 1576804925, 1576804926, 518618562]


def _cp(id_, name, elevation, lat, lon):
    return {"id": id_, "name": name, "elevationM": elevation, "lon": lon, "lat": lat}


CHECKPOINTS = [
    _cp("base-camp", "Everest Base Camp", 5364, 27.9997, 86.8488),
    _cp("camp-1", "Camp 1", 6060, 27.9864, 86.8765),
    _cp("camp-2", "Camp 2", 6400, 27.9816, 86.8991),
    _cp("camp-3", "Camp 3", 7100, 27.9689, 86.9178),
    _cp("camp-4", "Camp 4 (South Col)", 7920, 27.9734, 86.9303),
    _cp("balcony", "The Balcony", 8400, 27.9823, 86.9290),
    _cp("south-summit", "South Summit", 8749, 27.9850, 86.9254),
    _cp("summit", "Summit", 8848.86, 27.9881, 86.9252),
]

# Close-up surface detail from Poly Haven (CC0, no credit required).
_TEXTURE = "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/{0}/{0}_{1}_1k.jpg"
DETAIL = {
    name: [_TEXTURE.format(asset, kind) for kind in ("diff", "nor_gl")]
    for name, asset in {"rock": "aerial_rocks_02", "snow": "snow_02"}.items()
}
