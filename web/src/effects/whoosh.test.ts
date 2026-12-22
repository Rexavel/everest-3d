import { expect, test } from "vitest";
import { createWhoosh } from "./whoosh";

function exerciseAll(w: ReturnType<typeof createWhoosh>) {
  w.newFlight();
  w.update(1, 0.5);
  w.setMuted(true);
  w.setMuted(false);
  w.dispose();
}

test("blocked audio is not an error", async () => {
  const w = createWhoosh(() => {
    throw new Error("blocked");
  });
  expect(await w.enable()).toBe(false);
  expect(() => exerciseAll(w)).not.toThrow();
});

test("a browser without audio is not an error", async () => {
  // Node has no AudioContext, like an unsupported browser.
  const w = createWhoosh();
  expect(await w.enable()).toBe(false);
  expect(() => exerciseAll(w)).not.toThrow();
});

test("nothing plays before sound is enabled", () => {
  let created = 0;
  const w = createWhoosh(() => {
    created++;
    throw new Error("should not be called");
  });
  w.newFlight();
  w.update(1, 0.5);
  expect(created).toBe(0);
});
