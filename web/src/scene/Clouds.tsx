"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
  DataTexture, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Mesh, PlaneGeometry,
  RedFormat, ShaderMaterial, Vector2, Vector3,
} from "three";
import { createRandom } from "@/lib/random";
import type { Mountain } from "@/lib/types";
import { live } from "@/weather/live";
import { ATMOSPHERE, NOISE, atmosphere } from "./look";

const COUNT = { full: 64, light: 26 };
const PLUME = { full: 34, light: 16 };
/** Clouds sit in the valleys, well away from the route. */
const ROUTE_GAP = 20;
const GROUND_SAMPLES = { cols: 256, rows: 160 };

const vertexShader = /* glsl */ `
  attribute vec4 place;  // position and width
  attribute vec2 kind;   // random seed, and 1 for snow blowing off the summit
  uniform float time;
  uniform float cover;
  uniform vec3 plume;  // how far summit snow blows, and which way
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vSeed;
  varying float vStrength;
  void main() {
    vUv = position.xy * 2.0;
    vSeed = kind.x * 37.0;
    vec3 centre = place.xyz;
    float width = place.w;
    // More of the clouds appear as cloud cover rises.
    vStrength = 0.9 * smoothstep(kind.x - 0.25, kind.x + 0.1, cover * 1.1 + 0.12);
    if (kind.y > 0.5) {
      // Each puff travels downwind, spreads out and fades, then starts again.
      float age = fract(kind.x + time * 0.045);
      float wander = kind.x * 40.0;
      centre += plume * age + vec3(sin(wander * 1.7) * 1.2, 1.6 + sin(wander) * 1.3, cos(wander) * 1.8) * age;
      width = mix(0.9, 8.5, sqrt(age));
      vStrength = smoothstep(0.0, 0.05, age) * pow(1.0 - age, 1.6) * 0.72 * smoothstep(1.0, 16.0, length(plume));
    } else {
      centre.x += sin(time * 0.012 + kind.x * 6.28) * 5.0;
    }
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vWorld = centre + right * position.x * width * 1.7 + up * position.y * width * mix(0.8, 1.1, kind.y);
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
  }
`;
const fragmentShader = /* glsl */ `
  uniform float time;
  uniform vec3 cloudLight;
  uniform vec3 cloudShade;
  uniform sampler2D ground;
  uniform vec2 areaMin;
  uniform vec2 areaMax;
  uniform vec2 heightRange;
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vSeed;
  varying float vStrength;
  ${ATMOSPHERE}
  ${NOISE}
  float billow(vec2 p) {
    vec3 q = vec3(p * 1.5, vSeed + time * 0.025);
    return noise3(q) * 0.5 + noise3(q * 2.1 + 3.0) * 0.27 + noise3(q * 4.4 + 7.0) * 0.15 + noise3(q * 9.1) * 0.08;
  }
  void main() {
    float body = 1.0 - smoothstep(0.1, 1.0, length(vUv));
    float density = billow(vUv);
    float alpha = smoothstep(0.42, 0.95, density + body * 0.62 - 0.06) * smoothstep(0.0, 0.25, body) * vStrength;
    // Fade out just above the ground, so clouds never show a hard edge against the slope.
    vec2 place = (vWorld.xz - areaMin) / (areaMax - areaMin);
    float inside = step(0.0, min(place.x, place.y)) * step(max(place.x, place.y), 1.0);
    float floorHeight = mix(-100.0, mix(heightRange.x, heightRange.y, texture2D(ground, place).r), inside);
    alpha *= smoothstep(0.0, 3.5, vWorld.y - floorHeight);
    float range = distance(vWorld, cameraPosition);
    alpha *= smoothstep(3.0, 16.0, range);
    if (alpha < 0.004) discard;
    // Brighter towards the sun, blue-grey underneath.
    vec3 sunInView = (viewMatrix * vec4(sunDirection, 0.0)).xyz;
    float lit = clamp(0.62 + dot(vUv, normalize(sunInView.xy + 1e-4)) * 0.34 + (density - 0.5) * 0.9, 0.0, 1.0);
    vec3 colour = mix(cloudShade, cloudLight, lit);
    vec3 view = normalize(vWorld - cameraPosition);
    colour = mix(colour, skyColour(vec3(view.x, max(view.y, 0.0), view.z)), 1.0 - exp(-range * 0.0024 * hazeDensity));
    gl_FragColor = vec4(colour, alpha);
    #include <colorspace_fragment>
  }
`;

function createClouds({ field, path, stops }: Mountain, detailed: boolean) {
  const { minX, maxX, minZ, maxZ } = field.bounds;
  const random = createRandom(21);
  const places: number[] = [];
  const kinds: number[] = [];

  const { cols, rows } = GROUND_SAMPLES;
  const heights = Array.from({ length: cols * rows }, (_, i) =>
    field.heightAt(
      minX + (((i % cols) + 0.5) / cols) * (maxX - minX),
      minZ + ((Math.floor(i / cols) + 0.5) / rows) * (maxZ - minZ),
    ),
  );
  const low = heights.reduce((a, b) => Math.min(a, b));
  const high = heights.reduce((a, b) => Math.max(a, b));
  const valley = low + (high - low) * 0.2;

  const count = detailed ? COUNT.full : COUNT.light;
  for (let attempt = 0; kinds.length / 2 < count && attempt < 4000; attempt++) {
    const x = minX - 25 + random() * (maxX - minX + 50);
    const z = minZ - 25 + random() * (maxZ - minZ + 50);
    const outside = Math.max(minX - x, x - maxX, minZ - z, z - maxZ);
    const base = outside > -10 ? low : field.heightAt(x, z);
    if (base > valley) continue;
    if (path.some((p, i) => i % 6 === 0 && Math.hypot(p[0] - x, p[2] - z) < ROUTE_GAP)) continue;
    places.push(x, base + 1 + random() * 4.5, z, 16 + random() * 22);
    kinds.push(random(), 0);
  }
  const summit = stops.reduce((a, b) => (b[1] > a[1] ? b : a));
  for (let i = 0; i < (detailed ? PLUME.full : PLUME.light); i++) {
    places.push(summit[0] + 0.4, summit[1] + 0.1, summit[2] - 0.2, 1);
    kinds.push(i / (detailed ? PLUME.full : PLUME.light), 1);
  }

  const ground = new DataTexture(
    new Uint8Array(heights.map((h) => ((h - low) / (high - low)) * 255)), cols, rows, RedFormat,
  );
  ground.minFilter = ground.magFilter = LinearFilter;
  ground.unpackAlignment = 1;
  ground.needsUpdate = true;

  const plane = new PlaneGeometry(1, 1);
  const geometry = new InstancedBufferGeometry();
  geometry.setIndex(plane.getIndex());
  geometry.setAttribute("position", plane.getAttribute("position"));
  geometry.setAttribute("place", new InstancedBufferAttribute(new Float32Array(places), 4));
  geometry.setAttribute("kind", new InstancedBufferAttribute(new Float32Array(kinds), 2));
  geometry.instanceCount = kinds.length / 2;
  const material = new ShaderMaterial({
    vertexShader, fragmentShader, transparent: true, depthWrite: false, side: DoubleSide,
    uniforms: {
      ...atmosphere,
      cover: { value: 0.35 },
      plume: { value: new Vector3() },
      time: { value: 0 },
      ground: { value: ground },
      areaMin: { value: new Vector2(minX, minZ) },
      areaMax: { value: new Vector2(maxX, maxZ) },
      heightRange: { value: new Vector2(low, high) },
    },
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return { mesh, places, kinds, order: kinds.filter((_, i) => i % 2 === 0).map((_, i) => i) };
}

interface CloudsProps {
  mountain: Mountain;
  detailed: boolean;
  reducedMotion: boolean;
}

/** Valley clouds, and snow blowing off the highest point. Decoration, not a forecast. */
export function Clouds({ mountain, detailed, reducedMotion }: CloudsProps) {
  const clouds = useMemo(() => createClouds(mountain, detailed), [mountain, detailed]);
  const sortedFrom = useMemo(() => new Vector3(Infinity, 0, 0), []);
  useEffect(
    () => () => {
      clouds.mesh.material.uniforms.ground.value.dispose();
      clouds.mesh.material.dispose();
      clouds.mesh.geometry.dispose();
    },
    [clouds],
  );

  useFrame(({ camera, scene }, delta) => {
    const mesh = scene.getObjectById(clouds.mesh.id) as typeof clouds.mesh | undefined;
    if (!mesh) return;
    const uniforms = mesh.material.uniforms;
    uniforms.cover.value = live.cloud;
    (uniforms.plume.value as Vector3).copy(live.windFrom).multiplyScalar(-(1 + live.wind * 34));
    if (!reducedMotion) uniforms.time.value += Math.min(delta, 0.1);
    // Draw the furthest clouds first. Only needed again once the camera has moved a little.
    if (camera.position.distanceToSquared(sortedFrom) < 4) return;
    scene.userData.cloudsSortedFrom = sortedFrom.copy(camera.position);
    const { places, kinds, order } = clouds;
    const far = (i: number) =>
      (places[i * 4] - camera.position.x) ** 2 + (places[i * 4 + 1] - camera.position.y) ** 2 + (places[i * 4 + 2] - camera.position.z) ** 2;
    const place = mesh.geometry.getAttribute("place") as InstancedBufferAttribute;
    const kind = mesh.geometry.getAttribute("kind") as InstancedBufferAttribute;
    [...order].sort((a, b) => far(b) - far(a)).forEach((from, to) => {
      place.setXYZW(to, places[from * 4], places[from * 4 + 1], places[from * 4 + 2], places[from * 4 + 3]);
      kind.setXY(to, kinds[from * 2], kinds[from * 2 + 1]);
    });
    place.needsUpdate = kind.needsUpdate = true;
  });

  return <primitive object={clouds.mesh} />;
}
