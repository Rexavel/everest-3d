"use client";

import { Line } from "@react-three/drei";
import type { Vec3 } from "@/lib/types";
import { ROUTE_COLOUR } from "./look";

/** The route, plus a faint copy that stays visible through ridges and distant, simplified terrain. */
export function Route({ path }: { path: Vec3[] }) {
  return (
    <>
      <Line points={path} color={ROUTE_COLOUR} lineWidth={2} transparent opacity={0.55} depthTest={false} fog={false} toneMapped={false} />
      <Line points={path} color={ROUTE_COLOUR} lineWidth={3.5} fog={false} toneMapped={false} />
    </>
  );
}
