import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { assembleMountain } from "@/lib/loadMountain";
import type { Mountain } from "@/lib/types";

const file = (name: string) =>
  readFileSync(fileURLToPath(new URL(`../../public/data/everest/${name}`, import.meta.url)));

/** The generated Everest files, loaded from disk for tests. */
export function realMountain(): Mountain {
  const heights = file("heights.bin");
  return assembleMountain(
    JSON.parse(file("terrain.json").toString()),
    JSON.parse(file("route.json").toString()),
    heights.buffer.slice(heights.byteOffset, heights.byteOffset + heights.byteLength) as ArrayBuffer,
    "/data/everest/surface.webp",
  );
}
