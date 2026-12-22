import { Vector3 } from "three";

/**
 * The weather as currently drawn, eased towards the chosen forecast by SceneWeather and read each
 * frame by the snow, clouds and wind sound. Kept outside React because it changes every frame.
 */
export const live = {
  cloud: 0.35,
  snow: 0.45,
  wind: 0.2,
  windFrom: new Vector3(-1, 0, 0),
};
