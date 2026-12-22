import type { Vec3 } from "@/lib/types";

/**
 * Camera movement, written by CameraRig and read each frame by the sound and snow.
 * Kept outside React because it changes every frame.
 */
export const motion: {
  /** 0 when still, 1 at a flight's fastest point. */
  speed: number;
  /** Direction of travel in the scene. */
  direction: Vec3;
  /** Time of the last arrival, from performance.now() in seconds. Null during a flight. */
  arrivedAt: number | null;
} = { speed: 0, direction: [0, 0, -1], arrivedAt: null };
