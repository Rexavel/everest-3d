import { type Page, expect } from "@playwright/test";
import { test } from "./weather-fixture";

const NAMES = [
  "Everest Base Camp", "Camp 1", "Camp 2", "Camp 3",
  "Camp 4 (South Col)", "The Balcony", "South Summit", "Summit",
];

const stage = (page: Page) => page.getByRole("main");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function begin(page: Page) {
  await page.goto("/");
  await button(page, "Begin the ascent").click({ timeout: 30_000 });
  await expect(stage(page)).toHaveAttribute("data-mode", "checkpoint", { timeout: 15_000 });
}

async function expectRouteList(page: Page) {
  const items = page.getByRole("listitem");
  await expect(items).toHaveCount(NAMES.length);
  for (const [i, name] of NAMES.entries()) await expect(items.nth(i)).toContainText(name);
}

test("Begin flies to Base Camp and shows its elevation", async ({ page }) => {
  await begin(page);
  await expect(stage(page)).toHaveAttribute("data-checkpoint", "base-camp");
  await expect(page.getByRole("region", { name: "Checkpoint" })).toContainText("5,364 m");
  await expect(button(page, "Previous")).toBeDisabled();
});

test("Next reaches the summit and then stops, without console errors", async ({ page }) => {
  // Vercel serves this script only on deployed sites, so a local build would log a 404.
  await page.route("**/_vercel/insights/script.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await begin(page);
  for (let i = 1; i < NAMES.length; i++) {
    await button(page, "Next").click();
    await expect(page.getByRole("region", { name: "Checkpoint" })).toContainText(NAMES[i]);
  }
  await expect(stage(page)).toHaveAttribute("data-checkpoint", "summit");
  await expect(stage(page)).toHaveAttribute("data-mode", "checkpoint");
  await expect(button(page, "Next")).toBeDisabled();
  expect(errors).toEqual([]);
});

test("See all shows the route, and a checkpoint can be chosen from there", async ({ page }) => {
  await begin(page);
  await button(page, "See all").click();
  await expect(stage(page)).toHaveAttribute("data-mode", "overview");
  await button(page, "Camp 2").first().click();
  await expect(stage(page)).toHaveAttribute("data-checkpoint", "camp-2");
  await expect(stage(page)).toHaveAttribute("data-mode", "checkpoint");
});

test("dragging takes control, and Return to route gives it back", async ({ page }) => {
  await begin(page);
  await expect(button(page, "Return to route")).toHaveCount(0);
  await page.mouse.move(700, 450);
  await page.mouse.down();
  await page.mouse.move(800, 470, { steps: 4 });
  await page.mouse.up();
  await expect(stage(page)).toHaveAttribute("data-mode", "free");
  await button(page, "Return to route").click();
  await expect(stage(page)).toHaveAttribute("data-mode", "checkpoint");
});

test("a failed terrain download still shows the route", async ({ page }) => {
  await page.route("**/heights.bin", (route) => route.abort());
  await page.goto("/");
  await expect(page.getByText("The 3D mountain could not load. The route is listed below.")).toBeVisible();
  await expect(button(page, "Try again")).toBeVisible();
  await expectRouteList(page);
});

test("a failed satellite image still shows the route", async ({ page }) => {
  await page.route("**/surface.webp", (route) => route.abort());
  await page.goto("/");
  await expect(page.getByText("The 3D mountain could not load. The route is listed below.")).toBeVisible();
  await expectRouteList(page);
});

test("a browser without 3D still shows the route", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type.startsWith("webgl") ? null : Reflect.apply(original, this, [type, ...rest]);
    } as typeof original;
  });
  await page.goto("/");
  await expect(page.getByText("Your browser can't show the 3D mountain. The route is listed below.")).toBeVisible();
  await expectRouteList(page);
});

test("the whole journey works from the keyboard", async ({ page }) => {
  await page.goto("/");
  await expect(button(page, "Begin the ascent")).toBeEnabled({ timeout: 30_000 });
  for (let i = 0; i < 8; i++) {
    if (await button(page, "Begin the ascent").evaluate((el) => el === document.activeElement)) break;
    await page.keyboard.press("Tab");
  }
  await page.keyboard.press("Enter");
  await expect(stage(page)).toHaveAttribute("data-checkpoint", "base-camp");
  for (let i = 1; i < NAMES.length; i++) await page.keyboard.press("ArrowRight");
  await expect(stage(page)).toHaveAttribute("data-checkpoint", "summit");
  await page.keyboard.press("ArrowLeft");
  await expect(stage(page)).toHaveAttribute("data-checkpoint", "south-summit");
  await page.keyboard.press("Escape");
  await expect(stage(page)).toHaveAttribute("data-mode", "overview");
});

test("sound can be switched at any time", async ({ page }) => {
  await begin(page);
  await button(page, "Mute").click();
  await button(page, "Unmute").click();
  await expect(button(page, "Mute")).toBeVisible();
});

test("choosing Sound off starts the journey muted", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Sound off").check();
  await button(page, "Begin the ascent").click({ timeout: 30_000 });
  await expect(button(page, "Unmute")).toBeVisible();
});

test("the notice and data credits are on screen", async ({ page }) => {
  await begin(page);
  await expect(page.getByText("Educational only. Not for expedition planning.")).toBeVisible();
  await expect(page.getByRole("link", { name: "© OpenStreetMap contributors" })).toHaveAttribute(
    "href", "https://www.openstreetmap.org/copyright",
  );
  await expect(page.getByText("Contains modified Copernicus Sentinel data 2025")).toBeVisible();
  await expect(page.getByText(/produced using Copernicus WorldDEM.*DLR e\.V\./)).toBeVisible();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("controls don't overlap, nothing scrolls sideways, and the sheet opens", async ({ page }) => {
    await begin(page);
    const check = async () => {
      const boxes = await page.locator("button:visible:not(.camp-label)").evaluateAll((all) =>
        all.map((el) => {
          const { left, right, top, bottom } = el.getBoundingClientRect();
          return { name: el.textContent, left, right, top, bottom };
        }),
      );
      for (const [i, a] of boxes.entries()) {
        expect(a.left).toBeGreaterThanOrEqual(0);
        expect(a.right).toBeLessThanOrEqual(390);
        for (const b of boxes.slice(i + 1)) {
          const apart = a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5;
          expect(apart, `${a.name} overlaps ${b.name}`).toBe(true);
        }
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    };
    await check();
    await button(page, "Show route").click();
    await check();
    await page.getByRole("list").getByRole("button", { name: /Camp 3/ }).click();
    await expect(stage(page)).toHaveAttribute("data-checkpoint", "camp-3");
  });
});

test.describe("with normal motion", () => {
  test.use({ contextOptions: { reducedMotion: "no-preference" } });

  test("a real flight arrives", async ({ page }) => {
    test.setTimeout(100_000);
    await page.goto("/");
    await button(page, "Begin the ascent").click({ timeout: 30_000 });
    await expect(stage(page)).toHaveAttribute("data-mode", "flying");
    await expect(stage(page)).toHaveAttribute("data-mode", "checkpoint", { timeout: 60_000 });
  });
});
