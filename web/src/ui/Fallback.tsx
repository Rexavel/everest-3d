"use client";

import { useState } from "react";
import type { RouteStop } from "@/lib/routeStops";
import { useWeatherView } from "@/weather/useWeatherView";
import { CheckpointPanel } from "./CheckpointPanel";
import { Credits } from "./Credits";
import { PlannerPanel } from "./PlannerPanel";
import { RouteList } from "./RouteList";
import { WeatherSummary } from "./WeatherSummary";
import { WeatherTimeline } from "./WeatherTimeline";

interface FallbackProps {
  reason: "failed" | "unsupported";
  stops: RouteStop[];
  imageYear: number;
}

/** The route, forecast and climbing times without the 3D scene. */
export function Fallback({ reason, stops, imageYear }: FallbackProps) {
  const [index, setIndex] = useState(0);
  const view = useWeatherView(stops, index);
  return (
    <main className="fallback">
      <h1>Everest, from Base Camp to the summit</h1>
      {reason === "failed" ? (
        <>
          <p>The 3D mountain could not load. The route is listed below.</p>
          <button type="button" className="primary" onClick={() => location.reload()}>
            Try again
          </button>
        </>
      ) : (
        <p>{"Your browser can't show the 3D mountain. The route is listed below."}</p>
      )}
      <RouteList checkpoints={stops} index={index} onSelect={setIndex} />
      <CheckpointPanel stops={stops} index={index}>
        {view.conditions && <WeatherSummary conditions={view.conditions} timeMs={view.timeMs} isNow={view.isNow} />}
      </CheckpointPanel>
      <WeatherTimeline view={view} />
      <PlannerPanel stops={stops} index={index} inputs={view.inputs} weather={view.ahead} onChange={view.setInputs} />
      <Credits imageYear={imageYear} />
    </main>
  );
}
