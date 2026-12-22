import { expect, test } from "vitest";
import { snowLevels } from "./snowCurve";

test("snow streaks at speed and drifts when still", () => {
  expect(snowLevels(1, null, false).streak).toBeGreaterThan(0.9);
  expect(snowLevels(0, 10, false)).toMatchObject({ streak: 0, puff: 0 });
  expect(snowLevels(0, 10, false).drift).toBeGreaterThan(0);
});

test("arrival puff clears within 1.8 seconds", () => {
  expect(snowLevels(0, 0.2, false).puff).toBeGreaterThan(0.5);
  expect(snowLevels(0, 1.8, false).puff).toBe(0);
});

test("reduced motion removes streaks and puff", () => {
  expect(snowLevels(1, 0.2, true)).toMatchObject({ streak: 0, puff: 0 });
});

test("weather decides how much snow is in the air at rest", () => {
  const at = (snow: number, wind: number) => snowLevels(0, 10, false, { snow, wind });
  expect(at(0, 0).drift).toBeLessThan(0.05);
  expect(at(1, 0).drift).toBeGreaterThan(at(0.3, 0).drift);
  expect(at(0, 1).drift).toBeGreaterThan(at(0, 0).drift);
  expect(at(1, 1).streak).toBeGreaterThan(0);
  expect(snowLevels(0, 10, true, { snow: 1, wind: 1 }).streak).toBe(0);
});
