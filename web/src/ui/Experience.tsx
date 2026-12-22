"use client";

import { OrbitControls } from "@react-three/drei";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { loadMountain } from "@/lib/loadMountain";
import type { Mountain } from "@/lib/types";

const Scene = dynamic(() => import("@/scene/Scene"), { ssr: false });

export function Experience() {
  const [mountain, setMountain] = useState<Mountain | null>(null);
  useEffect(() => {
    loadMountain("/data/everest").then(setMountain, console.error);
  }, []);
  return (
    <main className="stage">
      {mountain && (
        <Scene mountain={mountain} detailed activeIndex={-1} onSelect={() => {}}>
          <OrbitControls makeDefault target={[0, 60, 0]} />
        </Scene>
      )}
    </main>
  );
}
