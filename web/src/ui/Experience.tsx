"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useStore } from "zustand";
import { CameraRig } from "@/camera/CameraRig";
import { type CameraStore, createCameraStore } from "@/camera/store";
import { Snow } from "@/effects/Snow";
import { loadMountain } from "@/lib/loadMountain";
import type { Mountain } from "@/lib/types";

const Scene = dynamic(() => import("@/scene/Scene"), { ssr: false });

function Stage({ mountain, store }: { mountain: Mountain; store: CameraStore }) {
  const { mode, index, goTo, begin, next, prev, seeAll, returnToRoute } = useStore(store);
  const [veiled, setVeiled] = useState(false);
  return (
    <main className="stage" data-mode={mode} data-checkpoint={mountain.route.checkpoints[index]?.id}>
      <Scene mountain={mountain} detailed activeIndex={index} onSelect={goTo}>
        <CameraRig mountain={mountain} store={store} reducedMotion={false} onVeil={setVeiled} />
        <Snow count={6000} reducedMotion={false} />
      </Scene>
      <div className="veil" data-covered={veiled} />
      <nav style={{ position: "absolute", bottom: 20, left: 80 }}>
        <button onClick={begin}>Begin the ascent</button>
        <button onClick={prev}>Previous</button>
        <button onClick={next}>Next</button>
        <button onClick={seeAll}>See all</button>
        <button onClick={returnToRoute}>Return to route</button>
      </nav>
    </main>
  );
}

export function Experience() {
  const [loaded, setLoaded] = useState<{ mountain: Mountain; store: CameraStore } | null>(null);
  useEffect(() => {
    loadMountain("/data/everest").then(
      (mountain) => setLoaded({ mountain, store: createCameraStore(mountain.route.checkpoints.length) }),
      console.error,
    );
  }, []);
  return loaded && <Stage {...loaded} />;
}
