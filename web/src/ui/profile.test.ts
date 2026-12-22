import { expect, test } from "vitest";
import { realMountain } from "@/test/realMountain";
import { buildProfile, formatMetres, nextSection, spread } from "./profile";

const mountain = realMountain();

test("the profile runs from Base Camp to the summit", () => {
  const { line, stops } = buildProfile(mountain);
  expect(stops[0].x).toBe(0);
  expect(stops.at(-1)!.x).toBe(1);
  expect(line.every(({ x, y }) => x >= 0 && x <= 1 && y >= 0 && y <= 1)).toBe(true);
});

test("checkpoint buttons keep a minimum gap and their order", () => {
  const gap = 0.035;
  const { stops } = buildProfile(mountain);
  for (let i = 1; i < stops.length; i++) expect(stops[i].x - stops[i - 1].x).toBeGreaterThanOrEqual(gap - 1e-9);
  expect(spread([0, 0.98, 0.99, 1], gap)).toEqual([0, 1 - 2 * gap, 1 - gap, 1]);
});

test("metres are rounded and grouped", () => {
  expect(formatMetres(5364)).toBe("5,364 m");
  expect(formatMetres(8848.86)).toBe("8,849 m");
});

test("the next section gives distance and climb", () => {
  const section = nextSection(mountain, 0)!;
  expect(section.name).toBe("Camp 1");
  expect(section.climbM).toBe(696);
  expect(section.distanceKm).toBeGreaterThan(4.5);
  expect(section.distanceKm).toBeLessThan(6);
  expect(nextSection(mountain, 7)).toBeNull();
});
