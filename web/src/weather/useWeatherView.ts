import { useMemo, useState } from "react";
import type { RouteStop } from "@/lib/routeStops";
import type { PlannerInputs } from "@/planner/estimate";
import { conditionsAt, isExpired, nearestStep, snowDayAt } from "./timeline";
import { useForecast, useNow } from "./useForecast";
import { summitWindows } from "./window";

/** Everything the weather and planner panels need, with or without the 3D scene. */
export function useWeatherView(stops: RouteStop[], index: number) {
  const loaded = useForecast();
  const now = useNow();
  // Kept as a time, not a slider position, so a refreshed forecast doesn't move it.
  const [chosenMs, setChosenMs] = useState<number | null>(null);
  const [inputs, setInputs] = useState<PlannerInputs>({ pace: "average", packKg: 8, oxygen: true });

  const usable = loaded.status === "ready" && !isExpired(loaded.forecast, now);
  const forecast = usable ? loaded.forecast : null;
  // A chosen time that has slipped into the past becomes now again.
  const isNow = !forecast || chosenMs === null || chosenMs < Date.parse(forecast.times[0]);
  const timeMs = isNow ? now : chosenMs;
  const stop = stops[index];
  const next = stops[Math.max(0, index) + 1];

  const windows = useMemo(() => (forecast ? summitWindows(forecast, stops[stops.length - 1].id) : []), [forecast, stops]);
  const conditions = useMemo(
    () => (forecast && stop ? conditionsAt(forecast, stop.id, timeMs) : null),
    [forecast, stop, timeMs],
  );
  // The next section is climbed towards the next camp, so use the weather there.
  const ahead = useMemo(
    () =>
      forecast && next
        ? { windMs: conditionsAt(forecast, next.id, timeMs).windMs, snowfallCm: snowDayAt(forecast, next.id, timeMs) }
        : undefined,
    [forecast, next, timeMs],
  );

  return {
    status: forecast ? ("ready" as const) : loaded.status === "loading" ? ("loading" as const) : ("unavailable" as const),
    forecast, windows, conditions, ahead, now, timeMs, isNow, inputs, setInputs,
    step: forecast ? nearestStep(forecast, timeMs) : 0,
    chooseStep: (step: number | null) => setChosenMs(step === null || !forecast ? null : Date.parse(forecast.times[step])),
  };
}

export type WeatherView = ReturnType<typeof useWeatherView>;
