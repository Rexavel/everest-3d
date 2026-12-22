"use client";

import { Canvas } from "@react-three/fiber";
import { Suspense, type ReactNode } from "react";
import type { Mountain, Vec3 } from "@/lib/types";
import type { SceneWeather as Weather } from "@/weather/conditions";
import { CampModels } from "./CampModels";
import { Camps } from "./Camps";
import { Clouds } from "./Clouds";
import { Route } from "./Route";
import { SceneWeather } from "./SceneWeather";
import { Sky } from "./Sky";
import { Terrain } from "./Terrain";

export const FIELD_OF_VIEW = 45;

interface SceneProps {
  mountain: Mountain;
  detailed: boolean;
  reducedMotion: boolean;
  /** Null while there is no forecast. */
  weather: Weather | null;
  sun: Vec3 | null;
  activeIndex: number;
  onSelect(index: number): void;
  /** The graphics card dropped the scene and it can't continue. */
  onContextLost(): void;
  children?: ReactNode;
}

export default function Scene({ mountain, detailed, reducedMotion, weather, sun, activeIndex, onSelect, onContextLost, children }: SceneProps) {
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
      <SceneWeather weather={weather} sun={sun} shadows={detailed} />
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
