"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { BackSide, Mesh, ShaderMaterial, SphereGeometry } from "three";
import { ATMOSPHERE, atmosphere } from "./look";

const vertexShader = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vDirection = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const fragmentShader = /* glsl */ `
  uniform float stars;
  varying vec3 vDirection;
  ${ATMOSPHERE}
  float starField(vec3 d) {
    vec3 p = d * 210.0;
    vec3 cell = floor(p);
    float random = fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
    float point = 1.0 - smoothstep(0.05, 0.42, length(fract(p) - 0.5));
    return point * step(0.9955, random) * (0.35 + 0.65 * fract(random * 917.0));
  }
  void main() {
    vec3 d = normalize(vDirection);
    vec3 colour = skyColour(d) + starField(d) * stars * smoothstep(0.02, 0.25, d.y);
    gl_FragColor = vec4(colour, 1.0);
    #include <colorspace_fragment>
  }
`;

export function Sky() {
  const mesh = useMemo(() => {
    const material = new ShaderMaterial({ side: BackSide, depthWrite: false, uniforms: { ...atmosphere }, vertexShader, fragmentShader });
    const sky = new Mesh(new SphereGeometry(900, 48, 32), material);
    sky.renderOrder = -1;
    sky.frustumCulled = false;
    return sky;
  }, []);
  useEffect(
    () => () => {
      mesh.geometry.dispose();
      mesh.material.dispose();
    },
    [mesh],
  );
  // Follow the camera so the horizon never gets closer.
  useFrame(({ camera, scene }) => scene.getObjectById(mesh.id)?.position.copy(camera.position));
  return <primitive object={mesh} />;
}
