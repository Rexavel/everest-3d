const PUFF_RISE_S = 0.12;
const PUFF_END_S = 1.8;
/** Used when there is no forecast. */
const LIGHT_SNOW = { snow: 0.45, wind: 0.2 };

/** How strongly each snow effect shows, from 0 to 1. */
export function snowLevels(
  speed: number,
  sinceArrivalS: number | null,
  reducedMotion: boolean,
  weather: { snow: number; wind: number } = LIGHT_SNOW,
): { drift: number; streak: number; puff: number } {
  // Falling snow, plus snow that strong wind lifts off the ground.
  const drift = Math.min(1, 0.02 + 0.7 * weather.snow + 0.45 * weather.wind ** 2);
  if (reducedMotion) return { drift, streak: 0, puff: 0 };
  const flight = Math.min(1, Math.max(0, speed)) ** 0.8;
  const gale = 0.4 * Math.max(0, weather.wind - 0.25);
  let puff = 0;
  if (sinceArrivalS !== null && sinceArrivalS >= 0 && sinceArrivalS < PUFF_END_S) {
    puff = Math.min(1, sinceArrivalS / PUFF_RISE_S) * (1 - sinceArrivalS / PUFF_END_S) ** 1.5;
  }
  return { drift, streak: Math.max(flight, gale), puff };
}
