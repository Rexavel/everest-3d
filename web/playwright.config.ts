import { defineConfig } from "@playwright/test";

const PORT = 3418;
/** Real graphics on a Mac; software rendering elsewhere, which is much slower. */
const graphics =
  process.platform === "darwin"
    ? ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"]
    : ["--enable-unsafe-swiftshader"];
/** Set BASE_URL to test a deployed site instead of a local build. */
const baseURL = process.env.BASE_URL ?? `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 45_000,
  workers: 3,
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL,
    actionTimeout: 10_000,
    viewport: { width: 1280, height: 720 },
    contextOptions: { reducedMotion: "reduce" },
    launchOptions: { args: graphics },
  },
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: `npm run build && npm run start -- -p ${PORT}`,
        url: baseURL,
        timeout: 120_000,
        reuseExistingServer: false,
      },
});
