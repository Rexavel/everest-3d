"use client";

import { useTexture } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { LOD, Mesh, NoColorSpace, RepeatWrapping, SRGBColorSpace, type Texture } from "three";
import type { Mountain } from "@/lib/types";
import { createGroundMaterial } from "./groundMaterial";
import { TILE_CELLS, buildTile } from "./tileGeometry";

const MEDIUM_DISTANCE = 60;
const FAR_DISTANCE = 140;

export function Terrain({ mountain, detailed }: { mountain: Mountain; detailed: boolean }) {
  const { surface, rock, snow, skyView } = mountain.images;
  const loaded = useTexture([surface, rock, snow, skyView]);
  const gl = useThree((s) => s.gl);

  const { tiles, material, textures } = useMemo(() => {
    const prepare = (source: Texture, colour: boolean, tiling: boolean) => {
      const texture = source.clone();
      texture.colorSpace = colour ? SRGBColorSpace : NoColorSpace;
      if (tiling) texture.wrapS = texture.wrapT = RepeatWrapping;
      texture.anisotropy = Math.min(detailed ? 8 : 4, gl.capabilities.getMaxAnisotropy());
      texture.needsUpdate = true;
      return texture;
    };
    const textures = {
      surface: prepare(loaded[0], true, false),
      rock: prepare(loaded[1], false, true),
      snow: prepare(loaded[2], false, true),
      skyView: prepare(loaded[3], false, false),
    };
    const { field, meta } = mountain;
    const material = createGroundMaterial(textures, field.bounds);
    const levels = detailed
      ? ([[1, 0], [2, MEDIUM_DISTANCE], [4, FAR_DISTANCE]] as const)
      : ([[2, 0], [4, MEDIUM_DISTANCE]] as const);
    const tiles: LOD[] = [];
    for (let row = 0; row < (meta.rows - 1) / TILE_CELLS; row++) {
      for (let col = 0; col < (meta.cols - 1) / TILE_CELLS; col++) {
        const lod = new LOD();
        for (const [stride, distance] of levels) {
          const geometry = buildTile(field, meta, col, row, stride);
          // LOD measures distance from its own position, so centre each tile on itself.
          const centre = geometry.boundingSphere!.center.clone();
          geometry.translate(-centre.x, -centre.y, -centre.z);
          const mesh = new Mesh(geometry, material);
          mesh.castShadow = mesh.receiveShadow = detailed;
          if (stride === levels[0][0]) lod.position.copy(centre);
          mesh.position.copy(centre).sub(lod.position);
          lod.addLevel(mesh, distance);
        }
        tiles.push(lod);
      }
    }
    return { tiles, material, textures };
  }, [loaded, gl, mountain, detailed]);

  useEffect(
    () => () => {
      Object.values(textures).forEach((t) => t.dispose());
      material.dispose();
      for (const lod of tiles) for (const { object } of lod.levels) (object as Mesh).geometry.dispose();
    },
    [tiles, material, textures],
  );

  return (
    <group>
      {tiles.map((lod) => (
        <primitive key={lod.uuid} object={lod} />
      ))}
    </group>
  );
}
