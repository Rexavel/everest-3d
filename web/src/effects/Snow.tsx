"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
} from "three";
import { motion } from "@/camera/motion";
import { live } from "@/weather/live";
import { snowLevels } from "./snowCurve";

/** Snow fills a box this wide, which travels with the camera. */
const BOX = 22;
const FALL_SPEED = 0.55;
const BREEZE = 0.6;
const GALE = 14;

const flakeVertex = /* glsl */ `
  attribute vec4 seed;
  uniform vec3 offset;
  uniform vec3 travel;
  uniform float streak;
  uniform float drift;
  varying vec2 vUv;
  varying float vAlpha;
  void main() {
    vUv = uv * 2.0 - 1.0;
    // Wrap each flake into the box around the camera.
    vec3 local = mod(seed.xyz * ${BOX.toFixed(1)} + offset - cameraPosition, ${BOX.toFixed(1)}) - ${(BOX / 2).toFixed(1)};
    vec3 centre = (viewMatrix * vec4(local + cameraPosition, 1.0)).xyz;
    float size = mix(0.012, 0.032, seed.w);
    // Stretch along the direction of travel as the camera speeds up.
    vec3 along = (viewMatrix * vec4(travel, 0.0)).xyz * (size + streak * mix(0.35, 1.3, seed.w));
    along = mix(vec3(0.0, size, 0.0), along, step(0.02, streak));
    vec3 across = normalize(cross(along, centre) + vec3(1e-5)) * size;
    vec3 position3 = centre + along * position.y * 2.0 + across * position.x * 2.0;
    float range = length(local);
    float visible = step(seed.w, drift + streak);
    vAlpha = visible * mix(0.75, 0.5, streak) * smoothstep(0.4, 1.6, range) * (1.0 - smoothstep(7.0, 11.0, range));
    gl_Position = projectionMatrix * vec4(position3, 1.0);
  }
`;
const flakeFragment = /* glsl */ `
  varying vec2 vUv;
  varying float vAlpha;
  void main() {
    float alpha = vAlpha * (1.0 - smoothstep(0.2, 1.0, length(vUv)));
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(vec3(1.0), alpha);
  }
`;

const puffVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = position.xy * 2.0;
    gl_Position = vec4(position.xy * 2.0, 0.0, 1.0);
  }
`;
const puffFragment = /* glsl */ `
  uniform float puff;
  uniform float time;
  uniform float aspect;
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  void main() {
    vec2 p = vec2(vUv.x * aspect, vUv.y);
    // Billows spread outwards from the camp as the puff clears.
    vec2 q = p * (1.2 + puff * 1.4) + vec2(time * 0.35, -time * 0.2);
    float cloud = noise(q * 1.1) * 0.45 + noise(q * 2.3 + 5.0) * 0.27 + noise(q * 4.9) * 0.16 + noise(q * 10.3) * 0.12;
    float opening = smoothstep(0.0, 1.5, length(p) + puff * 1.1);
    float alpha = clamp(puff * 1.5 * opening * smoothstep(0.0, 0.95, cloud + puff * 0.3), 0.0, 0.88);
    gl_FragColor = vec4(vec3(0.95, 0.97, 1.0), alpha);
    #include <colorspace_fragment>
  }
`;

function createFlakes(count: number) {
  const plane = new PlaneGeometry(1, 1);
  const geometry = new InstancedBufferGeometry();
  geometry.setIndex(plane.getIndex());
  geometry.setAttribute("position", plane.getAttribute("position"));
  geometry.setAttribute("uv", plane.getAttribute("uv"));
  const seeds = new Float32Array(count * 4).map(() => Math.random());
  geometry.setAttribute("seed", new InstancedBufferAttribute(seeds, 4));
  geometry.instanceCount = count;
  const material = new ShaderMaterial({
    vertexShader: flakeVertex,
    fragmentShader: flakeFragment,
    // Flakes are turned to face the camera in the shader, which can flip their winding.
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
    uniforms: {
      offset: { value: new Vector3() },
      travel: { value: new Vector3(0, 0, -1) },
      streak: { value: 0 },
      drift: { value: 0 },
    },
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
}

function createPuff() {
  const material = new ShaderMaterial({
    vertexShader: puffVertex,
    fragmentShader: puffFragment,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: { puff: { value: 0 }, time: { value: 0 }, aspect: { value: 1 } },
  });
  const mesh = new Mesh(new PlaneGeometry(1, 1), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  return mesh;
}

/** Drifting snow that streaks past during flights, and a puff that clears on arrival. */
export function Snow({ count, reducedMotion }: { count: number; reducedMotion: boolean }) {
  const flakes = useMemo(() => createFlakes(count), [count]);
  const puff = useMemo(() => createPuff(), []);
  useEffect(
    () => () => {
      flakes.geometry.dispose();
      flakes.material.dispose();
    },
    [flakes],
  );
  useEffect(
    () => () => {
      puff.geometry.dispose();
      puff.material.dispose();
    },
    [puff],
  );

  useFrame(({ scene, size }, delta) => {
    const now = performance.now() / 1000;
    const since = motion.arrivedAt === null ? null : now - motion.arrivedAt;
    const levels = snowLevels(motion.speed, since, reducedMotion, live);
    const step = Math.min(delta, 0.1);
    // Look the meshes up in the scene: they are changed every frame, outside React.
    const flakeUniforms = (scene.getObjectById(flakes.id) as typeof flakes | undefined)?.material.uniforms;
    if (flakeUniforms) {
      if (!reducedMotion) {
        const offset = flakeUniforms.offset.value as Vector3;
        const blow = (BREEZE + GALE * live.wind) * step;
        offset.x -= live.windFrom.x * blow;
        offset.y -= FALL_SPEED * (1 + live.wind) * step;
        offset.z -= live.windFrom.z * blow;
        // Snow repeats every BOX units, so keep the numbers small and precise.
        offset.set(offset.x % BOX, offset.y % BOX, offset.z % BOX);
      }
      // Streaks follow the camera in flight, and the wind at rest.
      const travel = flakeUniforms.travel.value as Vector3;
      if (motion.speed > 0.05) travel.set(...motion.direction);
      else travel.copy(live.windFrom).setY(0.12).normalize();
      flakeUniforms.streak.value = levels.streak;
      flakeUniforms.drift.value = levels.drift;
    }
    const puffMesh = scene.getObjectById(puff.id) as typeof puff | undefined;
    if (puffMesh) {
      puffMesh.visible = levels.puff > 0.001;
      puffMesh.material.uniforms.puff.value = levels.puff;
      puffMesh.material.uniforms.time.value = now % 1000;
      puffMesh.material.uniforms.aspect.value = size.width / size.height;
    }
  });

  return (
    <>
      <primitive object={flakes} />
      <primitive object={puff} />
    </>
  );
}
