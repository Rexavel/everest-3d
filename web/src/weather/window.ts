import type { Forecast } from "./types";

/** Many teams look for summit winds under 30 mph: https://www.outsideonline.com/1813511/summit-weather-windows-everest-too-narrow-safety/ */
export const WINDOW_WIND_MS = 13;
/** Our own choices, shown on the page. */
export const WINDOW_SNOW_CM = 5;
export const WINDOW_HOURS = 12;

/** Runs of steps with lower wind and snow. This describes the forecast; it is not advice to climb. */
export function summitWindows(forecast: Forecast, checkpointId: string): { from: number; to: number }[] {
  const steps = forecast.stops[checkpointId];
  const stepHours = (Date.parse(forecast.times[1]) - Date.parse(forecast.times[0])) / 3_600_000;
  const windows: { from: number; to: number }[] = [];
  let from: number | null = null;
  for (let i = 0; i <= steps.length; i++) {
    const calm =
      i < steps.length &&
      steps[i].windHighMs <= WINDOW_WIND_MS &&
      // Unknown snow is not treated as none.
      (forecast.snowDayCm[checkpointId][i] ?? Infinity) <= WINDOW_SNOW_CM;
    if (calm) from ??= i;
    else if (from !== null) {
      if ((i - 1 - from) * stepHours >= WINDOW_HOURS) windows.push({ from, to: i - 1 });
      from = null;
    }
  }
  return windows;
}
