"use client";

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { Color, type DirectionalLight, type HemisphereLight, Vector3 } from "three";
import type { Vec3 } from "@/lib/types";
import type { SceneWeather as Target } from "@/weather/conditions";
import { live } from "@/weather/live";
import { DEFAULT_SUN, atmosphere } from "./look";

/** How quickly the scene follows a new time or place, in seconds. */
const EASE_S = 0.25;
const CENTRE = new Vector3(0, 60, 0);
const MOON = new Vector3(0.45, 0.72, 0.53).normalize();

const DEFAULT: Target = { daylight: 1, warmth: 0.25, cloud: 0.35, snow: 0.45, wind: 0.2, windFrom: [-1, 0, 0] };

const COLOURS = {
  dayHaze: new Color("#b9cbe0"), cloudyHaze: new Color("#a3afbd"), nightHaze: new Color("#131f38"),
  dayZenith: new Color("#1d4a8c"), cloudyZenith: new Color("#7f8fa3"), nightZenith: new Color("#040914"),
  noonSun: new Color("#fff4e4"), lowSun: new Color("#ff9d5c"), moon: new Color("#9db8ea"),
  noonGlow: new Color("#fff0d8"), lowGlow: new Color("#ff9a5a"),
  daySky: new Color("#8fb8f2"), nightSky: new Color("#4d6ba8"),
  cloudLight: new Color("#fff9f0"), cloudShade: new Color("#b4c3d9"), nightCloud: new Color("#2a3854"),
};

const smoothstep = (low: number, high: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - low) / (high - low)));
  return t * t * (3 - 2 * t);
};

interface SceneWeatherProps {
  /** Null while there is no forecast. */
  weather: Target | null;
  sun: Vec3 | null;
  shadows: boolean;
}

/** Lights the scene and sets the sky, haze and clouds for the chosen time and weather. */
export function SceneWeather({ weather, sun, shadows }: SceneWeatherProps) {
  const light = useRef<DirectionalLight>(null);
  const sky = useRef<HemisphereLight>(null);
  const now = useRef({ ...DEFAULT, sun: DEFAULT_SUN.clone(), started: false });
  const scratch = useRef({ target: new Vector3(), from: new Vector3() });

  useFrame((_, delta) => {
    const target = weather ?? DEFAULT;
    const state = now.current;
    const step = state.started ? 1 - Math.exp(-Math.min(delta, 0.1) / EASE_S) : 1;
    state.started = true;
    for (const key of ["daylight", "warmth", "cloud", "snow", "wind"] as const) {
      state[key] += (target[key] - state[key]) * step;
    }
    scratch.current.target.set(...(sun ?? (DEFAULT_SUN.toArray() as Vec3)));
    state.sun.lerp(scratch.current.target, step).normalize();
    live.cloud = state.cloud;
    live.snow = state.snow;
    live.wind = state.wind;
    live.windFrom.lerp(scratch.current.from.set(...target.windFrom), step);

    const { daylight, warmth, cloud, snow } = state;
    const night = 1 - daylight;
    const c = COLOURS;
    const direct = smoothstep(-0.03, 0.12, state.sun.y);

    atmosphere.sunDirection.value.copy(state.sun);
    atmosphere.sunGlow.value = smoothstep(-0.12, 0.05, state.sun.y) * (1 - 0.92 * cloud);
    atmosphere.stars.value = night * (1 - cloud) * 0.9;
    atmosphere.hazeDensity.value = 1 + cloud * 0.5 + snow * 9;
    atmosphere.warmColour.value.copy(c.noonGlow).lerp(c.lowGlow, warmth);
    atmosphere.hazeColour.value.copy(c.dayHaze).lerp(c.lowGlow, warmth * 0.22).lerp(c.cloudyHaze, cloud * 0.8).lerp(c.nightHaze, night);
    atmosphere.zenithColour.value.copy(c.dayZenith).lerp(c.cloudyZenith, cloud * 0.85).lerp(c.nightZenith, night);
    atmosphere.cloudLight.value.copy(c.cloudLight).lerp(c.lowGlow, warmth * 0.45).lerp(c.nightCloud, night);
    atmosphere.cloudShade.value.copy(c.cloudShade).lerp(c.cloudyHaze, cloud * 0.5).lerp(c.nightHaze, night);

    if (light.current) {
      // The sun by day and a full-moon glow by night, so the route can always be seen.
      const bySun = state.sun.y > -0.03;
      light.current.position.copy(bySun ? state.sun : MOON).multiplyScalar(220).add(CENTRE);
      light.current.color.copy(c.noonSun).lerp(c.lowSun, warmth);
      if (!bySun) light.current.color.copy(c.moon);
      light.current.intensity = bySun ? 3.3 * direct * (1 - 0.82 * cloud) : 0.75 * smoothstep(-0.03, -0.2, state.sun.y) * (1 - 0.6 * cloud);
    }
    if (sky.current) {
      sky.current.color.copy(c.daySky).lerp(c.cloudyHaze, cloud * 0.7).lerp(c.nightSky, night);
      sky.current.intensity = 0.55 + daylight * (0.7 + 0.75 * cloud);
    }
  });

  return (
    <>
      <hemisphereLight ref={sky} args={["#8fb8f2", "#8794a8", 1.25]} />
      <directionalLight
        ref={light}
        target-position={CENTRE}
        castShadow={shadows}
        shadow-mapSize={[4096, 4096]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.12}
        shadow-radius={3}
      >
        <orthographicCamera attach="shadow-camera" args={[-120, 120, 95, -95, 1, 460]} />
      </directionalLight>
    </>
  );
}
