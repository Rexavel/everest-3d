"use client";

import { useState } from "react";
import { Credits } from "./Credits";

interface OpeningProps {
  ready: boolean;
  imageYear: number;
  onBegin(soundOn: boolean): void;
}

export function Opening({ ready, imageYear, onBegin }: OpeningProps) {
  const [soundOn, setSoundOn] = useState(true);
  return (
    <section className="opening" aria-labelledby="title">
      <h1 id="title">Climb Everest, one camp at a time</h1>
      <p>Follow the South Col route from Base Camp to the summit in 3D.</p>
      <fieldset className="sound-choice">
        <legend className="visually-hidden">Sound</legend>
        <label>
          <input type="radio" name="sound" checked={soundOn} onChange={() => setSoundOn(true)} />
          <span>Sound on</span>
        </label>
        <label>
          <input type="radio" name="sound" checked={!soundOn} onChange={() => setSoundOn(false)} />
          <span>Sound off</span>
        </label>
      </fieldset>
      <button type="button" className="primary" disabled={!ready} onClick={() => onBegin(soundOn)}>
        Begin the ascent
      </button>
      <p className="loading" role="status">
        {ready ? "" : "Loading the mountain"}
      </p>
      <Credits imageYear={imageYear} />
    </section>
  );
}
