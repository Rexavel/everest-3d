import type { Area, Vec3 } from "./types";

const METRES_PER_DEGREE = 111_320;
export const METRES_PER_UNIT = 100;

/** Longitude/latitude to scene units. terrain/everest_terrain/geo.py must match this. */
export function project(lon: number, lat: number, elevM: number, area: Area): Vec3 {
  const lon0 = (area.west + area.east) / 2;
  const lat0 = (area.south + area.north) / 2;
  const scale = METRES_PER_DEGREE / METRES_PER_UNIT;
  return [
    (lon - lon0) * scale * Math.cos((lat0 * Math.PI) / 180),
    elevM / METRES_PER_UNIT,
    -(lat - lat0) * scale,
  ];
}
