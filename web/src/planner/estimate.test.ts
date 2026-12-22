import { expect, test } from "vitest";
import { withDistances } from "@/lib/routeStops";
import { realMountain } from "@/test/realMountain";
import { type PlannerInputs, estimateSection, estimateToEnd, journeyDays } from "./estimate";
import { PUBLISHED_HOURS } from "./sections";

const stops = withDistances(realMountain().route);
const AVERAGE: PlannerInputs = { pace: "average", packKg: 8, oxygen: true };
const last = stops.length - 1;

test("average conditions fall inside the published times", () => {
  for (let i = 0; i < last; i++) {
    const [low, high] = PUBLISHED_HOURS[stops[i + 1].id];
    const range = estimateSection(stops, i, AVERAGE)!;
    const middle = (range.low + range.high) / 2;
    expect(middle, `section ${i}`).toBeGreaterThanOrEqual(low);
    expect(middle, `section ${i}`).toBeLessThanOrEqual(high);
  }
});

test("faster is quicker, and a heavy pack or no oxygen is slower", () => {
  const total = (inputs: Partial<PlannerInputs>) => estimateToEnd(stops, 0, { ...AVERAGE, ...inputs })!.high;
  expect(total({ pace: "fast" })).toBeLessThan(total({}));
  expect(total({ pace: "relaxed" })).toBeGreaterThan(total({}));
  expect(total({ packKg: 20 })).toBeGreaterThan(total({}));
  expect(total({ oxygen: false })).toBeGreaterThan(total({}));
});

test("oxygen makes no difference low on the mountain", () => {
  expect(estimateSection(stops, 0, { ...AVERAGE, oxygen: false })).toEqual(estimateSection(stops, 0, AVERAGE));
});

test("a storm takes longer", () => {
  const calm = estimateSection(stops, 4, AVERAGE, { windMs: 0, snowfallCm: 0 })!;
  const storm = estimateSection(stops, 4, AVERAGE, { windMs: 25, snowfallCm: 10 })!;
  expect(storm.high).toBeGreaterThan(calm.high);
});

test("the whole climb never takes less time than its next section", () => {
  const storm = { windMs: 25, snowfallCm: 10 };
  for (let i = 0; i < last; i++) {
    const next = estimateSection(stops, i, AVERAGE, storm)!;
    const all = estimateToEnd(stops, i, AVERAGE, storm)!;
    expect(all.low).toBeGreaterThanOrEqual(next.low);
    expect(all.high).toBeGreaterThanOrEqual(next.high);
  }
});

test("strange inputs still give a sensible range", () => {
  for (const packKg of [-5, 0, 25, 9999, NaN]) {
    for (const windMs of [0, 80, NaN]) {
      const range = estimateSection(stops, 0, { ...AVERAGE, packKg }, { windMs, snowfallCm: 100 })!;
      expect(range.low).toBeGreaterThan(0);
      expect(range.high).toBeGreaterThan(range.low);
      expect(range.high).toBeLessThan(24);
    }
  }
});

test("the last checkpoint has nothing left to climb", () => {
  expect(estimateSection(stops, last, AVERAGE)).toBeNull();
  expect(estimateToEnd(stops, last, AVERAGE)).toBeNull();
});

test("expedition length ignores pace", () => {
  expect(journeyDays.length).toBe(0);
  expect(journeyDays().low).toBeGreaterThanOrEqual(21);
  expect(journeyDays().high).toBeGreaterThan(journeyDays().low);
});
