import { createRandom } from "@/lib/random";
import type { Mountain, Vec3 } from "@/lib/types";

export type CampModel = "tent" | "mess-tent" | "prayer-flags" | "climber" | "supplies";

export interface Placed {
  model: CampModel;
  position: Vec3;
  /** Rotation around the vertical, in radians. */
  turn: number;
}

/** Scene units per metre. Seven times life size, so a tent can be seen from a camera flight. */
export const MODEL_SCALE = 0.07;

const BASE = { tents: 18, messTents: 2, climbers: 7, spread: 2.3 };
const HIGH = { tents: 6, messTents: 0, climbers: 3, spread: 1.15 };
const TENT_GAP = 0.36;
const MESS_TENT_GAP = 0.7;
const ROUTE_GAP = 0.2;

/** Where every tent, flag and climber stands. */
export function layoutCamps({ route, stops, path, field }: Mountain): Placed[] {
  const placed: Placed[] = [];
  const at = (x: number, z: number): Vec3 => [x, field.heightAt(x, z), z];

  route.checkpoints.forEach((checkpoint, index) => {
    const isBase = checkpoint.id.startsWith("base-camp");
    if (!isBase && !checkpoint.id.startsWith("camp-")) return;
    const size = isBase ? BASE : HIGH;
    const random = createRandom(index + 11);
    const [cx, , cz] = stops[index];
    const nearby = path.filter(([x, , z]) => Math.hypot(x - cx, z - cz) < size.spread + 1);
    const used: { x: number; z: number; gap: number }[] = [];

    /** Tries random spots, preferring flatter ground, until one is free. */
    const place = (model: CampModel, gap: number, spread: number) => {
      let best: { x: number; z: number; slope: number } | null = null;
      for (let attempt = 0; attempt < 60; attempt++) {
        const angle = random() * Math.PI * 2;
        const distance = 0.25 + Math.sqrt(random()) * spread;
        const x = cx + Math.cos(angle) * distance;
        const z = cz + Math.sin(angle) * distance;
        if (used.some((u) => Math.hypot(u.x - x, u.z - z) < (u.gap + gap) / 2)) continue;
        if (nearby.some(([px, , pz]) => Math.hypot(px - x, pz - z) < ROUTE_GAP)) continue;
        const slope = Math.hypot(
          field.heightAt(x + 0.1, z) - field.heightAt(x - 0.1, z),
          field.heightAt(x, z + 0.1) - field.heightAt(x, z - 0.1),
        );
        if (!best || slope < best.slope) best = { x, z, slope };
        if (attempt > 6 && best) break;
      }
      if (!best) return;
      used.push({ x: best.x, z: best.z, gap });
      placed.push({ model, position: at(best.x, best.z), turn: random() * Math.PI * 2 });
    };

    for (let i = 0; i < size.messTents; i++) place("mess-tent", MESS_TENT_GAP, size.spread * 0.6);
    place("prayer-flags", 0.5, size.spread * 0.4);
    for (let i = 0; i < size.tents; i++) place("tent", TENT_GAP, size.spread);
    for (let i = 0; i < (isBase ? 4 : 1); i++) place("supplies", 0.18, size.spread * 0.8);
    for (let i = 0; i < size.climbers; i++) place("climber", 0.1, size.spread);
  });

  // Climbers on the route, facing uphill.
  const random = createRandom(5);
  for (let i = 12; i < path.length - 4; i += 9 + Math.floor(random() * 14)) {
    const [x, , z] = path[i];
    const [nx, , nz] = path[i + 3];
    placed.push({ model: "climber", position: at(x, z), turn: -Math.atan2(nz - z, nx - x) });
  }
  return placed;
}
