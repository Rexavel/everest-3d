/** The marker closest to a press, or null if none is within reach. Hidden markers are null. */
export function nearestStop(
  points: ({ x: number; y: number } | null)[],
  x: number,
  y: number,
  reach: number,
): number | null {
  let best: number | null = null;
  let bestDistance = reach;
  points.forEach((p, i) => {
    if (!p) return;
    const distance = Math.hypot(p.x - x, p.y - y);
    if (distance <= bestDistance) {
      best = i;
      bestDistance = distance;
    }
  });
  return best;
}
