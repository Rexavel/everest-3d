import type { Heightfield, Vec3 } from "@/lib/types";
import { MIN_CLEARANCE, type Pose } from "./poses";

export interface Flight {
  durationS: number;
  /** Camera view at t, from 0 to 1. */
  poseAt(t: number): Pose;
}

const SAMPLES = 240;
const SMOOTHING = 24;
const MAX_DELTA_S = 0.1;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mix3 = (a: Vec3, b: Vec3, t: number): Vec3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const distance = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Slow, fast, slow. */
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** How fast the eased flight is moving at t: 0 at both ends, 1 in the middle. */
export const flightSpeed = (t: number) => 16 * t * t * (1 - t) * (1 - t);

/** Adds frame time. Long pauses, such as a hidden tab, count as one short frame. */
export const advance = (elapsedS: number, deltaS: number) => elapsedS + Math.min(deltaS, MAX_DELTA_S);

/** Reads a list of evenly spaced samples at t, from 0 to 1. */
function sampleAt<T>(list: T[], t: number, blend: (a: T, b: T, t: number) => T): T {
  const at = clamp(t, 0, 1) * (list.length - 1);
  const i = Math.min(Math.floor(at), list.length - 2);
  return blend(list[i], list[i + 1], at - i);
}

/** Evenly spaced points along a line, with small zigzags averaged out. End points stay put. */
function smoothLine(line: Vec3[], count: number): Vec3[] {
  const travelled = [0];
  for (let i = 1; i < line.length; i++) travelled.push(travelled[i - 1] + distance(line[i - 1], line[i]));
  const total = travelled[travelled.length - 1];
  let segment = 0;
  let points = Array.from({ length: count }, (_, i): Vec3 => {
    const wanted = (i / (count - 1)) * total;
    while (segment < line.length - 2 && travelled[segment + 1] < wanted) segment++;
    const length = travelled[segment + 1] - travelled[segment] || 1;
    return mix3(line[segment], line[segment + 1], (wanted - travelled[segment]) / length);
  });
  for (let pass = 0; pass < 60; pass++) {
    points = points.map((p, i) =>
      i === 0 || i === count - 1 ? p : mix3(p, mix3(points[i - 1], points[i + 1], 0.5), 0.5),
    );
  }
  return points;
}

/**
 * Extra height that keeps the path clear of terrain, given how much each sample is short by.
 * It rises and falls gradually, and is zero at both ends.
 */
function smoothLift(shortfall: number[]): number[] {
  const last = shortfall.length - 1;
  const reach = (i: number) => Math.min(SMOOTHING, i, last - i);
  // Widen each obstacle, so that averaging below can never dip under it.
  const widened = shortfall.map((_, i) =>
    Math.max(...shortfall.slice(i - reach(i), i + reach(i) + 1)),
  );
  // Ramp up to obstacles, steeply enough to start and finish at zero.
  let slope = Math.max(...widened) / 60;
  widened.forEach((v, i) => {
    if (i > 0 && i < last) slope = Math.max(slope, v / Math.min(i, last - i));
  });
  const ramped = widened.map((_, i) => Math.max(...widened.map((v, j) => v - slope * Math.abs(i - j))));
  return ramped.map((_, i) => {
    const radius = Math.floor(reach(i) / 2);
    const window = ramped.slice(i - radius, i + radius + 1);
    return window.reduce((a, b) => a + b, 0) / window.length;
  });
}

function toAngles({ position, target }: Pose) {
  const [x, y, z] = [position[0] - target[0], position[1] - target[1], position[2] - target[2]];
  const length = Math.max(Math.hypot(x, y, z), 0.001);
  return { length, pitch: Math.asin(y / length), yaw: Math.atan2(z, x) };
}

/** Plans a flight. `along` is the route section to follow, or empty to fly directly. */
export function planFlight(from: Pose, to: Pose, along: Vec3[], field: Heightfield): Flight {
  const follow = along.length > 1 ? smoothLine(along, 64) : null;
  const start = toAngles(from);
  const end = toAngles(to);
  const turn = Math.atan2(Math.sin(end.yaw - start.yaw), Math.cos(end.yaw - start.yaw));
  const pullBack = follow ? 0.9 : 0.25;

  const unliftedPoseAt = (t: number): Pose => {
    const e = ease(clamp(t, 0, 1));
    const target = mix3(from.target, to.target, e);
    if (follow) {
      // Add the route's bends to the straight line. They are zero at both ends.
      const bend = sampleAt(follow, e, mix3);
      const straight = mix3(follow[0], follow[follow.length - 1], e);
      for (const axis of [0, 1, 2] as const) target[axis] += bend[axis] - straight[axis];
    }
    const length =
      start.length * (end.length / start.length) ** e * (1 + pullBack * Math.sin(Math.PI * e) ** 2);
    const pitch = mix(start.pitch, end.pitch, e);
    const yaw = start.yaw + turn * e;
    return {
      position: [
        target[0] + Math.cos(pitch) * Math.cos(yaw) * length,
        target[1] + Math.sin(pitch) * length,
        target[2] + Math.cos(pitch) * Math.sin(yaw) * length,
      ],
      target,
    };
  };

  let length = 0;
  let previous = from.position;
  const shortfall = Array.from({ length: SAMPLES + 1 }, (_, i) => {
    const { position } = unliftedPoseAt(i / SAMPLES);
    length += distance(previous, position);
    previous = position;
    if (i === 0 || i === SAMPLES) return 0;
    const needed = field.heightAt(position[0], position[2]) + MIN_CLEARANCE * 1.5;
    return Math.max(0, needed - position[1]);
  });
  const lift = smoothLift(shortfall);

  return {
    durationS: clamp(2.5 + length / 30, 2.5, 6),
    poseAt(t) {
      const { position, target } = unliftedPoseAt(t);
      return { position: [position[0], position[1] + sampleAt(lift, t, mix), position[2]], target };
    },
  };
}
