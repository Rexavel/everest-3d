import { METRES_PER_UNIT, project } from "./geo";
import type { Heightfield, TerrainMeta } from "./types";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function createHeightfield(meta: TerrainMeta, data: Uint16Array): Heightfield {
  const { cols, rows, minM, maxM } = meta;
  const [minX, , minZ] = project(meta.west, meta.north, 0, meta);
  const [maxX, , maxZ] = project(meta.east, meta.south, 0, meta);
  const height = (r: number, c: number) =>
    (minM + (data[r * cols + c] / 65535) * (maxM - minM)) / METRES_PER_UNIT;

  return {
    bounds: { minX, maxX, minZ, maxZ },
    heightAt(x, z) {
      const col = clamp((x - minX) / (maxX - minX), 0, 1) * (cols - 1);
      const row = clamp((z - minZ) / (maxZ - minZ), 0, 1) * (rows - 1);
      const c = Math.min(Math.floor(col), cols - 2);
      const r = Math.min(Math.floor(row), rows - 2);
      const fc = col - c;
      const fr = row - r;
      const north = height(r, c) * (1 - fc) + height(r, c + 1) * fc;
      const south = height(r + 1, c) * (1 - fc) + height(r + 1, c + 1) * fc;
      return north * (1 - fr) + south * fr;
    },
  };
}
