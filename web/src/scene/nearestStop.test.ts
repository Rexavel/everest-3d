import { expect, test } from "vitest";
import { nearestStop } from "./nearestStop";

const points = [{ x: 100, y: 100 }, { x: 114, y: 100 }, null];

test("picks the closest of two crowded markers", () => {
  expect(nearestStop(points, 105, 100, 24)).toBe(0);
  expect(nearestStop(points, 109, 100, 24)).toBe(1);
});

test("ignores presses that are too far away", () => {
  expect(nearestStop(points, 100, 130, 24)).toBeNull();
});
