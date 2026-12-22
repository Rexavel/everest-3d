import { expect, test } from "vitest";
import { sampleForecast } from "@/test/sampleForecast";
import { summitWindows } from "./window";

test("finds a calm spell at the summit", () => {
  expect(summitWindows(sampleForecast(), "summit")).toEqual([{ from: 16, to: 24 }]);
});

test("nine hours is too short and twelve is enough", () => {
  const calm = (steps: number) => sampleForecast((_, step) => ({ windHighMs: step >= 10 && step < 10 + steps ? 12 : 30 }));
  expect(summitWindows(calm(4), "summit")).toEqual([]);
  expect(summitWindows(calm(5), "summit")).toEqual([{ from: 10, to: 14 }]);
});

test("the high end of the wind range must be low too", () => {
  expect(summitWindows(sampleForecast(() => ({ windMs: 5, windHighMs: 14 })), "summit")).toEqual([]);
});

test("steady heavy snow never shows a window, even at the start", () => {
  expect(summitWindows(sampleForecast(() => ({ windHighMs: 5, snowfallCm: 1 })), "summit")).toEqual([]);
});

test("steps without a full day of snow history are never marked", () => {
  const forecast = sampleForecast(() => ({ windHighMs: 5 }));
  forecast.snowDayCm.summit = forecast.snowDayCm.summit.map((v, i) => (i < 7 ? null : v));
  expect(summitWindows(forecast, "summit")).toEqual([{ from: 7, to: 56 }]);
});
