import { expect, test } from "vitest";
import type { Vec3 } from "@/lib/types";
import { realMountain } from "@/test/realMountain";
import { type Flight, advance, planFlight } from "./flight";
import { MIN_CLEARANCE, type Pose, checkpointPose, overviewPose } from "./poses";

const mountain = realMountain();
const { field, path, route, stops } = mountain;
const poses = stops.map((_, i) => checkpointPose(i, mountain));
const overview = overviewPose(path, field, 45, 1.78);

const distance = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const viewDistance = (p: Pose) => distance(p.position, p.target);
const clearance = ({ position: [x, y, z] }: Pose) => y - field.heightAt(x, z);

function between(a: number, b: number): Flight {
  const [lo, hi] = [Math.min(a, b), Math.max(a, b)];
  const section = path.slice(route.checkpoints[lo].pointIndex, route.checkpoints[hi].pointIndex + 1);
  return planFlight(poses[a], poses[b], a < b ? section : section.reverse(), field);
}

const consecutive = stops.slice(1).flatMap((_, i) => [between(i, i + 1), between(i + 1, i)]);
const toAndFromOverview = poses.flatMap((p) => [
  planFlight(p, overview, [], field),
  planFlight(overview, p, [], field),
]);
const jumps = stops.flatMap((_, a) => stops.map((_, b) => [a, b])).filter(([a, b]) => a !== b).map(([a, b]) => between(a, b));
const all = [...consecutive, ...toAndFromOverview, ...jumps];

function steps(flight: Flight, count: number) {
  return Array.from({ length: count }, (_, i) =>
    distance(flight.poseAt(i / count).position, flight.poseAt((i + 1) / count).position),
  );
}

test("starts and ends exactly at the requested views", () => {
  const flight = between(1, 2);
  for (const [pose, wanted] of [[flight.poseAt(0), poses[1]], [flight.poseAt(1), poses[2]]]) {
    expect(distance(pose.position, wanted.position)).toBeLessThan(1e-6);
    expect(distance(pose.target, wanted.target)).toBeLessThan(1e-6);
  }
});

test("never goes below minimum clearance", () => {
  for (const flight of all) {
    for (let t = 0; t <= 1; t += 0.005) {
      expect(clearance(flight.poseAt(t))).toBeGreaterThanOrEqual(MIN_CLEARANCE - 0.001);
    }
  }
});

test("has no sudden jumps", () => {
  for (const flight of all) {
    const moves = steps(flight, 200);
    const total = moves.reduce((a, b) => a + b, 0);
    expect(Math.max(...moves)).toBeLessThan(total * 0.04);
  }
});

test("pulls back in the middle", () => {
  for (const flight of consecutive) {
    expect(viewDistance(flight.poseAt(0.5))).toBeGreaterThan(viewDistance(flight.poseAt(0)));
  }
});

test("lasts between 2.5 and 6 seconds", () => {
  for (const { durationS } of all) {
    expect(durationS).toBeGreaterThanOrEqual(2.5);
    expect(durationS).toBeLessThanOrEqual(6);
  }
});

test("copes with a flight to where the camera already is", () => {
  const { position } = planFlight(poses[0], poses[0], [], field).poseAt(0.5);
  expect(position.every(Number.isFinite)).toBe(true);
});

test("a hidden tab cannot skip the flight", () => {
  expect(advance(1, 30)).toBeCloseTo(1.1);
  expect(advance(1, 0.016)).toBeCloseTo(1.016);
});
