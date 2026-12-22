import { createStore } from "zustand/vanilla";

export type Mode = "opening" | "overview" | "flying" | "checkpoint" | "free";

export interface CameraState {
  mode: Mode;
  /** Last checkpoint chosen, or -1 before any. */
  index: number;
  destination: number | "overview" | null;
  /** Increases with every new flight. */
  flightId: number;
  count: number;
  begin(): void;
  goTo(index: number): void;
  next(): void;
  prev(): void;
  seeAll(): void;
  takeControl(): void;
  returnToRoute(): void;
  arrive(): void;
}

export function createCameraStore(count: number) {
  return createStore<CameraState>()((set, get) => ({
    mode: "opening",
    index: -1,
    destination: null,
    flightId: 0,
    count,
    begin: () => get().goTo(0),
    goTo(index) {
      if (!Number.isInteger(index) || index < 0 || index >= count) return;
      // The index changes at take-off, so repeated Next presses count from the destination.
      set({ mode: "flying", index, destination: index, flightId: get().flightId + 1 });
    },
    next: () => get().goTo(get().index + 1),
    prev: () => get().goTo(get().index - 1),
    seeAll: () => set({ mode: "flying", destination: "overview", flightId: get().flightId + 1 }),
    takeControl: () => set({ mode: "free", destination: null }),
    returnToRoute() {
      if (get().index < 0) get().seeAll();
      else get().goTo(get().index);
    },
    arrive() {
      const { mode, destination } = get();
      if (mode !== "flying") return;
      set({ mode: destination === "overview" ? "overview" : "checkpoint", destination: null });
    },
  }));
}

export type CameraStore = ReturnType<typeof createCameraStore>;
