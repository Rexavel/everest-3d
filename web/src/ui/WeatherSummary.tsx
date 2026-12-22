import { nepalLabel } from "@/weather/timeline";
import type { Conditions } from "@/weather/types";

const POINTS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
const compass = (degrees: number) => POINTS[Math.round(degrees / 45) % 8];
/** Avoids showing "-0". */
const whole = (v: number) => String(Math.round(v) || 0).replace("-", "−");

export function WeatherSummary({ conditions: c, timeMs, isNow }: { conditions: Conditions; timeMs: number; isNow: boolean }) {
  const snow = c.snowfallCm < 0.1 ? "No snow" : `${c.snowfallCm.toFixed(1)} cm of snow in 3 hours`;
  return (
    <div className="weather">
      <p className="weather-main">
        <strong>{whole(c.temperatureC)}°C</strong> <strong>{whole(c.windMs)} m/s</strong> <span>wind</span>
      </p>
      <p className="detail extra">
        Likely {whole(c.temperatureLowC)} to {whole(c.temperatureHighC)}°C, wind {whole(c.windLowMs)} to {whole(c.windHighMs)} m/s from the {compass(c.windFromDeg)}
      </p>
      <p className="detail extra">
        {snow}, {whole(c.cloudPercent)}% cloud
      </p>
      <p className="detail">
        {isNow ? "Now, " : ""}
        {nepalLabel(timeMs)} in Nepal
      </p>
    </div>
  );
}
