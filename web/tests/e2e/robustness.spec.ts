import { type Page, expect } from "@playwright/test";
import { test } from "./weather-fixture";

const stage = (page: Page) => page.getByRole("main");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const label = (page: Page, name: string) => page.locator(".camp-label").getByText(name, { exact: true });
const arrived = (page: Page) => expect(stage(page)).toHaveAttribute("data-mode", "checkpoint", { timeout: 15_000 });

/** Records every audio context and volume control the page creates. */
async function watchAudio(page: Page) {
  await page.addInitScript(() => {
    const seen: { contexts: AudioContext[]; gains: GainNode[] } = { contexts: [], gains: [] };
    Object.assign(window, { seenAudio: seen });
    const Original = window.AudioContext;
    window.AudioContext = class extends Original {
      constructor() {
        super();
        seen.contexts.push(this);
      }
      createGain() {
        const gain = super.createGain();
        seen.gains.push(gain);
        return gain;
      }
    };
  });
}
interface Watched {
  seenAudio: { contexts: AudioContext[]; gains: GainNode[] };
}
const volume = (page: Page) =>
  page.evaluate(() => Math.max(...(window as unknown as Watched).seenAudio.gains.map((g) => g.gain.value)));

async function open(page: Page) {
  await page.goto("/");
  await expect(button(page, "Begin the ascent")).toBeEnabled({ timeout: 30_000 });
}
async function begin(page: Page) {
  await open(page);
  await button(page, "Begin the ascent").click();
  await arrived(page);
}

test.describe("with normal motion", () => {
  test.use({ contextOptions: { reducedMotion: "no-preference" } });

  test("losing the graphics card mid-flight stops the wind", async ({ page }) => {
    await watchAudio(page);
    await open(page);
    await button(page, "Begin the ascent").click();
    await expect.poll(() => volume(page)).toBeGreaterThan(0.1);
    await page.evaluate(() =>
      document.querySelector("canvas")!.getContext("webgl2")!.getExtension("WEBGL_lose_context")!.loseContext(),
    );
    await expect(page.getByText("The 3D mountain could not load. The route is listed below.")).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => (window as unknown as Watched).seenAudio.contexts.map((c) => c.state)))
      .toEqual(["closed"]);
  });

  test("turning on reduced motion mid-flight stops the wind", async ({ page }) => {
    await watchAudio(page);
    await open(page);
    await button(page, "Begin the ascent").click();
    await expect.poll(() => volume(page)).toBeGreaterThan(0.1);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await arrived(page);
    // Only the quiet forecast wind is left.
    await expect.poll(() => volume(page), { timeout: 4000 }).toBeLessThan(0.03);
  });
});

test("the opening view can't be dragged or zoomed away", async ({ page }) => {
  await open(page);
  const before = await label(page, "Summit").boundingBox();
  await page.mouse.move(800, 300);
  await page.mouse.wheel(0, -2000);
  await page.mouse.down();
  await page.mouse.move(300, 600, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  expect(await label(page, "Summit").boundingBox()).toEqual(before);
});

test("clicking just beside a label in See all still chooses that camp", async ({ page }) => {
  await begin(page);
  await button(page, "See all").click();
  await expect(stage(page)).toHaveAttribute("data-mode", "overview");
  await page.waitForTimeout(200);
  const box = (await label(page, "Camp 2").boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height + 9);
  await arrived(page);
  await expect(stage(page)).toHaveAttribute("data-checkpoint", "camp-2");
});

test("a click on empty snow doesn't leave the route", async ({ page }) => {
  await begin(page);
  await page.mouse.click(1000, 480);
  await page.waitForTimeout(200);
  await expect(stage(page)).toHaveAttribute("data-mode", "checkpoint");
});

test("rotating during a fade to See all still frames the whole route", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 620 });
  await begin(page);
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(stage(page)).toHaveAttribute("data-mode", "overview");
  await expect(label(page, "Everest Base Camp")).toHaveAttribute("data-visible", "true");
  await expect(label(page, "Summit")).toHaveAttribute("data-visible", "true");
});

test("dragging during a fade isn't overridden", async ({ page }) => {
  await begin(page);
  await page.mouse.move(800, 300);
  await page.keyboard.press("ArrowRight");
  await page.mouse.down();
  await page.mouse.move(815, 303, { steps: 2 });
  await page.mouse.up();
  await expect(stage(page)).toHaveAttribute("data-mode", "free");
  const before = (await label(page, "Everest Base Camp").boundingBox())!;
  await page.waitForTimeout(600);
  const after = (await label(page, "Everest Base Camp").boundingBox())!;
  expect(Math.abs(after.x - before.x)).toBeLessThan(3);
  await expect(label(page, "Everest Base Camp")).toHaveAttribute("data-visible", "true");
});

test("the opening screen shows the notice and data credits", async ({ page }) => {
  await open(page);
  await expect(page.getByText("Educational only. Not for expedition planning.")).toBeVisible();
  await expect(page.getByText(/produced using Copernicus WorldDEM.*DLR e\.V\./)).toBeVisible();
});

for (const [width, height] of [[844, 390], [667, 375], [390, 844], [1280, 720]]) {
  test(`See all at ${width} x ${height} keeps the interface clear of the camps`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await begin(page);
    await button(page, "See all").click();
    await expect(stage(page)).toHaveAttribute("data-mode", "overview");
    await page.waitForTimeout(300);
    for (const name of ["Everest Base Camp", "Camp 1", "Camp 2", "Camp 4 (South Col)", "Summit"]) {
      await expect(label(page, name)).toHaveAttribute("data-visible", "true");
    }
    const covered = await page.evaluate(() => {
      const interfaceParts = [...document.querySelectorAll(".panel, .view-controls button, .dock")]
        .filter((el) => el.checkVisibility({ visibilityProperty: true }));
      return [...document.querySelectorAll('.camp-label[data-visible="true"]')].flatMap((el) => {
        const a = el.getBoundingClientRect();
        return interfaceParts
          .filter((part) => {
            const b = part.getBoundingClientRect();
            return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
          })
          .map((part) => `${part.className || part.textContent} covers ${el.textContent}`);
      });
    });
    expect(covered).toEqual([]);
  });
}

test("a sound choice made while loading is kept", async ({ page }) => {
  await page.route("**/heights.bin", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await page.goto("/");
  await page.getByLabel("Sound off").check();
  await expect(button(page, "Begin the ascent")).toBeEnabled({ timeout: 30_000 });
  await expect(page.getByLabel("Sound off")).toBeChecked();
  await button(page, "Begin the ascent").click();
  await expect(button(page, "Unmute")).toBeVisible();
});
