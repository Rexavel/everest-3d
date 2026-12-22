"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { BackSide, type Mesh } from "three";
import { ATMOSPHERE, atmosphereUniforms } from "./look";

const vertexShader = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vDirection = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const fragmentShader = /* glsl */ `
  varying vec3 vDirection;
  ${ATMOSPHERE}
  void main() {
    gl_FragColor = vec4(skyColour(normalize(vDirection)), 1.0);
    #include <colorspace_fragment>
  }
`;

export function Sky() {
  const mesh = useRef<Mesh>(null);
  const uniforms = useMemo(() => atmosphereUniforms(), []);
  // Follow the camera so the horizon never gets closer.
  useFrame(({ camera }) => mesh.current?.position.copy(camera.position));
  return (
    <mesh ref={mesh} renderOrder={-1} frustumCulled={false}>
      <sphereGeometry args={[900, 48, 32]} />
      <shaderMaterial side={BackSide} depthWrite={false} uniforms={uniforms} vertexShader={vertexShader} fragmentShader={fragmentShader} />
    </mesh>
  );
}
