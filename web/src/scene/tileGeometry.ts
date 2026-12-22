import { BufferAttribute, BufferGeometry } from "three";
import type { Heightfield, TerrainMeta } from "@/lib/types";

export const TILE_CELLS = 64;
const SKIRT_DEPTH = 1;

/** One square of terrain. Skirts hang from its edges to hide cracks between detail levels. */
export function buildTile(
  field: Heightfield,
  meta: TerrainMeta,
  col: number,
  row: number,
  stride: 1 | 2 | 4,
): BufferGeometry {
  const { minX, maxX, minZ, maxZ } = field.bounds;
  const dx = (maxX - minX) / (meta.cols - 1);
  const dz = (maxZ - minZ) / (meta.rows - 1);
  const n = TILE_CELLS / stride + 1;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const addVertex = (r: number, c: number, drop: number) => {
    const gridCol = col * TILE_CELLS + c * stride;
    const gridRow = row * TILE_CELLS + r * stride;
    const x = minX + gridCol * dx;
    const z = minZ + gridRow * dz;
    positions.push(x, field.heightAt(x, z) - drop, z);
    // Slopes come from the full grid, so lighting matches across tiles and detail levels.
    const sx = (field.heightAt(x + dx, z) - field.heightAt(x - dx, z)) / (2 * dx);
    const sz = (field.heightAt(x, z + dz) - field.heightAt(x, z - dz)) / (2 * dz);
    const length = Math.hypot(sx, 1, sz);
    normals.push(-sx / length, 1 / length, -sz / length);
    uvs.push(gridCol / (meta.cols - 1), 1 - gridRow / (meta.rows - 1));
    return positions.length / 3 - 1;
  };

  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) addVertex(r, c, 0);
  for (let r = 0; r < n - 1; r++) {
    for (let c = 0; c < n - 1; c++) {
      const a = r * n + c;
      indices.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }
  }

  const last = n - 1;
  const edges = [
    (i: number) => [0, last - i], // north
    (i: number) => [last, i], // south
    (i: number) => [i, 0], // west
    (i: number) => [last - i, last], // east
  ];
  for (const edge of edges) {
    let previous: [number, number] | null = null;
    for (let i = 0; i < n; i++) {
      const [r, c] = edge(i);
      const top = r * n + c;
      const bottom = addVertex(r, c, SKIRT_DEPTH);
      if (previous) indices.push(previous[0], previous[1], top, top, previous[1], bottom);
      previous = [top, bottom];
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("normal", new BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}
