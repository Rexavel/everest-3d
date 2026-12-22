import { expect, test } from "vitest";
import { sunDirection } from "./sun";

const [LAT, LON] = [27.988, 86.925];
const at = (month: number, day: number, hour: number, minute = 0) =>
  sunDirection(Date.UTC(2026, month - 1, day, hour, minute), LAT, LON);

test("midsummer noon is almost overhead", () => {
  const degreesFromOverhead = (Math.acos(at(6, 21, 6, 14)[1]) * 180) / Math.PI;
  expect(degreesFromOverhead).toBeGreaterThan(3.5);
  expect(degreesFromOverhead).toBeLessThan(5.5);
});

test("midwinter noon is low in the south", () => {
  const [, y, z] = at(12, 21, 6, 10);
  expect((Math.asin(y) * 180) / Math.PI).toBeCloseTo(38.6, 0);
  expect(z).toBeGreaterThan(0.7);
});

test("the sun is down at midnight in Nepal", () => {
  expect(at(12, 22, 18, 15)[1]).toBeLessThan(-0.5);
});

test("it rises in the east and sets in the west", () => {
  expect(at(12, 22, 2, 30)[0]).toBeGreaterThan(0.5);
  expect(at(12, 22, 10, 30)[0]).toBeLessThan(-0.5);
});
