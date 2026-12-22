import type { BufferGeometry } from "three";
import { expect, test } from "vitest";
import { realMountain } from "@/test/realMountain";
import { TILE_CELLS, buildTile } from "./tileGeometry";

const { field, meta } = realMountain();

/** Surface positions (skirts excluded) in one column of a full-detail tile. */
function column(geometry: BufferGeometry, col: number) {
  const n = TILE_CELLS + 1;
  const p = geometry.getAttribute("position");
  return Array.from({ length: n }, (_, r) => {
    const i = r * n + col;
    return [p.getX(i), p.getY(i), p.getZ(i)];
  });
}

test("neighbouring tiles share edge positions", () => {
  const west = buildTile(field, meta, 0, 0, 1);
  const east = buildTile(field, meta, 1, 0, 1);
  expect(column(west, TILE_CELLS)).toEqual(column(east, 0));
});

test("lower detail uses fewer triangles", () => {
  const full = buildTile(field, meta, 0, 0, 1).getIndex()!.count;
  expect(buildTile(field, meta, 0, 0, 4).getIndex()!.count).toBeLessThan(full / 8);
});

test("surface triangles face upwards", () => {
  const g = buildTile(field, meta, 4, 3, 1);
  const normal = g.getAttribute("normal");
  for (let i = 0; i < (TILE_CELLS + 1) ** 2; i++) expect(normal.getY(i)).toBeGreaterThan(0);
});
