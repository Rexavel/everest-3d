"use client";

import dynamic from "next/dynamic";
import { Component, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "zustand";
import { CameraRig } from "@/camera/CameraRig";
import { motion } from "@/camera/motion";
import { type CameraStore, createCameraStore } from "@/camera/store";
import { Snow } from "@/effects/Snow";
import { WhooshDriver } from "@/effects/WhooshDriver";
import { createWhoosh } from "@/effects/whoosh";
import { loadMountain } from "@/lib/loadMountain";
import type { Checkpoint, Mountain } from "@/lib/types";
import type { PlannerInputs } from "@/planner/estimate";
import { DEMO_STORM, average, sceneAt } from "@/weather/conditions";
import { sunDirection } from "@/weather/sun";
import { conditionsAt, snowInPreviousDay } from "@/weather/timeline";
import { useForecast, useNow } from "@/weather/useForecast";
import { summitWindows } from "@/weather/window";
import { CheckpointPanel } from "./CheckpointPanel";
import { Controls } from "./Controls";
import { Fallback } from "./Fallback";
import { FpsMeter } from "./FpsMeter";
import { Opening } from "./Opening";
import { PlannerPanel } from "./PlannerPanel";
import { TimeSlider } from "./TimeSlider";
import { WeatherSummary } from "./WeatherSummary";
import { canShow3D, useReducedMotion, useSmallDevice } from "./environment";

const Scene = dynamic(() => import("@/scene/Scene"), { ssr: false });

const SNOW = { full: 6000, light: 2000 };

class SceneBoundary extends Component<{ onError(): void; children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** Mounts with the finished scene, once every file has arrived. */
function Ready({ onReady }: { onReady(): void }) {
  useEffect(onReady, [onReady]);
  return null;
}

interface StageProps {
  mountain: Mountain;
  store: CameraStore;
  wantsSound: boolean;
  onWantsSound(wanted: boolean): void;
  onFail(): void;
}

function Stage({ mountain, store, wantsSound, onWantsSound, onFail }: StageProps) {
  const { mode, index, goTo, begin, next, prev, seeAll, returnToRoute } = useStore(store);
  const reducedMotion = useReducedMotion();
  const small = useSmallDevice();
  const [ready, setReady] = useState(false);
  const [veiled, setVeiled] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [soundBlocked, setSoundBlocked] = useState(false);
  const [whoosh] = useState(() => createWhoosh());
  const nextButton = useRef<HTMLButtonElement>(null);
  const started = mode !== "opening";
  const checkpoints = mountain.route.checkpoints;

  // The scene can disappear mid-flight, for example if the graphics card fails.
  useEffect(
    () => () => {
      whoosh.dispose();
      motion.speed = 0;
    },
    [whoosh],
  );

  const weather = useForecast();
  const forecast = weather.status === "ready" ? weather.forecast : null;
  const now = useNow();
  const [step, setStep] = useState<number | null>(null);
  const [storm, setStorm] = useState(false);
  const [inputs, setInputs] = useState<PlannerInputs>({ pace: "average", packKg: 8, oxygen: true });
  const timeMs = forecast && step !== null ? Date.parse(forecast.times[step]) : now;
  const wide = mode === "opening" || index < 0 || mode === "overview";

  const conditions = useMemo(
    () => (forecast && index >= 0 ? conditionsAt(forecast, checkpoints[index].id, timeMs) : null),
    [forecast, checkpoints, index, timeMs],
  );
  const windows = useMemo(
    () => (forecast ? summitWindows(forecast, checkpoints[checkpoints.length - 1].id) : []),
    [forecast, checkpoints],
  );
  // What the scene shows. The demo storm changes only this, never the numbers.
  const shown = useMemo(() => {
    if (!forecast && !storm) return { weather: null, sun: null };
    const { lat, lon } = checkpoints[checkpoints.length - 1];
    const sun = sunDirection(timeMs, lat, lon);
    const chosen = storm
      ? DEMO_STORM
      : wide ? average(checkpoints.map((c) => conditionsAt(forecast!, c.id, timeMs))) : conditions!;
    return { weather: sceneAt(chosen, sun), sun };
  }, [forecast, storm, wide, conditions, checkpoints, timeMs]);
  // The next section is climbed towards the next camp, so use the weather there.
  const ahead = useMemo(() => {
    const next = checkpoints[Math.max(0, index) + 1];
    if (!forecast || !next) return undefined;
    const at = forecast.times.findLastIndex((t) => Date.parse(t) <= timeMs);
    return { windMs: conditionsAt(forecast, next.id, timeMs).windMs, snowfallCm: snowInPreviousDay(forecast, next.id, Math.max(0, at)) };
  }, [forecast, checkpoints, index, timeMs]);

  const markReady = useCallback(() => setReady(true), []);

  const setSound = useCallback(
    async (on: boolean) => {
      setSoundOn(on);
      whoosh.setMuted(!on);
      setSoundBlocked(on && !(await whoosh.enable()));
    },
    [whoosh],
  );

  // The opening button disappears when pressed, so hand keyboard focus to the next step.
  useEffect(() => {
    if (started) nextButton.current?.focus({ preventScroll: true });
  }, [started]);

  useEffect(() => {
    if (!started) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      // Arrow keys also move sliders and choices, which matter more while one is in use.
      if (e.target instanceof HTMLInputElement && e.key !== "Escape") return;
      if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") prev();
      else if (e.key === "Escape") seeAll();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [started, next, prev, seeAll]);

  return (
    <main className="stage" data-mode={mode} data-checkpoint={checkpoints[index]?.id}>
      <div className="view">
        <SceneBoundary onError={onFail}>
          <Scene mountain={mountain} detailed={!small} reducedMotion={reducedMotion} weather={shown.weather} sun={shown.sun} activeIndex={index} onSelect={goTo} onContextLost={onFail}>
            <CameraRig mountain={mountain} store={store} reducedMotion={reducedMotion} onVeil={setVeiled} />
            <Snow count={small ? SNOW.light : SNOW.full} reducedMotion={reducedMotion} />
            <WhooshDriver whoosh={whoosh} store={store} />
            <Ready onReady={markReady} />
          </Scene>
        </SceneBoundary>
        <div className="veil" data-covered={veiled} />
        <FpsMeter />
        {started && index >= 0 && (
          <CheckpointPanel mountain={mountain} index={index}>
            {conditions && <WeatherSummary conditions={conditions} timeMs={timeMs} isNow={step === null} />}
          </CheckpointPanel>
        )}
        {storm && (
          <p className="storm-note" role="status">
            Demo storm, not a forecast
          </p>
        )}
        {soundBlocked && soundOn && (
          <p className="sound-note" role="status">
            This browser is blocking sound
          </p>
        )}
      </div>
      {started ? (
        <Controls
          mountain={mountain}
          mode={mode}
          index={index}
          soundOn={soundOn}
          nextRef={nextButton}
          onSelect={goTo}
          onPrev={prev}
          onNext={next}
          onSeeAll={seeAll}
          onReturn={returnToRoute}
          onToggleSound={() => void setSound(!soundOn)}
          storm={storm}
          onToggleStorm={() => setStorm(!storm)}
          small={small}
          timeline={
            forecast ? (
              <TimeSlider forecast={forecast} windows={windows} step={step} now={now} onStep={setStep} />
            ) : (
              <p className="timeline no-weather" role="status">
                {weather.status === "loading"
                  ? "Loading the forecast"
                  : "Weather is unavailable right now. The route and time estimates still work."}
              </p>
            )
          }
          planner={<PlannerPanel mountain={mountain} index={index} inputs={inputs} weather={ahead} onChange={setInputs} />}
        />
      ) : (
        <Opening
          ready={ready}
          imageYear={mountain.meta.imageYear}
          wantsSound={wantsSound}
          onWantsSound={onWantsSound}
          onBegin={() => {
            if (wantsSound) void setSound(true);
            begin();
          }}
        />
      )}
    </main>
  );
}

interface ExperienceProps {
  dataUrl: string;
  /** Sent with the page, so the route can be listed even if nothing else loads. */
  checkpoints: Checkpoint[];
  imageYear: number;
}

export function Experience({ dataUrl, checkpoints, imageYear }: ExperienceProps) {
  const [loaded, setLoaded] = useState<{ mountain: Mountain; store: CameraStore } | null>(null);
  const [problem, setProblem] = useState<"failed" | "unsupported" | null>(null);
  // Kept here because the opening screen is replaced when loading finishes.
  const [wantsSound, setWantsSound] = useState(true);
  const fail = useCallback(() => setProblem("failed"), []);

  useEffect(() => {
    let current = true;
    const load = canShow3D() ? loadMountain(dataUrl) : Promise.resolve(null);
    load.then(
      (mountain) => {
        if (!current) return;
        if (!mountain) setProblem("unsupported");
        else setLoaded({ mountain, store: createCameraStore(mountain.route.checkpoints.length) });
      },
      () => current && fail(),
    );
    return () => {
      current = false;
    };
  }, [dataUrl, fail]);

  if (problem) return <Fallback reason={problem} checkpoints={checkpoints} imageYear={imageYear} />;
  if (loaded) return <Stage {...loaded} wantsSound={wantsSound} onWantsSound={setWantsSound} onFail={fail} />;
  return (
    <main className="stage" data-mode="opening">
      <div className="view" />
      <Opening
        ready={false}
        imageYear={imageYear}
        wantsSound={wantsSound}
        onWantsSound={setWantsSound}
        onBegin={() => {}}
      />
    </main>
  );
}
