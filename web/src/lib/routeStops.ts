import { project } from "./geo";
import type { Checkpoint, RouteData } from "./types";

export type RouteStop = Checkpoint & {
  /** Distance along the route to the next checkpoint. 0 at the last one. */
  kmToNext: number;
};

/** Checkpoints with the distance between them. Needs only the route file, not the terrain. */
export function withDistances({ points, checkpoints }: RouteData): RouteStop[] {
  const [lon0, lat0] = points[0];
  const area = { west: lon0, east: lon0, south: lat0, north: lat0 };
  const flat = points.map(([lon, lat]) => project(lon, lat, 0, area));
  return checkpoints.map((checkpoint, i) => {
    const next = checkpoints[i + 1];
    if (!next) return { ...checkpoint, kmToNext: 0 };
    let units = 0;
    for (let p = checkpoint.pointIndex + 1; p <= next.pointIndex; p++) {
      units += Math.hypot(flat[p][0] - flat[p - 1][0], flat[p][2] - flat[p - 1][2]);
    }
    return { ...checkpoint, kmToNext: Math.hypot(units / 10, (next.elevationM - checkpoint.elevationM) / 1000) };
  });
}
