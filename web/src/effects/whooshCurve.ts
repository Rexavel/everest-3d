export const MAX_GAIN = 0.35;
const MAX_STEADY_GAIN = 0.13;
const LOW_HZ = 250;
const HIGH_HZ = 1800;

/**
 * Loudness and tone of the wind, for a camera speed (0 to 1), a variation (-1 to 1) and the
 * forecast wind (0 to 1).
 */
export function whooshLevels(speed: number, variation: number, wind = 0): { gain: number; filterHz: number } {
  const s = Math.min(1, Math.max(0, speed));
  const flight = MAX_GAIN * 0.88 * s ** 1.4 * (1 + 0.12 * variation);
  const steady = MAX_STEADY_GAIN * Math.min(1, Math.max(0, wind)) ** 1.5;
  const filterHz = (LOW_HZ + (HIGH_HZ - LOW_HZ) * Math.max(0.8 * s, 0.18 * wind)) * (1 + 0.2 * variation);
  return { gain: Math.min(MAX_GAIN, Math.max(flight, steady)), filterHz: Math.min(HIGH_HZ, Math.max(LOW_HZ, filterHz)) };
}
