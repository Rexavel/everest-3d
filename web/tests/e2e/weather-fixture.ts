import { test as base } from "@playwright/test";
import { sampleForecast } from "../../src/test/sampleForecast";
import type { Forecast } from "../../src/weather/types";

const STEP = 3 * 3_600_000;
export const startOfForecast = () => Math.floor(Date.now() / STEP) * STEP;

/** Every test gets a made-up forecast, so results don't depend on today's weather. */
export const test = base.extend<{ forecast: Forecast | null }>({
  forecast: [async ({}, provide) => provide({ ...sampleForecast(undefined, startOfForecast()), issuedAt: new Date(Date.now() - 2.2 * 3_600_000).toISOString() }), { option: true }],
  page: async ({ page, forecast }, provide) => {
    await page.route("**/api/weather", (route) =>
      forecast ? route.fulfill({ json: forecast }) : route.fulfill({ status: 503, json: { error: "unavailable" } }),
    );
    await provide(page);
  },
});
