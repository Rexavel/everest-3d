"use client";

import { Canvas } from "@react-three/fiber";
import { Vector3 } from "three";
import { Suspense, type ReactNode } from "react";
import type { Mountain } from "@/lib/types";
import { CampModels } from "./CampModels";
import { Camps } from "./Camps";
import { Clouds } from "./Clouds";
import { Route } from "./Route";
import { Sky } from "./Sky";
import { Terrain } from "./Terrain";
import { GROUND_LIGHT, SKY_LIGHT, SUN_COLOUR, SUN_DIRECTION } from "./look";

export const FIELD_OF_VIEW = 45;
const CENTRE = new Vector3(0, 60, 0);

interface SceneProps {
  mountain: Mountain;
  detailed: boolean;
  reducedMotion: boolean;
  activeIndex: number;
  onSelect(index: number): void;
  /** The graphics card dropped the scene and it can't continue. */
  onContextLost(): void;
  children?: ReactNode;
}

export default function Scene({ mountain, detailed, reducedMotion, activeIndex, onSelect, onContextLost, children }: SceneProps) {
  return (
    <Canvas
      shadows={detailed ? "percentage" : false}
      dpr={detailed ? [1, 1.75] : [1, 1.5]}
      camera={{ fov: FIELD_OF_VIEW, near: 0.1, far: 1200, position: [-70, 130, 110] }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener("webglcontextlost", () => {
          // Leaving the page also drops the context, which is not a failure.
          if (gl.domElement.isConnected) onContextLost();
        });
      }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
    >
      <Sky />
      <hemisphereLight args={[SKY_LIGHT, GROUND_LIGHT, 1.25]} />
      <directionalLight
        position={SUN_DIRECTION.clone().multiplyScalar(220).add(CENTRE)}
        target-position={CENTRE}
        intensity={3.3}
        color={SUN_COLOUR}
        castShadow={detailed}
        shadow-mapSize={[4096, 4096]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.12}
        shadow-radius={3}
      >
        <orthographicCamera attach="shadow-camera" args={[-115, 115, 75, -75, 1, 460]} />
      </directionalLight>
      <Suspense fallback={null}>
        <Terrain mountain={mountain} detailed={detailed} />
        <CampModels mountain={mountain} detailed={detailed} />
        <Clouds mountain={mountain} detailed={detailed} reducedMotion={reducedMotion} />
        <Route path={mountain.path} />
        <Camps mountain={mountain} activeIndex={activeIndex} onSelect={onSelect} />
        {children}
      </Suspense>
    </Canvas>
  );
}
