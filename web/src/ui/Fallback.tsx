import type { Checkpoint } from "@/lib/types";
import { Credits } from "./Credits";
import { RouteList } from "./RouteList";

interface FallbackProps {
  reason: "failed" | "unsupported";
  checkpoints: Checkpoint[];
  imageYear: number;
}

export function Fallback({ reason, checkpoints, imageYear }: FallbackProps) {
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
      <RouteList checkpoints={checkpoints} />
      <Credits imageYear={imageYear} />
    </main>
  );
}
