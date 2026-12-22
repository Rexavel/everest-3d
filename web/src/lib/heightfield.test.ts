import { expect, test } from "vitest";
import { createHeightfield } from "./heightfield";

// Two by two grid: the west side is 5000 m and the east side is 6000 m.
const meta = {
  cols: 2, rows: 2, west: 86, south: 27, east: 86.1, north: 27.1,
  minM: 5000, maxM: 6000, imageYear: 2025,
};
const field = createHeightfield(meta, new Uint16Array([0, 65535, 0, 65535]));

test("height is blended between grid points", () => {
  expect(field.heightAt(0, 0)).toBeCloseTo(55);
});

test("height outside the area uses the nearest edge", () => {
  expect(field.heightAt(-99999, 0)).toBeCloseTo(50);
  expect(field.heightAt(99999, 99999)).toBeCloseTo(60);
});
