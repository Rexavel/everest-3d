"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { BackSide, Color, type Mesh } from "three";
import { HAZE, ZENITH } from "./look";

const vertexShader = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vDirection = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const fragmentShader = /* glsl */ `
  uniform vec3 haze;
  uniform vec3 zenith;
  varying vec3 vDirection;
  void main() {
    float up = smoothstep(0.0, 0.55, normalize(vDirection).y);
    gl_FragColor = vec4(mix(haze, zenith, up), 1.0);
    #include <colorspace_fragment>
  }
`;

export function Sky() {
  const mesh = useRef<Mesh>(null);
  const uniforms = useMemo(
    () => ({ haze: { value: new Color(HAZE) }, zenith: { value: new Color(ZENITH) } }),
    [],
  );
  // Follow the camera so the horizon never gets closer.
  useFrame(({ camera }) => mesh.current?.position.copy(camera.position));
  return (
    <mesh ref={mesh} renderOrder={-1} frustumCulled={false}>
      <sphereGeometry args={[900, 32, 24]} />
      <shaderMaterial
        side={BackSide}
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
      />
    </mesh>
  );
}
