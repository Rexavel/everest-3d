import { expect, test } from "vitest";
import { realMountain } from "@/test/realMountain";
import { type PlannerInputs, estimateSection, estimateToEnd, journeyDays } from "./estimate";
import { PUBLISHED_HOURS } from "./sections";

const mountain = realMountain();
const AVERAGE: PlannerInputs = { pace: "average", packKg: 8, oxygen: true };
const last = mountain.route.checkpoints.length - 1;

test("average conditions fall inside the published times", () => {
  for (let i = 0; i < last; i++) {
    const [low, high] = PUBLISHED_HOURS[mountain.route.checkpoints[i + 1].id];
    const range = estimateSection(mountain, i, AVERAGE)!;
    const middle = (range.low + range.high) / 2;
    expect(middle, `section ${i}`).toBeGreaterThanOrEqual(low);
    expect(middle, `section ${i}`).toBeLessThanOrEqual(high);
  }
});

test("faster is quicker, and a heavy pack or no oxygen is slower", () => {
  const total = (inputs: Partial<PlannerInputs>) => estimateToEnd(mountain, 0, { ...AVERAGE, ...inputs })!.high;
  expect(total({ pace: "fast" })).toBeLessThan(total({}));
  expect(total({ pace: "relaxed" })).toBeGreaterThan(total({}));
  expect(total({ packKg: 20 })).toBeGreaterThan(total({}));
  expect(total({ oxygen: false })).toBeGreaterThan(total({}));
});

test("oxygen makes no difference low on the mountain", () => {
  expect(estimateSection(mountain, 0, { ...AVERAGE, oxygen: false })).toEqual(estimateSection(mountain, 0, AVERAGE));
});

test("a storm takes longer", () => {
  const calm = estimateSection(mountain, 4, AVERAGE, { windMs: 0, snowfallCm: 0 })!;
  const storm = estimateSection(mountain, 4, AVERAGE, { windMs: 25, snowfallCm: 10 })!;
  expect(storm.high).toBeGreaterThan(calm.high);
});

test("strange inputs still give a sensible range", () => {
  for (const packKg of [-5, 0, 25, 9999, NaN]) {
    for (const windMs of [0, 80, NaN]) {
      const range = estimateSection(mountain, 0, { ...AVERAGE, packKg }, { windMs, snowfallCm: 100 })!;
      expect(range.low).toBeGreaterThan(0);
      expect(range.high).toBeGreaterThan(range.low);
      expect(range.high).toBeLessThan(24);
    }
  }
});

test("the last checkpoint has nothing left to climb", () => {
  expect(estimateSection(mountain, last, AVERAGE)).toBeNull();
  expect(estimateToEnd(mountain, last, AVERAGE)).toBeNull();
});

test("expedition length ignores pace", () => {
  expect(journeyDays.length).toBe(0);
  expect(journeyDays().low).toBeGreaterThanOrEqual(21);
  expect(journeyDays().high).toBeGreaterThan(journeyDays().low);
});
