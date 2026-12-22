import type { RouteStop } from "@/lib/routeStops";
import { type AheadWeather, type HoursRange, MAX_PACK_KG, type Pace, type PlannerInputs, estimateSection, estimateToEnd, journeyDays } from "@/planner/estimate";
import { WINDOW_HOURS, WINDOW_SNOW_CM, WINDOW_WIND_MS } from "@/weather/window";

const PACES: { value: Pace; label: string }[] = [
  { value: "relaxed", label: "Relaxed" },
  { value: "average", label: "Average" },
  { value: "fast", label: "Fast" },
];
const hours = ({ low, high }: HoursRange) => `${low} to ${high} hours`;

interface PlannerPanelProps {
  stops: RouteStop[];
  index: number;
  inputs: PlannerInputs;
  /** Forecast for the next section at the chosen time, if there is one. */
  weather?: AheadWeather;
  onChange(inputs: PlannerInputs): void;
}

export function PlannerPanel({ stops, index, inputs, weather, onChange }: PlannerPanelProps) {
  const from = Math.max(0, index);
  const next = stops[from + 1];
  const section = estimateSection(stops, from, inputs, weather);
  const total = estimateToEnd(stops, from, inputs, weather);
  const days = journeyDays();
  return (
    <section className="planner" aria-label="Climbing times">
      <h2>Climbing times</h2>
      <fieldset>
        <legend>Pace</legend>
        <div className="choices">
          {PACES.map(({ value, label }) => (
            <label key={value}>
              <input type="radio" name="pace" checked={inputs.pace === value} onChange={() => onChange({ ...inputs, pace: value })} />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="pack">
        <span>
          Pack weight <output>{inputs.packKg} kg</output>
        </span>
        <input type="range" min={0} max={MAX_PACK_KG} value={inputs.packKg} aria-label="Pack weight" aria-valuetext={`${inputs.packKg} kilograms`} onChange={(e) => onChange({ ...inputs, packKg: Number(e.target.value) })} />
      </label>
      <label className="oxygen">
        <input type="checkbox" checked={inputs.oxygen} onChange={(e) => onChange({ ...inputs, oxygen: e.target.checked })} />
        <span>Supplemental oxygen above Camp 3</span>
      </label>
      <dl>
        {section && next && (
          <div>
            <dt>Climbing time to {next.name}</dt>
            <dd data-testid="to-next">{hours(section)}</dd>
          </div>
        )}
        {total && (
          <div>
            <dt>Climbing time to the summit</dt>
            <dd data-testid="to-summit">{hours(total)}</dd>
          </div>
        )}
        <div>
          <dt>Base Camp to the summit, with acclimatisation</dt>
          <dd data-testid="expedition">
            {days.low} to {days.high} days
          </dd>
        </div>
      </dl>
      <details>
        <summary>How this works</summary>
        <p>
          Climbing times use distance, climb and altitude, tuned to published times for each section.
          {weather ? " The next section also allows for forecast wind and snow." : ""} They leave out rests at camps.
        </p>
        <p>
          The number of days includes rest, trips between camps to adjust to the altitude, and waiting for weather, but not the way down. A faster pace doesn&apos;t shorten it, because
          your body needs the same time to adjust. Based on{" "}
          {days.sources.map((s, i) => (
            <span key={s.url}>
              {i > 0 && " and "}
              <a href={s.url}>{s.name}</a>
            </span>
          ))}
          .
        </p>
        <p>
          Forecast ranges come from past forecasts checked against Everest weather stations. About one reading in ten was
          above the range, and one in ten below. They get wider for later days, which is our own estimate. At Camp 4 and
          higher, real wind is often stronger than forecast.
        </p>
        <p>
          Green on the slider means summit wind up to {WINDOW_WIND_MS} m/s, even at the high end of the forecast, for at least{" "}
          {WINDOW_HOURS} hours, with no more than {WINDOW_SNOW_CM} cm of snow in the day before. The wind limit follows a{" "}
          <a href="https://www.outsideonline.com/1813511/summit-weather-windows-everest-too-narrow-safety/">rule of thumb many teams use</a>;
          the rest is our choice. It isn&apos;t advice to climb.
        </p>
      </details>
    </section>
  );
}
