"use client";

import { OrbitControls } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef } from "react";
import type { PerspectiveCamera } from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { useStore } from "zustand";
import type { Mountain, Vec3 } from "@/lib/types";
import { type Flight, advance, flightSpeed, planFlight } from "./flight";
import { motion } from "./motion";
import { type Pose, checkpointPose, clampPose, overviewPose } from "./poses";
import type { CameraStore } from "./store";

const FADE_MS = 200;
const DRIFT_DELAY_S = 2;
const DRIFT_RADIANS_PER_S = Math.PI / 180;
const MIN_ZOOM = 3;
const MAX_ZOOM = 250;

interface CameraRigProps {
  mountain: Mountain;
  store: CameraStore;
  reducedMotion: boolean;
  /** Covers or uncovers the scene, used instead of flying when motion is reduced. */
  onVeil(covered: boolean): void;
}

/** The route between two checkpoints, in the direction of travel. */
function routeSection({ path, route }: Mountain, from: number, to: number): Vec3[] {
  const [a, b] = [route.checkpoints[from].pointIndex, route.checkpoints[to].pointIndex];
  const section = path.slice(Math.min(a, b), Math.max(a, b) + 1);
  return a <= b ? section : section.reverse();
}

export function CameraRig({ mountain, store, reducedMotion, onVeil }: CameraRigProps) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const aspect = useThree((s) => s.size.width / s.size.height);
  const canvas = useThree((s) => s.gl.domElement);
  const flightId = useStore(store, (s) => s.flightId);
  const opening = useStore(store, (s) => s.mode === "opening");
  const controls = useRef<OrbitControlsImpl>(null);
  const flight = useRef<{ plan: Flight; elapsed: number } | null>(null);
  /** The checkpoint the camera is resting at, if any. */
  const restingAt = useRef<number | null>(null);
  const idleFor = useRef(0);
  /** True while a finger or mouse button is down on the scene. */
  const pressing = useRef(false);

  const overview = useMemo(
    () => overviewPose(mountain.path, mountain.field, camera.fov, aspect),
    [mountain, camera, aspect],
  );
  const overviewDistance = Math.hypot(...overview.position.map((v, i) => v - overview.target[i]));

  const helpers = useRef({
    apply(pose: Pose) {
      camera.position.set(...pose.position);
      controls.current?.target.set(...pose.target);
      camera.lookAt(...pose.target);
    },
    read(): Pose {
      return {
        position: camera.position.toArray() as Vec3,
        target: (controls.current?.target.toArray() as Vec3) ?? [0, 0, 0],
      };
    },
  });

  // Open on the whole route, and keep it framed when the window changes shape.
  useEffect(() => {
    const { mode, destination } = store.getState();
    if (mode === "opening" || mode === "overview") helpers.current.apply(overview);
    else if (mode === "flying" && destination === "overview" && flight.current) {
      const plan = planFlight(helpers.current.read(), overview, [], mountain.field);
      flight.current = { plan, elapsed: 0 };
    }
  }, [overview, store, mountain]);

  // Latest framing for the flight effect, which must run only when a new flight starts.
  const latestOverview = useRef(overview);
  useEffect(() => {
    latestOverview.current = overview;
  }, [overview]);

  useEffect(() => {
    const { destination } = store.getState();
    if (flightId === 0 || destination === null) return;
    const destinationPose = () =>
      destination === "overview" ? latestOverview.current : checkpointPose(destination, mountain);
    const origin = restingAt.current;
    restingAt.current = null;
    motion.arrivedAt = null;

    if (reducedMotion) {
      // The setting can change mid-flight, so stop anything still moving.
      flight.current = null;
      motion.speed = 0;
      onVeil(true);
      const timer = setTimeout(() => {
        onVeil(false);
        // The visitor may have taken control, or turned the screen, during the fade.
        if (store.getState().mode !== "flying") return;
        helpers.current.apply(destinationPose());
        restingAt.current = destination === "overview" ? null : destination;
        store.getState().arrive();
      }, FADE_MS);
      return () => {
        clearTimeout(timer);
        onVeil(false);
      };
    }

    const along =
      origin !== null && destination !== "overview" && origin !== destination
        ? routeSection(mountain, origin, destination)
        : [];
    const from = clampPose(helpers.current.read(), mountain.field);
    flight.current = { plan: planFlight(from, destinationPose(), along, mountain.field), elapsed: 0 };
  }, [flightId, store, mountain, reducedMotion, onVeil]);

  const takeControl = useCallback(() => {
    if (store.getState().mode === "opening") return;
    flight.current = null;
    restingAt.current = null;
    motion.speed = 0;
    store.getState().takeControl();
  }, [store]);

  useEffect(() => {
    canvas.addEventListener("wheel", takeControl, { passive: true });
    return () => canvas.removeEventListener("wheel", takeControl);
  }, [canvas, takeControl]);

  useFrame((_, delta) => {
    const { mode, destination, arrive } = store.getState();
    const { apply, read } = helpers.current;

    if (mode === "flying" && flight.current) {
      const { plan } = flight.current;
      flight.current.elapsed = advance(flight.current.elapsed, delta);
      const t = Math.min(1, flight.current.elapsed / plan.durationS);
      const before = camera.position.toArray() as Vec3;
      apply(plan.poseAt(t));
      const moved = camera.position.toArray().map((v, i) => v - before[i]) as Vec3;
      const length = Math.hypot(...moved);
      if (length > 1e-4) motion.direction = moved.map((v) => v / length) as Vec3;
      motion.speed = flightSpeed(t);
      if (t === 1) {
        flight.current = null;
        motion.speed = 0;
        motion.arrivedAt = performance.now() / 1000;
        restingAt.current = destination === "overview" ? null : destination;
        idleFor.current = 0;
        arrive();
      }
      return;
    }

    if (mode === "free") {
      const pose = read();
      const clamped = clampPose(pose, mountain.field);
      if (pose.position.some((v, i) => v !== clamped.position[i]) || pose.target.some((v, i) => v !== clamped.target[i])) {
        apply(clamped);
      }
      return;
    }

    if (mode === "checkpoint" && !reducedMotion && !pressing.current) {
      idleFor.current += Math.min(delta, 0.1);
      if (idleFor.current < DRIFT_DELAY_S) return;
      const { position, target } = read();
      const angle = DRIFT_RADIANS_PER_S * Math.min(delta, 0.1);
      const [x, z] = [position[0] - target[0], position[2] - target[2]];
      const turned: Vec3 = [
        target[0] + x * Math.cos(angle) - z * Math.sin(angle),
        position[1],
        target[2] + x * Math.sin(angle) + z * Math.cos(angle),
      ];
      apply(clampPose({ position: turned, target }, mountain.field));
    }
  });

  return (
    <OrbitControls
      ref={controls}
      enableDamping={false}
      minDistance={MIN_ZOOM}
      maxDistance={Math.max(MAX_ZOOM, overviewDistance * 1.1)}
      enabled={!opening}
      // A press stops a flight at once. At rest, only a real drag leaves the route, not a click.
      onStart={() => {
        pressing.current = true;
        idleFor.current = 0;
        if (store.getState().mode === "flying") takeControl();
      }}
      onChange={() => {
        const { mode } = store.getState();
        if (pressing.current && (mode === "checkpoint" || mode === "overview")) takeControl();
      }}
      onEnd={() => {
        pressing.current = false;
      }}
    />
  );
}
