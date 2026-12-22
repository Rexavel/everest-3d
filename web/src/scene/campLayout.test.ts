import { expect, test } from "vitest";
import { realMountain } from "@/test/realMountain";
import { layoutCamps } from "./campLayout";

const mountain = realMountain();
const placed = layoutCamps(mountain);
const near = (model: string, stop: number, reach = 3) =>
  placed.filter((p) => p.model === model && Math.hypot(p.position[0] - mountain.stops[stop][0], p.position[2] - mountain.stops[stop][2]) < reach);

test("everything stands on the ground", () => {
  for (const { position: [x, y, z] } of placed) expect(y).toBeCloseTo(mountain.field.heightAt(x, z), 5);
});

test("Base Camp is the largest, and only camps have tents", () => {
  expect(near("tent", 0).length).toBeGreaterThan(near("tent", 2).length);
  expect(near("tent", 2).length).toBeGreaterThan(3);
  expect(near("mess-tent", 0).length).toBeGreaterThan(0);
  expect(near("tent", 7)).toHaveLength(0);
});

test("tents don't overlap", () => {
  const tents = placed.filter((p) => p.model.endsWith("tent"));
  for (const [i, a] of tents.entries()) {
    for (const b of tents.slice(i + 1)) {
      expect(Math.hypot(a.position[0] - b.position[0], a.position[2] - b.position[2])).toBeGreaterThan(0.25);
    }
  }
});

test("the layout is the same every time", () => {
  expect(layoutCamps(mountain)).toEqual(placed);
});
