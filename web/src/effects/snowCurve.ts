const PUFF_RISE_S = 0.12;
const PUFF_END_S = 1.8;

/** How strongly each snow effect shows, from 0 to 1. */
export function snowLevels(
  speed: number,
  sinceArrivalS: number | null,
  reducedMotion: boolean,
): { drift: number; streak: number; puff: number } {
  const drift = 0.35;
  if (reducedMotion) return { drift, streak: 0, puff: 0 };
  const streak = Math.min(1, Math.max(0, speed)) ** 0.8;
  let puff = 0;
  if (sinceArrivalS !== null && sinceArrivalS >= 0 && sinceArrivalS < PUFF_END_S) {
    puff = Math.min(1, sinceArrivalS / PUFF_RISE_S) * (1 - sinceArrivalS / PUFF_END_S) ** 1.5;
  }
  return { drift, streak, puff };
}
