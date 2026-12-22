export const MAX_GAIN = 0.35;
const LOW_HZ = 250;
const HIGH_HZ = 1800;

/** Loudness and tone of the wind for a camera speed (0 to 1) and a variation (-1 to 1). */
export function whooshLevels(speed: number, variation: number): { gain: number; filterHz: number } {
  const s = Math.min(1, Math.max(0, speed));
  const gain = Math.min(MAX_GAIN, MAX_GAIN * 0.88 * s ** 1.4 * (1 + 0.12 * variation));
  const filterHz = (LOW_HZ + (HIGH_HZ - LOW_HZ) * 0.8 * s) * (1 + 0.2 * variation);
  return { gain, filterHz: Math.min(HIGH_HZ, Math.max(LOW_HZ, filterHz)) };
}
