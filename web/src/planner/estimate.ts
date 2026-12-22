import type { Mountain } from "@/lib/types";
import { EXPEDITION_DAYS, TERRAIN } from "./sections";

export type Pace = "relaxed" | "average" | "fast";

export interface PlannerInputs {
  pace: Pace;
  packKg: number;
  /** Supplemental oxygen above Camp 3. */
  oxygen: boolean;
}

export interface HoursRange {
  low: number;
  high: number;
}

export const MAX_PACK_KG = 25;
const PACE: Record<Pace, number> = { relaxed: 1.3, average: 1, fast: 0.8 };
const KM_PER_HOUR = 3;
const CLIMB_M_PER_HOUR = 400;
const OXYGEN_FROM_M = 7000;

/** Limits a value, treating anything that isn't a number as the fallback. */
const within = (value: number, low: number, high: number, fallback: number) =>
  Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : fallback;
const halfHours = (hours: number) => Math.max(0.5, Math.round(hours * 2) / 2);

function middleHours(
  { path, route }: Mountain,
  from: number,
  { pace, packKg, oxygen }: PlannerInputs,
  weather?: { windMs: number; snowfallCm: number },
): number {
  const [start, end] = [route.checkpoints[from], route.checkpoints[from + 1]];
  let km = 0;
  for (let i = start.pointIndex + 1; i <= end.pointIndex; i++) {
    const [a, b] = [path[i - 1], path[i]];
    km += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 10;
  }
  const climb = Math.max(0, end.elevationM - start.elevationM);
  const averageKm = (start.elevationM + end.elevationM) / 2000;
  // Thin air: about a tenth slower for each 1,000 m above 1,500 m.
  const altitude = Math.max(0.25, 1 - 0.1 * (averageKm - 1.5));
  const pack = 1 + 0.015 * (within(packKg, 0, MAX_PACK_KG, 8) - 8);
  const thinAir = !oxygen && averageKm * 1000 > OXYGEN_FROM_M ? 1.3 : 1;
  const wind = 0.03 * Math.max(0, within(weather?.windMs ?? 0, 0, 100, 0) - 10);
  const snow = 0.02 * within(weather?.snowfallCm ?? 0, 0, 100, 0);
  const slowed = Math.min(1.6, 1 + wind + snow);
  return ((km / KM_PER_HOUR + climb / CLIMB_M_PER_HOUR) / altitude) * (TERRAIN[end.id] ?? 1) * PACE[pace] * pack * thinAir * slowed;
}

const toRange = (middle: number): HoursRange => {
  const low = halfHours(middle * 0.75);
  return { low, high: Math.max(low + 0.5, halfHours(middle * 1.3)) };
};

/** Climbing time to the next checkpoint, or null at the last one. */
export function estimateSection(
  mountain: Mountain,
  from: number,
  inputs: PlannerInputs,
  weather?: { windMs: number; snowfallCm: number },
): HoursRange | null {
  if (from >= mountain.route.checkpoints.length - 1) return null;
  return toRange(middleHours(mountain, from, inputs, weather));
}

/** Climbing time to the last checkpoint, without rests between camps or weather delays. */
export function estimateToEnd(mountain: Mountain, from: number, inputs: PlannerInputs): HoursRange | null {
  const last = mountain.route.checkpoints.length - 1;
  if (from >= last) return null;
  let middle = 0;
  for (let i = from; i < last; i++) middle += middleHours(mountain, i, inputs);
  return toRange(middle);
}

/** Takes no pace on purpose: climbing faster doesn't make the body adapt to altitude faster. */
export const journeyDays = () => EXPEDITION_DAYS;
