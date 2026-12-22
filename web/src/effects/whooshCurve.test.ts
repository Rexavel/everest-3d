import { expect, test } from "vitest";
import { whooshLevels } from "./whooshCurve";

test("silent when still, louder and brighter when fast", () => {
  expect(whooshLevels(0, 0).gain).toBe(0);
  expect(whooshLevels(1, 0).gain).toBeGreaterThan(whooshLevels(0.4, 0).gain);
  expect(whooshLevels(1, 0).filterHz).toBeGreaterThan(whooshLevels(0.4, 0).filterHz);
});

test("never exceeds a comfortable level", () => {
  for (const v of [-1, 0, 1]) {
    expect(whooshLevels(1, v).gain).toBeLessThanOrEqual(0.35);
    expect(whooshLevels(5, v).gain).toBeLessThanOrEqual(0.35);
  }
});

test("variation changes the sound", () => {
  expect(whooshLevels(1, 1).filterHz).not.toBe(whooshLevels(1, -1).filterHz);
});

test("steady wind is quiet, follows the forecast and never drowns the whoosh", () => {
  expect(whooshLevels(0, 0, 0).gain).toBe(0);
  expect(whooshLevels(0, 0, 1).gain).toBeGreaterThan(whooshLevels(0, 0, 0.4).gain);
  expect(whooshLevels(0, 1, 1).gain).toBeLessThanOrEqual(0.15);
  expect(whooshLevels(1, 1, 1).gain).toBeLessThanOrEqual(0.35);
});
