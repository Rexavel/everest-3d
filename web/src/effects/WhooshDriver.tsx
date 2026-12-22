"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect } from "react";
import { useStore } from "zustand";
import { motion } from "@/camera/motion";
import type { CameraStore } from "@/camera/store";
import { live } from "@/weather/live";
import type { Whoosh } from "./whoosh";

/** Feeds camera speed to the wind sound every frame. */
export function WhooshDriver({ whoosh, store }: { whoosh: Whoosh; store: CameraStore }) {
  const flightId = useStore(store, (s) => s.flightId);
  useEffect(() => whoosh.newFlight(), [flightId, whoosh]);
  useFrame(() => whoosh.update(motion.speed, live.wind));
  return null;
}
