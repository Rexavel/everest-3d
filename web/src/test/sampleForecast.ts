import type { Conditions, Forecast } from "@/weather/types";

export const START = Date.UTC(2026, 11, 22, 9);
const HOUR = 3_600_000;
export const IDS = ["base-camp", "camp-1", "camp-2", "camp-3", "camp-4", "balcony", "south-summit", "summit"];

/** As if the day before had the same snowfall as the first step. */
const snowDays = (stops: Forecast["stops"]) =>
  Object.fromEntries(
    Object.entries(stops).map(([id, steps]) => [
      id,
      steps.map((_, i) => Array.from({ length: 8 }, (_, back) => steps[Math.max(0, i - back)].snowfallCm).reduce((a, b) => a + b)),
    ]),
  );

/** A made-up forecast: calm at the summit for steps 16 to 24, windy otherwise. */
export function sampleForecast(change: (c: Conditions, step: number, id: string) => Partial<Conditions> = () => ({}), start = START): Forecast {
  const times = Array.from({ length: 57 }, (_, i) => new Date(start + i * 3 * HOUR).toISOString());
  const stops = Object.fromEntries(
    IDS.map((id, n) => [
      id,
      times.map((_, step) => {
        const wind = step >= 16 && step <= 24 ? 5 : 8 + n * 4;
        const base: Conditions = {
          temperatureC: -2 - n * 4 - step / 10, temperatureLowC: -5 - n * 4 - step / 10, temperatureHighC: 1 - n * 4 - step / 10,
          windMs: wind, windLowMs: wind - 2, windHighMs: wind + 4, windFromDeg: 270, snowfallCm: 0, cloudPercent: 30,
        };
        return { ...base, ...change(base, step, id) };
      }),
    ]),
  );
  return { issuedAt: new Date(start + 0.4 * HOUR).toISOString(), times, stops, snowDayCm: snowDays(stops) };
}
