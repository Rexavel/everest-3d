import { type ReactNode, type RefObject, useRef, useState } from "react";
import type { Mode } from "@/camera/store";
import type { Mountain } from "@/lib/types";
import { Credits } from "./Credits";
import { ElevationProfile } from "./ElevationProfile";
import { RouteList } from "./RouteList";

interface ControlsProps {
  mountain: Mountain;
  mode: Mode;
  index: number;
  soundOn: boolean;
  nextRef: RefObject<HTMLButtonElement | null>;
  onSelect(index: number): void;
  onPrev(): void;
  onNext(): void;
  onSeeAll(): void;
  onReturn(): void;
  onToggleSound(): void;
  storm: boolean;
  onToggleStorm(): void;
  timeline: ReactNode;
  planner: ReactNode;
  small: boolean;
}

const SWIPE_PX = 24;

export function Controls(props: ControlsProps) {
  const { mountain, mode, index, soundOn, nextRef } = props;
  const { checkpoints } = mountain.route;
  const [sheetOpen, setSheetOpen] = useState(false);
  const [plannerOpen, setPlannerOpen] = useState(false);
  const dragFrom = useRef<number | null>(null);
  const swiped = useRef(false);

  return (
    <>
      <div className="view-controls">
        {mode === "free" && (
          <button type="button" className="return" onClick={props.onReturn}>
            Return to route
          </button>
        )}
        <button type="button" onClick={props.onSeeAll} aria-pressed={mode === "overview"}>
          See all
        </button>
        <button type="button" onClick={props.onToggleSound}>
          {soundOn ? "Mute" : "Unmute"}
        </button>
      </div>
      {!props.small && plannerOpen && props.planner}
      <div className="dock" data-open={sheetOpen}>
        <button
          type="button"
          className="sheet-handle"
          aria-expanded={sheetOpen}
          onClick={(e) => {
            // A swipe has already moved the sheet. Keyboard clicks have no detail and always count.
            if (swiped.current && e.detail > 0) return;
            setSheetOpen(!sheetOpen);
          }}
          onPointerDown={(e) => {
            dragFrom.current = e.clientY;
            swiped.current = false;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (dragFrom.current === null) return;
            const moved = e.clientY - dragFrom.current;
            if (Math.abs(moved) <= SWIPE_PX) return;
            swiped.current = true;
            setSheetOpen(moved < 0);
          }}
          onPointerUp={() => {
            dragFrom.current = null;
          }}
        >
          {sheetOpen ? "Hide route" : "Show route"}
        </button>
        <div className="steps">
          <button type="button" onClick={props.onPrev} disabled={index <= 0}>
            Previous
          </button>
          <button
            type="button"
            className="primary"
            ref={nextRef}
            onClick={props.onNext}
            disabled={index >= checkpoints.length - 1}
          >
            Next
          </button>
        </div>
        {props.timeline}
        <div className="extras">
          {!props.small && (
            <button type="button" aria-expanded={plannerOpen} onClick={() => setPlannerOpen(!plannerOpen)}>
              Climbing times
            </button>
          )}
          <button type="button" className="storm-button" onClick={props.onToggleStorm}>
            {props.storm ? "End demo storm" : "Demo storm"}
          </button>
        </div>
        <ElevationProfile mountain={mountain} index={index} onSelect={props.onSelect} />
        <div className="sheet-list">
          <RouteList
            checkpoints={checkpoints}
            index={index}
            onSelect={(i) => {
              setSheetOpen(false);
              props.onSelect(i);
            }}
          />
          {props.small && props.planner}
        </div>
        <Credits imageYear={mountain.meta.imageYear} />
      </div>
    </>
  );
}
