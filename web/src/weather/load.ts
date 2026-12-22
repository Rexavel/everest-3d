import type { Conditions, Forecast } from "./types";

type Get = (path: string) => Promise<Response>;

interface Row {
  checkpoint_id: string;
  valid_time: string;
  temperature_c: number;
  temperature_low_c: number;
  temperature_high_c: number;
  wind_ms: number;
  wind_low_ms: number;
  wind_high_ms: number;
  wind_direction_deg: number;
  snowfall_cm: number;
  cloud_percent: number;
}

const STEPS_PER_DAY = 8;

const toConditions = (r: Row): Conditions => ({
  temperatureC: r.temperature_c,
  temperatureLowC: r.temperature_low_c,
  temperatureHighC: r.temperature_high_c,
  windMs: r.wind_ms,
  windLowMs: r.wind_low_ms,
  windHighMs: r.wind_high_ms,
  windFromDeg: r.wind_direction_deg,
  snowfallCm: r.snowfall_cm,
  cloudPercent: r.cloud_percent,
});

async function rows<T>(get: Get, path: string): Promise<T[]> {
  const response = await get(path);
  if (!response.ok) throw new Error(`The weather database answered ${response.status}`);
  return response.json();
}

/** The newest finished forecast. Throws rather than return part of one. */
export async function loadForecast(checkpointIds: string[], get: Get): Promise<Forecast> {
  const [run] = await rows<{ id: string; issued_at: string }>(
    get, "forecast_runs?select=id,issued_at&complete=is.true&order=issued_at.desc&limit=1",
  );
  if (!run) throw new Error("There is no finished forecast");
  const found = await rows<Row>(get, `forecasts?run_id=eq.${run.id}&select=*&order=valid_time`);

  const times = [...new Set(found.map((r) => Date.parse(r.valid_time)))].sort((a, b) => a - b);
  // Earlier steps are saved only to add up snow. The forecast starts at the step it was issued in.
  const first = Math.max(0, times.findLastIndex((t) => t <= Date.parse(run.issued_at)));
  const stops: Forecast["stops"] = {};
  const snowDayCm: Forecast["snowDayCm"] = {};
  for (const id of checkpointIds) {
    const byTime = new Map(found.filter((r) => r.checkpoint_id === id).map((r) => [Date.parse(r.valid_time), r]));
    if (times.length < 2 || times.some((t) => !byTime.has(t))) throw new Error(`The forecast for ${id} is incomplete`);
    const steps = times.map((t) => toConditions(byTime.get(t)!));
    stops[id] = steps.slice(first);
    snowDayCm[id] = steps
      .map((_, i) =>
        i < STEPS_PER_DAY - 1
          ? null
          : steps.slice(i - STEPS_PER_DAY + 1, i + 1).reduce((total, c) => total + c.snowfallCm, 0),
      )
      .slice(first);
  }
  return { issuedAt: run.issued_at, times: times.slice(first).map((t) => new Date(t).toISOString()), stops, snowDayCm };
}
