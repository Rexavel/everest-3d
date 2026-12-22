import { useMemo } from "react";
import type { Mountain } from "@/lib/types";
import { buildProfile, formatMetres } from "./profile";

interface ElevationProfileProps {
  mountain: Mountain;
  index: number;
  onSelect(index: number): void;
}

/** The climb from the side. Each checkpoint is a button at its place on the slope. */
export function ElevationProfile({ mountain, index, onSelect }: ElevationProfileProps) {
  const { line, stops } = useMemo(() => buildProfile(mountain), [mountain]);
  const slope = line.map(({ x, y }) => `${(x * 1000).toFixed(1)},${(100 - y * 100).toFixed(1)}`).join(" L");
  const reached = index < 0 ? 0 : stops[index].x;
  const { checkpoints } = mountain.route;
  return (
    <div className="profile">
      <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <clipPath id="climbed">
            <rect className="climbed" width="1000" height="140" y="-20" style={{ transform: `scaleX(${reached})` }} />
          </clipPath>
        </defs>
        <path className="ground" d={`M0,120 L${slope} L1000,120 Z`} />
        <path className="line" d={`M${slope}`} />
        <path className="line done" d={`M${slope}`} clipPath="url(#climbed)" />
      </svg>
      {checkpoints.map((c, i) => (
        <button
          key={c.id}
          type="button"
          className="stop"
          style={{ left: `${stops[i].x * 100}%`, top: `${100 - stops[i].y * 100}%` }}
          aria-label={c.name}
          aria-current={i === index ? "step" : undefined}
          title={`${c.name}, ${formatMetres(c.elevationM)}`}
          onClick={() => onSelect(i)}
        />
      ))}
    </div>
  );
}
