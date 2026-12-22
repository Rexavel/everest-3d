"use client";

import { Canvas } from "@react-three/fiber";
import { Suspense, type ReactNode } from "react";
import type { Mountain } from "@/lib/types";
import { Camps } from "./Camps";
import { Route } from "./Route";
import { Sky } from "./Sky";
import { Terrain } from "./Terrain";
import { HAZE, SUN } from "./look";

export const FIELD_OF_VIEW = 45;

interface SceneProps {
  mountain: Mountain;
  detailed: boolean;
  activeIndex: number;
  onSelect(index: number): void;
  /** The graphics card dropped the scene and it can't continue. */
  onContextLost(): void;
  children?: ReactNode;
}

export default function Scene({ mountain, detailed, activeIndex, onSelect, onContextLost, children }: SceneProps) {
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
      <fog attach="fog" args={[HAZE, 140, 760]} />
      <Sky />
      <hemisphereLight args={["#cfe2ff", "#8d8a86", 0.95]} />
      <directionalLight
        position={[SUN[0], SUN[1] + 60, SUN[2]]}
        target-position={[0, 60, 0]}
        intensity={3.1}
        color="#fff1dc"
        castShadow={detailed}
        shadow-mapSize={[4096, 4096]}
        shadow-bias={-0.0006}
        shadow-normalBias={0.35}
      >
        <orthographicCamera attach="shadow-camera" args={[-115, 115, 90, -90, 1, 420]} />
      </directionalLight>
      <Suspense fallback={null}>
        <Terrain mountain={mountain} detailed={detailed} />
        <Route path={mountain.path} />
        <Camps mountain={mountain} activeIndex={activeIndex} onSelect={onSelect} />
        {children}
      </Suspense>
    </Canvas>
  );
}
