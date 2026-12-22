import type { Forecast } from "@/weather/types";
import { ageText, nepalDay, nepalLabel } from "@/weather/timeline";

interface TimeSliderProps {
  forecast: Forecast;
  windows: { from: number; to: number }[];
  /** The chosen step, or null for now. */
  step: number | null;
  now: number;
  onStep(step: number | null): void;
}

export function TimeSlider({ forecast, windows, step, now, onStep }: TimeSliderProps) {
  const last = forecast.times.length - 1;
  const times = forecast.times.map((t) => Date.parse(t));
  const nearest = times.reduce((best, t, i) => (Math.abs(t - now) < Math.abs(times[best] - now) ? i : best), 0);
  const value = step ?? nearest;
  const age = ageText(forecast, now);
  const days = times.flatMap((t, i) => (i === 0 || nepalDay(t) !== nepalDay(times[i - 1]) ? [{ i, label: nepalDay(t) }] : []));
  const percent = (i: number) => `${(i / last) * 100}%`;
  return (
    <div className="timeline">
      <button type="button" className="now" aria-pressed={step === null} onClick={() => onStep(null)}>
        Now
      </button>
      <div className="track">
        {windows.map((w) => (
          <button
            key={w.from}
            type="button"
            className="window"
            style={{ left: percent(w.from), width: percent(w.to - w.from) }}
            aria-label={`Lower wind and snow forecast, from ${nepalLabel(times[w.from])} to ${nepalLabel(times[w.to])}`}
            title="Lower wind and snow forecast"
            onClick={() => onStep(w.from)}
          />
        ))}
        <input
          type="range"
          min={0}
          max={last}
          value={value}
          aria-label="Forecast time"
          aria-valuetext={`${nepalLabel(times[value])} in Nepal`}
          onChange={(e) => onStep(Number(e.target.value))}
        />
        <div className="days" aria-hidden="true">
          {days.map(({ i, label }, n) => (
            // The first day may be nearly over, so its label can collide with the next one.
            <span key={i} style={{ left: percent(i) }} hidden={n === 0 && days[1]?.i < 5}>
              {label}
            </span>
          ))}
        </div>
      </div>
      <p className="age" data-old={age.old} role={age.old ? "alert" : undefined}>
        {age.text}
        <span className="window-note">
          {windows.length > 0 ? ". Green marks a lower wind and snow forecast at the summit." : ". No lower wind and snow spell is forecast at the summit."}
        </span>
      </p>
    </div>
  );
}
