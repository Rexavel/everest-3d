import { Color, Vector3 } from "three";

export const ROUTE_COLOUR = "#ff8a1f";

/** Late afternoon in light cloud. Used until a forecast arrives, or if there isn't one. */
export const DEFAULT_SUN = new Vector3(-0.9, 0.46, 0).normalize();

/**
 * One set of values shared by the sky, distant haze and clouds, so they always blend.
 * SceneWeather changes them; materials hold references, so every change shows everywhere.
 */
export const atmosphere = {
  sunDirection: { value: DEFAULT_SUN.clone() },
  hazeColour: { value: new Color("#b9cbe0") },
  warmColour: { value: new Color("#fff0d8") },
  zenithColour: { value: new Color("#1d4a8c") },
  cloudLight: { value: new Color("#fff9f0") },
  cloudShade: { value: new Color("#b4c3d9") },
  sunGlow: { value: 1 },
  stars: { value: 0 },
  hazeDensity: { value: 1 },
};

export const ATMOSPHERE = /* glsl */ `
  uniform vec3 sunDirection;
  uniform vec3 hazeColour;
  uniform vec3 warmColour;
  uniform vec3 zenithColour;
  uniform float sunGlow;
  uniform float hazeDensity;
  vec3 skyColour(vec3 direction) {
    float toSun = max(dot(direction, sunDirection), 0.0);
    vec3 horizon = mix(hazeColour, warmColour, pow(toSun, 3.0) * 0.75 * sunGlow);
    float up = max(direction.y, 0.0);
    vec3 sky = mix(horizon, zenithColour, 1.0 - exp(-up * 3.2));
    return sky + warmColour * sunGlow * (pow(toSun, 60.0) * 0.35 + smoothstep(0.9994, 0.9998, toSun) * 4.0);
  }
`;

export const NOISE = /* glsl */ `
  float hash3(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
`;
