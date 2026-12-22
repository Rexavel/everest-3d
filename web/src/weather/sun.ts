import type { Vec3 } from "@/lib/types";

const RADIANS = Math.PI / 180;

/**
 * Direction of the sun in the scene: x east, y up, z south. Below the horizon, y is negative.
 * Low-precision astronomical formulas, good to well under a degree.
 */
export function sunDirection(timeMs: number, lat: number, lon: number): Vec3 {
  const days = timeMs / 86_400_000 - 10957.5; // since noon on 1 January 2000
  const anomaly = (357.529 + 0.98560028 * days) * RADIANS;
  const longitude =
    (280.459 + 0.98564736 * days + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * RADIANS;
  const tilt = 23.439 * RADIANS;
  const rightAscension = Math.atan2(Math.cos(tilt) * Math.sin(longitude), Math.cos(longitude));
  const declination = Math.asin(Math.sin(tilt) * Math.sin(longitude));
  const siderealHours = 18.697374558 + 24.06570982441908 * days;
  const hourAngle = (siderealHours * 15 + lon) * RADIANS - rightAscension;
  const phi = lat * RADIANS;
  const east = -Math.cos(declination) * Math.sin(hourAngle);
  const up = Math.sin(phi) * Math.sin(declination) + Math.cos(phi) * Math.cos(declination) * Math.cos(hourAngle);
  const north = Math.cos(phi) * Math.sin(declination) - Math.sin(phi) * Math.cos(declination) * Math.cos(hourAngle);
  return [east, up, -north];
}
