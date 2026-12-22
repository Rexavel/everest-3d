import { expect, test } from "vitest";
import { START, sampleForecast } from "@/test/sampleForecast";
import { ageHours, ageText, conditionsAt, isExpired, nepalDay, nepalLabel, nearestStep } from "./timeline";

const HOUR = 3_600_000;
const forecast = sampleForecast((_, step) => (step === 1 ? { windMs: 20, windFromDeg: 10 } : step === 0 ? { windMs: 10, windFromDeg: 350 } : {}));

test("conditions are blended between steps", () => {
  expect(conditionsAt(forecast, "summit", START + 1.5 * HOUR).windMs).toBeCloseTo(15);
});

test("wind direction blends across north", () => {
  const d = conditionsAt(forecast, "summit", START + 1.5 * HOUR).windFromDeg;
  expect(Math.min(d, 360 - d)).toBeLessThan(1e-6);
});

test("times outside the forecast use the nearest step", () => {
  expect(conditionsAt(forecast, "summit", 0)).toEqual(forecast.stops.summit[0]);
  expect(conditionsAt(forecast, "summit", START * 2)).toEqual(forecast.stops.summit[56]);
});

test("labels are always in Nepal time", () => {
  const before = process.env.TZ;
  process.env.TZ = "America/New_York";
  expect(nepalLabel(Date.UTC(2026, 11, 23, 9, 0))).toBe("Wed 23 Dec, 14:45");
  // 19:00 UTC is already the next day in Nepal.
  expect(nepalDay(Date.UTC(2026, 11, 23, 19, 0))).toBe("Thu 24");
  process.env.TZ = before;
});

test("age is described plainly, with a warning after nine hours", () => {
  const issued = Date.parse(forecast.issuedAt);
  expect(ageHours(forecast, issued + 2 * HOUR)).toBeCloseTo(2);
  expect(ageText(forecast, issued + 10 * 60_000)).toEqual({ old: false, text: "Forecast updated less than an hour ago" });
  expect(ageText(forecast, issued + 1.2 * HOUR).text).toBe("Forecast updated 1 hour ago");
  expect(ageText(forecast, issued + 2.2 * HOUR).text).toBe("Forecast updated 2 hours ago");
  expect(ageText(forecast, issued + 11.3 * HOUR)).toEqual({ old: true, text: "This forecast is 11 hours old and may be out of date" });
});

test("a forecast that has run out is recognised", () => {
  expect(isExpired(forecast, START + 167 * HOUR)).toBe(false);
  expect(isExpired(forecast, START + 169 * HOUR)).toBe(true);
});

test("the nearest step is found for any time", () => {
  expect(nearestStep(forecast, START + 4 * HOUR)).toBe(1);
  expect(nearestStep(forecast, 0)).toBe(0);
  expect(nearestStep(forecast, START * 2)).toBe(56);
});
