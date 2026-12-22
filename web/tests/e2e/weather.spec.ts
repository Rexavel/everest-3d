import { type Page, expect } from "@playwright/test";
import { sampleForecast } from "../../src/test/sampleForecast";
import { nepalLabel } from "../../src/weather/timeline";
import { startOfForecast, test } from "./weather-fixture";

const HOUR = 3_600_000;
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const panel = (page: Page) => page.getByRole("region", { name: "Checkpoint" });
const slider = (page: Page) => page.getByRole("slider", { name: "Forecast time" });

async function begin(page: Page) {
  await page.goto("/");
  await button(page, "Begin the ascent").click({ timeout: 30_000 });
  await expect(page.getByRole("main")).toHaveAttribute("data-mode", "checkpoint", { timeout: 15_000 });
}

test("the panel shows the weather for the selected camp", async ({ page }) => {
  await begin(page);
  await expect(panel(page)).toContainText("8 m/s");
  await expect(page.getByText("Forecast updated 2 hours ago")).toBeVisible();
  await button(page, "Next").click();
  await expect(panel(page)).toContainText("Camp 1");
  await expect(panel(page)).toContainText("12 m/s");
});

test("the slider moves through the forecast by keyboard, in Nepal time", async ({ page }) => {
  await begin(page);
  await slider(page).focus();
  await page.keyboard.press("Home");
  for (let i = 0; i < 20; i++) await page.keyboard.press("ArrowRight");
  await expect(panel(page)).toContainText("5 m/s");
  await expect(panel(page)).toContainText(nepalLabel(startOfForecast() + 20 * 3 * HOUR));
  // The arrow keys moved the slider, not the camera.
  await expect(panel(page)).toContainText("Everest Base Camp");
  await button(page, "Now").click();
  await expect(panel(page)).toContainText("8 m/s");
});

test("a refresh keeps the chosen time", async ({ page }) => {
  await page.clock.install();
  await begin(page);
  await slider(page).fill("20");
  const chosen = nepalLabel(startOfForecast() + 20 * 3 * HOUR);
  await expect(panel(page)).toContainText(chosen);
  // The next run starts three hours later, so every step moves along by one.
  const next = sampleForecast(() => ({ windMs: 17 }), startOfForecast() + 3 * HOUR);
  await page.route("**/api/weather", (route) => route.fulfill({ json: next }));
  await page.clock.fastForward(16 * 60_000);
  await expect(panel(page)).toContainText("17 m/s");
  await expect(panel(page)).toContainText(chosen);
  await expect(slider(page)).toHaveValue("19");
});

test("only the checkpoint is announced, not the ticking clock", async ({ page }) => {
  await begin(page);
  const announced = panel(page).locator("[aria-live]");
  await expect(announced).toContainText("5,364 m");
  await expect(announced).not.toContainText("Nepal");
});

test("without 3D, the forecast and climbing times still work", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type.startsWith("webgl") ? null : Reflect.apply(original, this, [type, ...rest]);
    } as typeof original;
  });
  await page.goto("/");
  await expect(page.getByText("The route is listed below.")).toBeVisible();
  await expect(panel(page)).toContainText("8 m/s");
  await page.getByRole("list").getByRole("button", { name: /Camp 1/ }).click();
  await expect(panel(page)).toContainText("12 m/s");
  await expect(slider(page)).toBeVisible();
  await expect(page.getByTestId("to-summit")).toContainText("hours");
});

test("a calmer spell at the summit is highlighted and can be chosen", async ({ page }) => {
  await begin(page);
  const window = page.getByRole("button", { name: /^Lower wind and snow forecast/ });
  await expect(window).toHaveCount(1);
  await window.click();
  await expect(panel(page)).toContainText(nepalLabel(startOfForecast() + 16 * 3 * HOUR));
});

test("nothing on the page calls a day safe", async ({ page }) => {
  await begin(page);
  await button(page, "Climbing times").click();
  await expect(page.getByRole("main")).not.toContainText(/\bsafe\b/i);
});

test("the demo storm is labelled and changes no numbers", async ({ page }) => {
  await begin(page);
  await button(page, "Climbing times").click();
  const before = [await panel(page).innerText(), await page.getByRole("region", { name: "Climbing times" }).innerText()];
  await button(page, "Demo storm").click();
  await expect(page.getByText("Demo storm, not a forecast")).toBeVisible();
  expect([await panel(page).innerText(), await page.getByRole("region", { name: "Climbing times" }).innerText()]).toEqual(before);
  await button(page, "End demo storm").click();
  await expect(page.getByText("Demo storm, not a forecast")).toHaveCount(0);
});

test("pace changes climbing time but not expedition days", async ({ page }) => {
  await begin(page);
  await button(page, "Climbing times").click();
  const planner = page.getByRole("region", { name: "Climbing times" });
  const climbing = planner.getByTestId("to-summit");
  const days = planner.getByTestId("expedition");
  const [climbBefore, daysBefore] = [await climbing.innerText(), await days.innerText()];
  await planner.getByLabel("Fast").check();
  await expect(climbing).not.toHaveText(climbBefore);
  await expect(days).toHaveText(daysBefore);
  await expect(days).toContainText("36 to 48 days");
});

test.describe("with an old forecast", () => {
  test.use({ forecast: { ...sampleForecast(undefined, startOfForecast()), issuedAt: new Date(Date.now() - 11.3 * HOUR).toISOString() } });
  test("the age is a clear warning", async ({ page }) => {
    await begin(page);
    await expect(page.getByText("This forecast is 11 hours old and may be out of date")).toBeVisible();
  });
});

test.describe("with a forecast that has run out", () => {
  test.use({ forecast: { ...sampleForecast(undefined, startOfForecast() - 8 * 24 * HOUR) } });
  test("old values are never shown as now", async ({ page }) => {
    await begin(page);
    await expect(page.getByText("Weather is unavailable right now. The route and time estimates still work.")).toBeVisible();
    await expect(panel(page)).not.toContainText("m/s");
  });
});

test.describe("without weather", () => {
  test.use({ forecast: null });
  test("the journey and climbing times still work", async ({ page }) => {
    await begin(page);
    await expect(page.getByText("Weather is unavailable right now. The route and time estimates still work.")).toBeVisible();
    await expect(slider(page)).toHaveCount(0);
    await button(page, "Climbing times").click();
    await expect(page.getByTestId("to-next")).toContainText("hours");
    await button(page, "Next").click();
    await expect(panel(page)).toContainText("Camp 1");
  });
});

for (const [width, height] of [[390, 844], [844, 390], [1280, 720]]) {
  test(`nothing overlaps at ${width} x ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await begin(page);
    const overlaps = () =>
      page.evaluate(() => {
        const parts = [...document.querySelectorAll(".panel, .planner, .view-controls button, .steps button, .timeline input, .timeline .now, .sheet-handle, .extras button, .stop")]
          .filter((el) => el.checkVisibility({ visibilityProperty: true }));
        const name = (el: Element) => el.className || el.textContent;
        return parts.flatMap((a, i) =>
          parts.slice(i + 1).filter((b) => {
            if (a.contains(b) || b.contains(a)) return false;
            const [p, q] = [a.getBoundingClientRect(), b.getBoundingClientRect()];
            return p.left < q.right - 0.5 && q.left < p.right - 0.5 && p.top < q.bottom - 0.5 && q.top < p.bottom - 0.5;
          }).map((b) => `${name(a)} / ${name(b)}`),
        );
      });
    expect(await overlaps()).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    if (width > 1000) {
      await button(page, "Climbing times").click();
      expect(await overlaps()).toEqual([]);
    } else {
      await button(page, "Show route").click();
      await expect(page.getByRole("region", { name: "Climbing times" })).toBeVisible();
    }
  });
}
