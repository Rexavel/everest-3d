import type { CSSProperties, ReactNode } from "react";
import type { RouteStop } from "@/lib/routeStops";
import { formatMetres } from "./profile";

/** The elevation gets narrower and lighter as the air does: 1 at the first camp, 0 at the top. */
function thinness(stops: RouteStop[], index: number) {
  const all = stops.map((c) => c.elevationM);
  const low = Math.min(...all);
  const high = Math.max(...all);
  return high === low ? 1 : (high - all[index]) / (high - low);
}

export function CheckpointPanel({ stops, index, children }: { stops: RouteStop[]; index: number; children?: ReactNode }) {
  const checkpoint = stops[index];
  const next = stops[index + 1];
  const air = thinness(stops, index);
  const style = { "--width": `${62 + 63 * air}%`, "--weight": Math.round(300 + 450 * air) } as CSSProperties;
  return (
    <section className="panel" aria-label="Checkpoint">
      {/* Only this part is announced. The weather below changes every minute. */}
      <div aria-live="polite">
        <h2>{checkpoint.name}</h2>
      <p className="elevation" style={style}>
        {formatMetres(checkpoint.elevationM)}
      </p>
      </div>
      <p className="detail extra">
        Checkpoint {index + 1} of {stops.length}
      </p>
      {children}
      <p className="detail extra next">
        {next
          ? `Next is ${next.name}: ${checkpoint.kmToNext.toFixed(1)} km away, ${formatMetres(next.elevationM - checkpoint.elevationM)} higher`
          : "You've reached the end of the route"}
      </p>
    </section>
  );
}
