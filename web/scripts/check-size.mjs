// Measures how much a first-time visitor downloads before they can begin.
// Usage: npm run build && npm run check:size   (or set BASE_URL to test a deployed site)
import { spawn } from "node:child_process";
import { chromium } from "@playwright/test";

const PORT = 3419;
const baseURL = process.env.BASE_URL ?? `http://localhost:${PORT}`;
const cases = [
  { name: "desktop", limitMB: 8, options: { viewport: { width: 1440, height: 860 } } },
  { name: "phone", limitMB: 5, options: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
];

const server = process.env.BASE_URL
  ? null
  : spawn("node", ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], { stdio: "ignore" });

let failed = false;
let browser;
try {
  for (let i = 0; ; i++) {
    if (await fetch(baseURL).then((r) => r.ok, () => false)) break;
    if (i > 60) throw new Error(`No site at ${baseURL}. Run npm run build first.`);
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  browser = await chromium.launch({
    args: process.platform === "darwin" ? ["--use-angle=metal"] : ["--enable-unsafe-swiftshader"],
  });
  for (const { name, limitMB, options } of cases) {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    const session = await context.newCDPSession(page);
    await session.send("Network.enable");
    let bytes = 0;
    session.on("Network.loadingFinished", (e) => (bytes += e.encodedDataLength));
    await page.goto(baseURL);
    await page.locator(".opening .primary:enabled").waitFor({ timeout: 45_000 });
    await page.waitForTimeout(500);
    const mb = bytes / 1e6;
    const ok = mb > 0.5 && mb <= limitMB;
    failed ||= !ok;
    console.log(`${ok ? "ok  " : "FAIL"} ${name}: ${mb.toFixed(2)} MB (limit ${limitMB} MB)`);
    await context.close();
  }
} finally {
  await browser?.close();
  server?.kill();
}
process.exit(failed ? 1 : 0);
