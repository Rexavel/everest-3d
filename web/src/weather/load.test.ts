import { expect, test } from "vitest";
import { IDS, START } from "@/test/sampleForecast";
import { loadForecast } from "./load";

const HOUR = 3_600_000;
const run = [{ id: "r1", issued_at: "2026-12-22T09:23:00+00:00" }];
const rows = IDS.flatMap((id) =>
  Array.from({ length: 65 }, (_, i) => ({
    checkpoint_id: id, valid_time: new Date(START + (i - 8) * 3 * HOUR).toISOString().replace(".000Z", "+00:00"),
    temperature_c: -10, temperature_low_c: -12, temperature_high_c: -8, wind_ms: 5, wind_low_ms: 3, wind_high_ms: 7,
    wind_direction_deg: 270, snowfall_cm: i < 8 ? 2 : 0, cloud_percent: 50,
  })),
);
const serve = (runs: unknown, forecasts: unknown, status = 200) => async (url: string) =>
  Response.json(url.includes("forecast_runs") ? runs : forecasts, { status });

test("returns every checkpoint in time order", async () => {
  const forecast = await loadForecast(IDS, serve(run, [...rows].reverse()));
  expect(forecast.times).toHaveLength(57);
  expect(Date.parse(forecast.times[0])).toBe(START);
  expect(Object.keys(forecast.stops).sort()).toEqual([...IDS].sort());
  expect(forecast.stops.summit).toHaveLength(57);
});

test("the day before only counts towards snow totals", async () => {
  const { snowDayCm } = await loadForecast(IDS, serve(run, rows));
  // Seven earlier steps with 2 cm each, then none a day later.
  expect(snowDayCm.summit[0]).toBe(14);
  expect(snowDayCm.summit[7]).toBe(0);
});

test("without the day before, early snow totals are unknown rather than low", async () => {
  const recent = rows.filter((r) => Date.parse(r.valid_time) >= START);
  const { snowDayCm, times } = await loadForecast(IDS, serve(run, recent));
  expect(times).toHaveLength(57);
  expect(snowDayCm.summit.slice(0, 8)).toEqual([null, null, null, null, null, null, null, 0]);
});

test.each([
  ["the database fails", serve({ message: "down" }, [], 500)],
  ["there is no finished run", serve([], [])],
  ["rows are missing", serve(run, rows.slice(1))],
  ["a checkpoint is missing", serve(run, rows.filter((r) => r.checkpoint_id !== "camp-3"))],
])("fails when %s", async (_, get) => {
  await expect(loadForecast(IDS, get)).rejects.toThrow();
});
