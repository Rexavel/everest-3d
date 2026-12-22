import type { CSSProperties, ReactNode } from "react";
import type { Mountain } from "@/lib/types";
import { formatMetres, nextSection } from "./profile";

/** The elevation gets narrower and lighter as the air does: 1 at the first camp, 0 at the top. */
function thinness(mountain: Mountain, index: number) {
  const all = mountain.route.checkpoints.map((c) => c.elevationM);
  const low = Math.min(...all);
  const high = Math.max(...all);
  return high === low ? 1 : (high - all[index]) / (high - low);
}

export function CheckpointPanel({ mountain, index, children }: { mountain: Mountain; index: number; children?: ReactNode }) {
  const { checkpoints } = mountain.route;
  const checkpoint = checkpoints[index];
  const next = nextSection(mountain, index);
  const air = thinness(mountain, index);
  const style = { "--width": `${62 + 63 * air}%`, "--weight": Math.round(300 + 450 * air) } as CSSProperties;
  return (
    <section className="panel" aria-label="Checkpoint" aria-live="polite">
      <h2>{checkpoint.name}</h2>
      <p className="elevation" style={style}>
        {formatMetres(checkpoint.elevationM)}
      </p>
      <p className="detail extra">
        Checkpoint {index + 1} of {checkpoints.length}
      </p>
      {children}
      <p className="detail extra next">
        {next
          ? `Next is ${next.name}: ${next.distanceKm.toFixed(1)} km away, ${formatMetres(next.climbM)} higher`
          : "You've reached the end of the route"}
      </p>
    </section>
  );
}
