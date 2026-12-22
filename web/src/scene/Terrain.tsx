"use client";

import { useTexture } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { Color, LOD, Mesh, MeshStandardMaterial, SRGBColorSpace, Vector3, type Texture } from "three";
import type { Mountain } from "@/lib/types";
import { HAZE } from "./look";
import { TILE_CELLS, buildTile } from "./tileGeometry";

const MEDIUM_DISTANCE = 40;
const FAR_DISTANCE = 100;
const EDGE_FADE = 14;

const GRAIN = /* glsl */ `
  float groundHash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float groundNoise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(groundHash(i), groundHash(i + vec3(1, 0, 0)), f.x),
          mix(groundHash(i + vec3(0, 1, 0)), groundHash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(groundHash(i + vec3(0, 0, 1)), groundHash(i + vec3(1, 0, 1)), f.x),
          mix(groundHash(i + vec3(0, 1, 1)), groundHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
`;

/** Satellite-coloured ground that dissolves into haze at the edge of the mapped area. */
function createMaterial(map: Texture, bounds: Mountain["field"]["bounds"]) {
  const material = new MeshStandardMaterial({ map, roughness: 0.95, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.areaMin = { value: new Vector3(bounds.minX, 0, bounds.minZ) };
    shader.uniforms.areaMax = { value: new Vector3(bounds.maxX, 0, bounds.maxZ) };
    shader.uniforms.hazeColour = { value: new Color(HAZE) };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vGround;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGround = (modelMatrix * vec4(position, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vGround;\nuniform vec3 areaMin;\nuniform vec3 areaMax;\nuniform vec3 hazeColour;\n" + GRAIN,
      )
      // The satellite image is about 10 m per pixel, so add fine snow texture up close.
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        float nearness = 1.0 - smoothstep(8.0, 45.0, distance(vGround, cameraPosition));
        if (nearness > 0.0) {
          float grain = groundNoise(vGround * 2.3) * 0.5 + groundNoise(vGround * 7.1) * 0.3 + groundNoise(vGround * 19.0) * 0.2;
          diffuseColor.rgb *= 1.0 + (grain - 0.5) * 0.34 * nearness;
        }`,
      )
      .replace(
        "#include <opaque_fragment>",
        `#include <opaque_fragment>
        vec2 inset = min(vGround.xz - areaMin.xz, areaMax.xz - vGround.xz);
        float edge = 1.0 - smoothstep(0.0, ${EDGE_FADE.toFixed(1)}, min(inset.x, inset.y));`,
      )
      // After tone mapping, so the haze is exactly the sky's colour.
      .replace(
        "#include <colorspace_fragment>",
        "gl_FragColor.rgb = mix(gl_FragColor.rgb, hazeColour, edge);\n#include <colorspace_fragment>",
      );
  };
  return material;
}

export function Terrain({ mountain, detailed }: { mountain: Mountain; detailed: boolean }) {
  const texture = useTexture(mountain.imageUrl);
  const gl = useThree((s) => s.gl);

  const { tiles, material } = useMemo(() => {
    const map = texture.clone();
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    map.needsUpdate = true;
    const { field, meta } = mountain;
    const material = createMaterial(map, field.bounds);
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
          mesh.castShadow = detailed;
          mesh.receiveShadow = detailed;
          if (stride === levels[0][0]) lod.position.copy(centre);
          mesh.position.copy(centre).sub(lod.position);
          lod.addLevel(mesh, distance);
        }
        tiles.push(lod);
      }
    }
    return { tiles, material };
  }, [texture, gl, mountain, detailed]);

  useEffect(
    () => () => {
      material.map?.dispose();
      material.dispose();
      for (const lod of tiles) for (const { object } of lod.levels) (object as Mesh).geometry.dispose();
    },
    [tiles, material],
  );

  return (
    <group>
      {tiles.map((lod) => (
        <primitive key={lod.uuid} object={lod} />
      ))}
    </group>
  );
}
