import type { Conditions, Forecast } from "./types";

const HOUR = 3_600_000;
const OLD_AFTER_HOURS = 9;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Blends compass directions the short way round. */
function mixDirection(a: number, b: number, t: number): number {
  const turn = ((b - a + 540) % 360) - 180;
  return (a + turn * t + 360) % 360;
}

export function mixConditions(a: Conditions, b: Conditions, t: number): Conditions {
  const result = { ...a };
  for (const key of Object.keys(a) as (keyof Conditions)[]) result[key] = mix(a[key], b[key], t);
  result.windFromDeg = mixDirection(a.windFromDeg, b.windFromDeg, t);
  return result;
}

/** Conditions at any moment. Outside the forecast, the nearest step. */
export function conditionsAt(forecast: Forecast, checkpointId: string, timeMs: number): Conditions {
  const steps = forecast.stops[checkpointId];
  const start = Date.parse(forecast.times[0]);
  const step = Date.parse(forecast.times[1]) - start;
  const at = Math.min(steps.length - 1, Math.max(0, (timeMs - start) / step));
  const i = Math.floor(at);
  return at === i ? steps[i] : mixConditions(steps[i], steps[i + 1], at - i);
}

export function nearestStep(forecast: Forecast, timeMs: number): number {
  const start = Date.parse(forecast.times[0]);
  const step = Date.parse(forecast.times[1]) - start;
  return Math.min(forecast.times.length - 1, Math.max(0, Math.round((timeMs - start) / step)));
}

/** Snow over the previous 24 hours. Unknown amounts count as none, which only affects climbing times. */
export const snowDayAt = (forecast: Forecast, checkpointId: string, timeMs: number) =>
  forecast.snowDayCm[checkpointId][nearestStep(forecast, timeMs)] ?? 0;

/** True once now is past the last forecast time, so nothing in it describes the present. */
export const isExpired = (forecast: Forecast, nowMs: number) => nowMs > Date.parse(forecast.times[forecast.times.length - 1]);

export const ageHours = (forecast: Forecast, nowMs: number) => (nowMs - Date.parse(forecast.issuedAt)) / HOUR;

export function ageText(forecast: Forecast, nowMs: number): { old: boolean; text: string } {
  const age = ageHours(forecast, nowMs);
  const hours = Math.floor(age);
  if (age > OLD_AFTER_HOURS) return { old: true, text: `This forecast is ${hours} hours old and may be out of date` };
  const when = hours < 1 ? "less than an hour ago" : `${hours} hour${hours === 1 ? "" : "s"} ago`;
  return { old: false, text: `Forecast updated ${when}` };
}

const NEPAL = "Asia/Kathmandu";
const parts = (timeMs: number, options: Intl.DateTimeFormatOptions) =>
  Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: NEPAL, ...options }).formatToParts(timeMs).map((p) => [p.type, p.value]),
  );

/** For example "Wed 23 Dec, 14:45", always in Nepal time. */
export function nepalLabel(timeMs: number): string {
  const p = parts(timeMs, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  return `${p.weekday} ${p.day} ${p.month}, ${p.hour}:${p.minute}`;
}

export function nepalDay(timeMs: number): string {
  const p = parts(timeMs, { weekday: "short", day: "numeric" });
  return `${p.weekday} ${p.day}`;
}
