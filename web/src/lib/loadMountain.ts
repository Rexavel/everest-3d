import { project } from "./geo";
import { createHeightfield } from "./heightfield";
import type { Mountain, RouteData, TerrainMeta, Vec3 } from "./types";

const ROUTE_LIFT = 0.05;

export function assembleMountain(
  meta: TerrainMeta,
  route: RouteData,
  heights: ArrayBuffer,
  baseUrl: string,
): Mountain {
  if (heights.byteLength !== meta.cols * meta.rows * 2) {
    throw new Error("The terrain file is incomplete");
  }
  // The file is little-endian, as is every platform that runs WebGL in practice.
  const field = createHeightfield(meta, new Uint16Array(heights));
  const onTerrain = (lon: number, lat: number, lift: number): Vec3 => {
    const [x, , z] = project(lon, lat, 0, meta);
    return [x, field.heightAt(x, z) + lift, z];
  };
  const images = {
    surface: `${baseUrl}/surface.webp`,
    rock: `${baseUrl}/rock-detail.webp`,
    snow: `${baseUrl}/snow-detail.webp`,
    skyView: `${baseUrl}/sky-view.webp`,
  };
  const path = route.points.map(([lon, lat]) => onTerrain(lon, lat, ROUTE_LIFT));
  const stops = route.checkpoints.map((c) => onTerrain(...route.points[c.pointIndex], 0));
  return { meta, route, field, path, stops, images };
}

async function get(url: string, label: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`The ${label} file could not be loaded (${response.status})`);
  return response;
}

export async function loadRoute(baseUrl: string): Promise<RouteData> {
  return (await get(`${baseUrl}/route.json`, "route")).json();
}

/** Loads everything the scene needs. Rejects with a readable message. */
export async function loadMountain(baseUrl: string): Promise<Mountain> {
  const [meta, route, heights] = await Promise.all([
    get(`${baseUrl}/terrain.json`, "terrain").then((r) => r.json() as Promise<TerrainMeta>),
    loadRoute(baseUrl),
    get(`${baseUrl}/heights.bin`, "terrain").then((r) => r.arrayBuffer()),
  ]);
  return assembleMountain(meta, route, heights, baseUrl);
}
