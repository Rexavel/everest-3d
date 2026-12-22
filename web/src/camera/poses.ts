import { PerspectiveCamera, Vector3 } from "three";
import type { Heightfield, Mountain, Vec3 } from "@/lib/types";

export interface Pose {
  position: Vec3;
  target: Vec3;
}

/** 60 m above the terrain. */
export const MIN_CLEARANCE = 0.6;

const VIEW_BACK = 12;
const VIEW_UP = 3;
const SCREEN_MARGIN = 0.12;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** True if the terrain does not block the line between two points. */
export function sightIsClear(from: Vec3, to: Vec3, field: Heightfield): boolean {
  const steps = 60;
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * 0.97;
    const x = from[0] + (to[0] - from[0]) * t;
    const z = from[2] + (to[2] - from[2]) * t;
    // Aim slightly above the ground, where the tents and marker are.
    const y = from[1] + (to[1] + 0.4 - from[1]) * t;
    if (field.heightAt(x, z) > y) return false;
  }
  return true;
}

/** The whole route from the south-west, as close as the window shape allows. */
export function overviewPose(path: Vec3[], field: Heightfield, fovDeg: number, aspect: number): Pose {
  const middle = (axis: 0 | 1 | 2) => {
    const values = path.map((p) => p[axis]);
    return (Math.min(...values) + Math.max(...values)) / 2;
  };
  const target: Vec3 = [middle(0), middle(1), middle(2)];
  const direction = new Vector3(-0.5, 0.5, 0.75).normalize();
  const camera = new PerspectiveCamera(fovDeg, aspect, 0.1, 5000);
  const point = new Vector3();
  const limit = 1 - SCREEN_MARGIN;

  let position: Vec3 = target;
  for (let distance = 60; distance < 2000; distance *= 1.03) {
    position = [
      target[0] + direction.x * distance,
      target[1] + direction.y * distance,
      target[2] + direction.z * distance,
    ];
    camera.position.set(...position);
    camera.lookAt(...target);
    camera.updateMatrixWorld();
    const fits = path.every((p) => {
      point.set(...p).project(camera);
      return point.z < 1 && Math.abs(point.x) <= limit && Math.abs(point.y) <= limit;
    });
    if (fits) break;
  }
  const floor = field.heightAt(position[0], position[2]) + MIN_CLEARANCE;
  return { position: [position[0], Math.max(position[1], floor), position[2]], target };
}

/** Looks at a checkpoint from the side climbers arrive from, so the next section lies ahead. */
export function checkpointPose(index: number, { path, stops, field, route }: Mountain): Pose {
  const stop = stops[index];
  const at = route.checkpoints[index].pointIndex;
  // Travel direction, measured over a stretch long enough to ignore small zigzags.
  const span = 25;
  const before = path[Math.max(0, at - span)];
  const after = path[Math.min(path.length - 1, at + span)];
  const heading = Math.atan2(before[2] - after[2], before[0] - after[0]);

  let best: Pose | null = null;
  for (const extraHeight of [0, 4, 8, 14]) {
    for (let step = 0; step < 18; step++) {
      // 0, +20, -20, +40, -40 ... degrees from directly behind.
      const turn = Math.ceil(step / 2) * (step % 2 ? 1 : -1) * (Math.PI / 9);
      const x = stop[0] + Math.cos(heading + turn) * VIEW_BACK;
      const z = stop[2] + Math.sin(heading + turn) * VIEW_BACK;
      const y = Math.max(stop[1] + VIEW_UP + extraHeight, field.heightAt(x, z) + MIN_CLEARANCE * 2);
      const pose: Pose = { position: [x, y, z], target: [stop[0], stop[1] + 1.6, stop[2]] };
      best ??= pose;
      if (sightIsClear(pose.position, stop, field)) return pose;
    }
  }
  return best!;
}

/** Keeps the camera above ground and near the mountain. */
export function clampPose(pose: Pose, field: Heightfield): Pose {
  const { minX, maxX, minZ, maxZ } = field.bounds;
  const reachX = maxX - minX;
  const reachZ = maxZ - minZ;
  const x = clamp(pose.position[0], minX - reachX, maxX + reachX);
  const z = clamp(pose.position[2], minZ - reachZ * 2, maxZ + reachZ * 2);
  const y = Math.max(pose.position[1], field.heightAt(x, z) + MIN_CLEARANCE);
  return {
    position: [x, y, z],
    target: [
      clamp(pose.target[0], minX, maxX),
      clamp(pose.target[1], 30, 100),
      clamp(pose.target[2], minZ, maxZ),
    ],
  };
}
