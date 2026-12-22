import { whooshLevels } from "./whooshCurve";

/** Time constant for changes, so nothing clicks. */
const SMOOTHING_S = 0.08;
const RESUME_TIMEOUT_MS = 800;

interface Sound {
  context: AudioContext;
  noise: AudioBufferSourceNode;
  filter: BiquadFilterNode;
  gain: GainNode;
  pan: StereoPannerNode;
}

/** Soft, low-heavy noise that loops without a seam. */
function createNoise(context: AudioContext): AudioBuffer {
  const length = context.sampleRate * 4;
  const overlap = context.sampleRate / 2;
  const raw = new Float32Array(length + overlap);
  let low = 0;
  for (let i = 0; i < raw.length; i++) {
    const white = Math.random() * 2 - 1;
    low = (low + 0.06 * white) / 1.06;
    raw[i] = low * 5 + white * 0.25;
  }
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const out = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    const fade = Math.min(1, i / overlap);
    // Blend the end of the recording into its start.
    out[i] = raw[i] * Math.sqrt(fade) + (i < overlap ? raw[length + i] * Math.sqrt(1 - fade) : 0);
  }
  return buffer;
}

function build(context: AudioContext): Sound {
  const noise = context.createBufferSource();
  noise.buffer = createNoise(context);
  noise.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 0.8;
  const gain = context.createGain();
  gain.gain.value = 0;
  const pan = context.createStereoPanner();
  noise.connect(filter).connect(gain).connect(pan).connect(context.destination);
  noise.start();
  return { context, noise, filter, gain, pan };
}

/** Wind that follows the camera. Every method is safe to call when audio is unavailable. */
export function createWhoosh(makeContext: () => AudioContext = () => new AudioContext()) {
  let sound: Sound | null = null;
  let muted = false;
  let variation = 0;

  const onVisibility = () => {
    if (document.hidden) void sound?.context.suspend();
    else void sound?.context.resume();
  };

  return {
    /** Starts audio. Call from a click. Resolves to false if the browser has or allows no audio. */
    async enable(): Promise<boolean> {
      try {
        if (!sound) {
          sound = build(makeContext());
          document.addEventListener("visibilitychange", onVisibility);
        }
        const { context } = sound;
        // A blocked browser may never settle resume(), so don't wait forever.
        await Promise.race([
          context.resume(),
          new Promise((resolve) => setTimeout(resolve, RESUME_TIMEOUT_MS)),
        ]);
        return context.state === "running";
      } catch {
        return false;
      }
    },
    setMuted(value: boolean) {
      muted = value;
      if (sound && muted) sound.gain.gain.setTargetAtTime(0, sound.context.currentTime, SMOOTHING_S / 3);
    },
    newFlight() {
      variation = Math.random() * 2 - 1;
      sound?.pan.pan.setTargetAtTime(variation * 0.35, sound.context.currentTime, SMOOTHING_S);
    },
    /** Called every frame with the camera speed and forecast wind, both 0 to 1. */
    update(speed: number, wind: number) {
      if (!sound) return;
      const { gain, filterHz } = whooshLevels(speed, variation, wind);
      const now = sound.context.currentTime;
      sound.gain.gain.setTargetAtTime(muted ? 0 : gain, now, SMOOTHING_S);
      sound.filter.frequency.setTargetAtTime(filterHz, now, SMOOTHING_S);
    },
    dispose() {
      if (!sound) return;
      document.removeEventListener("visibilitychange", onVisibility);
      sound.noise.stop();
      void sound.context.close();
      sound = null;
    },
  };
}

export type Whoosh = ReturnType<typeof createWhoosh>;
