"use client";

import { Html } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Vector3 } from "three";
import type { Heightfield, Mountain, Vec3 } from "@/lib/types";
import { nearestStop } from "./nearestStop";

const TENT_COLOURS = ["#f2b134", "#e4572e", "#f2b134", "#f2b134", "#e4572e"];
/** Offsets from the marker. Tents are drawn larger than life so they can be seen. */
const TENT_OFFSETS = [[0.5, 0.3], [0.85, -0.15], [0.2, 0.75], [-0.5, 0.5], [-0.35, -0.55]];
const LABEL_LIFT = 1.3;
const MARKER_LIFT = 0.85;
/** How close, in pixels, a press must be to a marker, and how far it may slide and still be a press. */
const REACH = 26;
const SLIDE = 6;

const hasTents = (id: string) => id.startsWith("base-camp") || id.startsWith("camp-");

function Tents({ stop, field }: { stop: Vec3; field: Heightfield }) {
  return TENT_OFFSETS.map(([dx, dz], i) => {
    const x = stop[0] + dx;
    const z = stop[2] + dz;
    return (
      <mesh key={i} position={[x, field.heightAt(x, z) + 0.07, z]} rotation={[0, i * 1.3, 0]} scale={[1, 0.8, 1.3]}>
        <coneGeometry args={[0.15, 0.24, 4]} />
        <meshStandardMaterial color={TENT_COLOURS[i]} roughness={0.7} flatShading />
      </mesh>
    );
  });
}

interface CampsProps {
  mountain: Mountain;
  activeIndex: number;
  onSelect(index: number): void;
}

/** Markers, tents and labels. Where labels would overlap, the more important one stays. */
export function Camps({ mountain, activeIndex, onSelect }: CampsProps) {
  const { stops, field, route } = mountain;
  const labels = useRef<(HTMLButtonElement | null)[]>([]);
  const point = useMemo(() => new Vector3(), []);
  const last = stops.length - 1;

  // The active checkpoint first, then the two ends of the route, then climbing order.
  const priority = useMemo(() => {
    const rank = (i: number) => (i === activeIndex ? 0 : i === last ? 1 : i === 0 ? 2 : 3 + i);
    return stops.map((_, i) => i).sort((a, b) => rank(a) - rank(b));
  }, [stops, activeIndex, last]);

  const canvas = useThree((s) => s.gl.domElement);
  const camera = useThree((s) => s.camera);

  // Markers are small and crowded near the summit, so a press picks the nearest one.
  useEffect(() => {
    let pressedAt: { x: number; y: number } | null = null;
    const markerAt = (e: PointerEvent) => {
      const { left, top, width, height } = canvas.getBoundingClientRect();
      const projected = stops.map(([sx, sy, sz]) => {
        const p = new Vector3(sx, sy + MARKER_LIFT, sz).project(camera);
        return p.z < 1 ? { x: (p.x * 0.5 + 0.5) * width, y: (0.5 - p.y * 0.5) * height } : null;
      });
      return nearestStop(projected, e.clientX - left, e.clientY - top, REACH);
    };
    const onDown = (e: PointerEvent) => {
      pressedAt = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY } : null;
    };
    const onUp = (e: PointerEvent) => {
      const start = pressedAt;
      pressedAt = null;
      if (!start || Math.hypot(e.clientX - start.x, e.clientY - start.y) > SLIDE) return;
      const index = markerAt(e);
      if (index !== null) onSelect(index);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "mouse") canvas.style.cursor = markerAt(e) === null ? "" : "pointer";
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointermove", onMove);
    return () => {
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointermove", onMove);
      canvas.style.cursor = "";
    };
  }, [canvas, camera, stops, onSelect]);

  useFrame(({ camera, size }) => {
    const placed: { x: number; y: number; w: number; h: number }[] = [];
    for (const i of priority) {
      const label = labels.current[i];
      if (!label) continue;
      point.set(stops[i][0], stops[i][1] + LABEL_LIFT, stops[i][2]).project(camera);
      const markerX = (point.x * 0.5 + 0.5) * size.width;
      const y = (0.5 - point.y * 0.5) * size.height;
      const w = label.offsetWidth + 8;
      const h = label.offsetHeight + 4;
      const onScreen = point.z < 1 && markerX > 0 && markerX < size.width && y > 0 && y < size.height;
      // Slide labels sideways rather than let the screen edge cut them off.
      const x = Math.min(size.width - w / 2, Math.max(w / 2, markerX));
      const clear = placed.every(
        (p) => Math.abs(p.x - x) > (p.w + w) / 2 || Math.abs(p.y - y) > (p.h + h) / 2,
      );
      const visible = onScreen && clear;
      if (visible) placed.push({ x, y, w, h });
      label.dataset.visible = String(visible);
      label.style.translate = `${Math.round(x - markerX)}px`;
    }
  });

  return (
    <>
      {route.checkpoints.map((checkpoint, i) => {
        const [x, y, z] = stops[i];
        return (
          <group key={checkpoint.id}>
            <mesh position={[x, y + 0.4, z]}>
              <cylinderGeometry args={[0.02, 0.02, 0.8, 6]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
            <mesh position={[x, y + MARKER_LIFT, z]}>
              <sphereGeometry args={[i === activeIndex ? 0.16 : 0.11, 16, 12]} />
              <meshBasicMaterial color={i === activeIndex ? "#ff9f43" : "#ffffff"} />
            </mesh>
            {hasTents(checkpoint.id) && <Tents stop={stops[i]} field={field} />}
            <Html position={[x, y + LABEL_LIFT, z]} center zIndexRange={[10, 0]}>
              <button
                ref={(el) => {
                  labels.current[i] = el;
                }}
                type="button"
                className="camp-label"
                data-active={i === activeIndex}
                // The checkpoint list offers the same choices to keyboard users.
                tabIndex={-1}
                onClick={() => onSelect(i)}
              >
                {checkpoint.name}
              </button>
            </Html>
          </group>
        );
      })}
    </>
  );
}
