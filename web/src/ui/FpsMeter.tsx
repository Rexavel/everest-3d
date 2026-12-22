"use client";

import { useEffect, useState } from "react";

/** Frame rate over the last second and the lowest so far. Shown with ?debug=1. */
export function FpsMeter() {
  const [text, setText] = useState("");
  useEffect(() => {
    if (!new URLSearchParams(location.search).has("debug")) return;
    let frames = 0;
    let since = performance.now();
    let lowest = Infinity;
    let request = requestAnimationFrame(function tick(now) {
      frames++;
      if (now - since >= 1000) {
        const fps = Math.round((frames * 1000) / (now - since));
        lowest = Math.min(lowest, fps);
        setText(`${fps} fps, lowest ${lowest}`);
        frames = 0;
        since = now;
      }
      request = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(request);
  }, []);
  return text && <output className="fps">{text}</output>;
}
