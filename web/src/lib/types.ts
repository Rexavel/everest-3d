/** x east, y up, z south. One unit is 100 m. */
export type Vec3 = [number, number, number];

export interface Area {
  west: number;
  south: number;
  east: number;
  north: number;
}

export interface TerrainMeta extends Area {
  cols: number;
  rows: number;
  minM: number;
  maxM: number;
  imageYear: number;
}

export interface Checkpoint {
  id: string;
  order: number;
  name: string;
  elevationM: number;
  lon: number;
  lat: number;
  pointIndex: number;
}

export interface RouteData {
  name: string;
  points: [number, number][];
  checkpoints: Checkpoint[];
}

export interface Heightfield {
  /** Terrain surface height in scene units. Outside the area, the nearest edge. */
  heightAt(x: number, z: number): number;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export interface Mountain {
  meta: TerrainMeta;
  route: RouteData;
  field: Heightfield;
  /** The route, just above the terrain. */
  path: Vec3[];
  /** Checkpoint positions on the terrain. */
  stops: Vec3[];
  /** Addresses of the ground images. */
  images: { surface: string; rock: string; snow: string; skyView: string };
}
