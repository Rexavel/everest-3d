import { expect, test } from "vitest";
import type { Vec3 } from "@/lib/types";
import { DEMO_STORM, average, sceneAt } from "./conditions";
import type { Conditions } from "./types";

const CALM: Conditions = {
  temperatureC: -10, temperatureLowC: -12, temperatureHighC: -8, windMs: 0, windLowMs: 0, windHighMs: 2,
  windFromDeg: 270, snowfallCm: 0, cloudPercent: 0,
};
const NOON: Vec3 = [0, 0.8, 0.6];

test("clear and calm shows almost no snow or cloud", () => {
  const scene = sceneAt(CALM, NOON);
  expect(scene).toMatchObject({ daylight: 1, cloud: 0, snow: 0, wind: 0 });
});

test("the demo storm is stronger in every way", () => {
  const storm = sceneAt(DEMO_STORM, NOON);
  expect(storm.cloud).toBe(1);
  expect(storm.snow).toBe(1);
  expect(storm.wind).toBeGreaterThan(0.8);
});

test("night is dark, and a low sun is warm", () => {
  expect(sceneAt(CALM, [0, -0.6, 0.8]).daylight).toBe(0);
  expect(sceneAt(CALM, [-0.97, 0.15, 0.1]).warmth).toBeGreaterThan(0.6);
  expect(sceneAt(CALM, NOON).warmth).toBe(0);
});

test("a west wind blows from the west", () => {
  const [x, , z] = sceneAt(CALM, NOON).windFrom;
  expect(x).toBeCloseTo(-1);
  expect(z).toBeCloseTo(0);
});

test("the wide view averages the camps", () => {
  expect(average([CALM, { ...CALM, windMs: 20, cloudPercent: 100 }])).toMatchObject({ windMs: 10, cloudPercent: 50 });
});
