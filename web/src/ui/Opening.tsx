"use client";

import { Credits } from "./Credits";

interface OpeningProps {
  ready: boolean;
  imageYear: number;
  wantsSound: boolean;
  onWantsSound(wanted: boolean): void;
  onBegin(): void;
}

export function Opening({ ready, imageYear, wantsSound, onWantsSound, onBegin }: OpeningProps) {
  return (
    <section className="opening" aria-labelledby="title">
      <h1 id="title">Climb Everest, one camp at a time</h1>
      <p>Follow the South Col route from Base Camp to the summit in 3D.</p>
      <fieldset className="sound-choice">
        <legend className="visually-hidden">Sound</legend>
        <label>
          <input type="radio" name="sound" checked={wantsSound} onChange={() => onWantsSound(true)} />
          <span>Sound on</span>
        </label>
        <label>
          <input type="radio" name="sound" checked={!wantsSound} onChange={() => onWantsSound(false)} />
          <span>Sound off</span>
        </label>
      </fieldset>
      <button type="button" className="primary" disabled={!ready} onClick={onBegin}>
        Begin the ascent
      </button>
      <p className="loading" role="status">
        {ready ? "" : "Loading the mountain"}
      </p>
      <Credits imageYear={imageYear} />
    </section>
  );
}
