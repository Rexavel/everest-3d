import type { WeatherView } from "@/weather/useWeatherView";
import { TimeSlider } from "./TimeSlider";

/** The time slider, or a plain explanation when there is no usable forecast. */
export function WeatherTimeline({ view }: { view: WeatherView }) {
  if (view.forecast) {
    return (
      <TimeSlider forecast={view.forecast} windows={view.windows} step={view.step} isNow={view.isNow} now={view.now} onStep={view.chooseStep} />
    );
  }
  return (
    <p className="timeline no-weather" role="status">
      {view.status === "loading"
        ? "Loading the forecast"
        : "Weather is unavailable right now. The route and time estimates still work."}
    </p>
  );
}
