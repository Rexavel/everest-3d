import { expect, test } from "vitest";
import { project } from "./geo";

const area = { west: 86.79, south: 27.945, east: 86.99, north: 28.045 };

test("matches the Python projection", () => {
  const [x, y, z] = project(86.89, 27.995, 5000, area);
  expect(x).toBeCloseTo(0);
  expect(y).toBeCloseTo(50);
  expect(z).toBeCloseTo(0);
});

test("one hundredth of a degree south is 11.132 units", () => {
  expect(project(86.89, 27.985, 0, area)[2]).toBeCloseTo(11.132);
});
