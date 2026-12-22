import { useEffect, useState } from "react";
import type { Forecast } from "./types";

const REFRESH_MS = 15 * 60_000;
const RETRY_MS = 30_000;

export type ForecastState = { status: "loading" } | { status: "unavailable" } | { status: "ready"; forecast: Forecast };

/** Runs something when the visitor comes back to the tab. */
function onReturn(action: () => void) {
  const check = () => document.visibilityState === "visible" && action();
  document.addEventListener("visibilitychange", check);
  return () => document.removeEventListener("visibilitychange", check);
}

/** The latest forecast, refreshed while the page is open. A failed refresh keeps the last one. */
export function useForecast(): ForecastState {
  const [state, setState] = useState<ForecastState>({ status: "loading" });
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    let due = 0;
    const load = async () => {
      clearTimeout(timer);
      let wait = REFRESH_MS;
      due = Date.now() + wait;
      try {
        const response = await fetch("/api/weather");
        if (!response.ok) throw new Error(String(response.status));
        const forecast: Forecast = await response.json();
        if (!stopped) setState({ status: "ready", forecast });
      } catch {
        wait = RETRY_MS;
        if (!stopped) setState((old) => (old.status === "ready" ? old : { status: "unavailable" }));
      }
      if (stopped) return;
      due = Date.now() + wait;
      clearTimeout(timer);
      timer = setTimeout(load, wait);
    };
    void load();
    // Background tabs are slowed down, so catch up on return.
    const stopWatching = onReturn(() => Date.now() >= due && void load());
    return () => {
      stopped = true;
      clearTimeout(timer);
      stopWatching();
    };
  }, []);
  return state;
}

/** The current time, updated every minute. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const update = () => setNow(Date.now());
    const timer = setInterval(update, 60_000);
    const stopWatching = onReturn(update);
    return () => {
      clearInterval(timer);
      stopWatching();
    };
  }, []);
  return now;
}
