import type { Vec3 } from "@/lib/types";
import type { Conditions } from "./types";

/** How the scene should look and sound. Everything except the direction is from 0 to 1. */
export interface SceneWeather {
  daylight: number;
  warmth: number;
  cloud: number;
  snow: number;
  wind: number;
  /** Points towards where the wind comes from. */
  windFrom: Vec3;
}

/** Shown only by the "Demo storm" button. Never used in the planner or forecast numbers. */
export const DEMO_STORM: Conditions = {
  temperatureC: -32, temperatureLowC: -35, temperatureHighC: -29, windMs: 32, windLowMs: 27, windHighMs: 38,
  windFromDeg: 285, snowfallCm: 4, cloudPercent: 100,
};

const FULL_WIND_MS = 35;
const FULL_SNOW_CM = 3;

const smoothstep = (low: number, high: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - low) / (high - low)));
  return t * t * (3 - 2 * t);
};
const share = (v: number, full: number) => Math.min(1, Math.max(0, v / full));

export function sceneAt(c: Conditions, sun: Vec3): SceneWeather {
  const daylight = smoothstep(-0.14, 0.12, sun[1]);
  const angle = (c.windFromDeg * Math.PI) / 180;
  return {
    daylight,
    warmth: daylight * (1 - smoothstep(0.08, 0.5, sun[1])),
    cloud: share(c.cloudPercent, 100),
    snow: share(c.snowfallCm, FULL_SNOW_CM),
    wind: share(c.windMs, FULL_WIND_MS),
    windFrom: [Math.sin(angle), 0, -Math.cos(angle)],
  };
}

/** One set of conditions for the wide view. Directions are averaged as arrows. */
export function average(all: Conditions[]): Conditions {
  const result = { ...all[0] };
  for (const key of Object.keys(result) as (keyof Conditions)[]) {
    result[key] = all.reduce((total, c) => total + c[key], 0) / all.length;
  }
  const radians = all.map((c) => (c.windFromDeg * Math.PI) / 180);
  const [x, y] = [radians.reduce((t, r) => t + Math.sin(r), 0), radians.reduce((t, r) => t + Math.cos(r), 0)];
  result.windFromDeg = ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360;
  return result;
}
