import { useEffect, useState } from "react";
import type { Forecast } from "./types";

const REFRESH_MS = 15 * 60_000;

export type ForecastState = { status: "loading" } | { status: "unavailable" } | { status: "ready"; forecast: Forecast };

/** The latest forecast, refreshed while the page is open. A failed refresh keeps the last one. */
export function useForecast(): ForecastState {
  const [state, setState] = useState<ForecastState>({ status: "loading" });
  useEffect(() => {
    const stop = new AbortController();
    const load = async () => {
      try {
        const response = await fetch("/api/weather", { signal: stop.signal });
        if (!response.ok) throw new Error(String(response.status));
        setState({ status: "ready", forecast: await response.json() });
      } catch {
        if (!stop.signal.aborted) setState((old) => (old.status === "ready" ? old : { status: "unavailable" }));
      }
    };
    void load();
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      stop.abort();
      clearInterval(timer);
    };
  }, []);
  return state;
}

/** The current time, updated every minute. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
