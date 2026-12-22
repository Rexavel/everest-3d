import { PerspectiveCamera, Vector3 } from "three";
import { expect, test } from "vitest";
import type { Vec3 } from "@/lib/types";
import { realMountain } from "@/test/realMountain";
import { MIN_CLEARANCE, type Pose, checkpointPose, clampPose, overviewPose, sightIsClear } from "./poses";

const mountain = realMountain();
const { path, field, stops } = mountain;

function insideView(p: Vec3, pose: Pose, fov: number, aspect: number, margin: number) {
  const camera = new PerspectiveCamera(fov, aspect, 0.1, 2000);
  camera.position.set(...pose.position);
  camera.lookAt(...pose.target);
  camera.updateMatrixWorld();
  const v = new Vector3(...p).project(camera);
  return Math.abs(v.x) <= 1 - margin && Math.abs(v.y) <= 1 - margin && v.z < 1;
}

test.each([0.46, 1, 1.78, 2.4])("whole route fits at aspect %s", (aspect) => {
  const pose = overviewPose(path, field, 45, aspect);
  for (const p of path) expect(insideView(p, pose, 45, aspect, 0.05)).toBe(true);
});

test("every checkpoint view is above the terrain and can see its camp", () => {
  stops.forEach((stop, i) => {
    const pose = checkpointPose(i, mountain);
    const [x, y, z] = pose.position;
    expect(y - field.heightAt(x, z)).toBeGreaterThanOrEqual(MIN_CLEARANCE);
    expect(sightIsClear(pose.position, stop, field)).toBe(true);
    expect(insideView(stop, pose, 45, 1.78, 0.2)).toBe(true);
  });
});

test("clamping lifts an underground camera and leaves a good one alone", () => {
  const [x, , z] = stops[3];
  const lifted = clampPose({ position: [x, 0, z], target: stops[3] }, field);
  expect(lifted.position[1]).toBeCloseTo(field.heightAt(x, z) + MIN_CLEARANCE);
  const good: Pose = { position: [0, 120, 0], target: [0, 60, 0] };
  expect(clampPose(good, field)).toEqual(good);
});

test("clamping keeps the camera and target near the mountain", () => {
  const { position, target } = clampPose({ position: [9999, 50, -9999], target: [9999, 50, 0] }, field);
  expect(position[0]).toBeLessThanOrEqual(field.bounds.maxX * 3);
  expect(target[0]).toBeLessThanOrEqual(field.bounds.maxX);
});
