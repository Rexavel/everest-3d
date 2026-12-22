import { afterEach, expect, test, vi } from "vitest";
import { realMountain } from "@/test/realMountain";
import { loadMountain } from "./loadMountain";

const meta = {
  cols: 2, rows: 2, west: 86, south: 27, east: 86.1, north: 27.1,
  minM: 5000, maxM: 6000, imageYear: 2025,
};
const route = { name: "Test", points: [[86.05, 27.05]], checkpoints: [] };

function serve(files: Record<string, () => Response>) {
  vi.stubGlobal("fetch", async (url: string) => files[url.split("/").pop()!]());
}
afterEach(() => vi.unstubAllGlobals());

test("rejects when heights.bin has the wrong length", async () => {
  serve({
    "terrain.json": () => Response.json(meta),
    "route.json": () => Response.json(route),
    "heights.bin": () => new Response(new Uint8Array(3)),
  });
  await expect(loadMountain("/short")).rejects.toThrow(/terrain/i);
});

test("rejects when a file is missing", async () => {
  serve({
    "terrain.json": () => Response.json(meta),
    "route.json": () => new Response("", { status: 404 }),
    "heights.bin": () => new Response(new Uint8Array(8)),
  });
  await expect(loadMountain("/missing")).rejects.toThrow(/route/i);
});

test("the real route sits just above the real terrain", () => {
  const { path, stops, field, route: real } = realMountain();
  expect(stops).toHaveLength(real.checkpoints.length);
  for (const [x, y, z] of path) expect(y - field.heightAt(x, z)).toBeCloseTo(0.05);
});
