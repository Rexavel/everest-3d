export interface Conditions {
  temperatureC: number;
  temperatureLowC: number;
  temperatureHighC: number;
  windMs: number;
  windLowMs: number;
  windHighMs: number;
  /** Where the wind comes from, in degrees from north. */
  windFromDeg: number;
  /** Snowfall over the 3 hours before this time. */
  snowfallCm: number;
  cloudPercent: number;
}

export interface Forecast {
  issuedAt: string;
  /** 3-hour steps, in order. */
  times: string[];
  /** One entry per time, for each checkpoint id. */
  stops: Record<string, Conditions[]>;
  /** Snowfall over the 24 hours before each time. Null when part of that day is unknown. */
  snowDayCm: Record<string, (number | null)[]>;
}
