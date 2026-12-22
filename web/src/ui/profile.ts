import type { Mountain } from "@/lib/types";

export interface ProfilePoint {
  /** 0 at the first checkpoint, 1 at the last. */
  x: number;
  /** 0 at the lowest elevation shown, 1 at the highest. */
  y: number;
}

/** Room for a finger or cursor between neighbouring checkpoint buttons. */
const MIN_GAP = 0.035;

export const formatMetres = (metres: number) => `${Math.round(metres).toLocaleString("en-US")} m`;

/** Distance along the route to each point, in scene units, following the slope. */
function distances({ path }: Mountain): number[] {
  const total = [0];
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]];
    total.push(total[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  return total;
}

/** Moves positions left just enough to keep a minimum gap. The last one stays put. */
export function spread(positions: number[], gap: number): number[] {
  const result = [...positions];
  for (let i = result.length - 2; i > 0; i--) result[i] = Math.min(result[i], result[i + 1] - gap);
  return result;
}

/** The climb seen from the side: distance across, elevation up. */
export function buildProfile(mountain: Mountain): { line: ProfilePoint[]; stops: ProfilePoint[] } {
  const { path, route } = mountain;
  const along = distances(mountain);
  const first = route.checkpoints[0].pointIndex;
  const last = route.checkpoints[route.checkpoints.length - 1].pointIndex;
  const section = path.slice(first, last + 1);
  const heights = section.map((p) => p[1]);
  const low = Math.min(...heights);
  const high = Math.max(...heights);
  const line = section.map((p, i) => ({
    x: (along[first + i] - along[first]) / (along[last] - along[first]),
    y: (p[1] - low) / (high - low),
  }));
  const xs = spread(route.checkpoints.map((c) => line[c.pointIndex - first].x), MIN_GAP);
  const stops = xs.map((x) => ({ x, y: line.find((p) => p.x >= x - 1e-9)!.y }));
  return { line, stops };
}

/** Distance and climb from one checkpoint to the next, or null at the end. */
export function nextSection(mountain: Mountain, index: number) {
  const { checkpoints } = mountain.route;
  const next = checkpoints[index + 1];
  if (!next) return null;
  const along = distances(mountain);
  const units = along[next.pointIndex] - along[checkpoints[index].pointIndex];
  return {
    name: next.name,
    distanceKm: units / 10,
    climbM: Math.round(next.elevationM - checkpoints[index].elevationM),
  };
}
