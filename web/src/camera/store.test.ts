import { beforeEach, expect, test } from "vitest";
import { createCameraStore } from "./store";

let store = createCameraStore(8);
const s = () => store.getState();
beforeEach(() => {
  store = createCameraStore(8);
});

test("begin flies to the first checkpoint", () => {
  expect(s().mode).toBe("opening");
  s().begin();
  expect(s()).toMatchObject({ mode: "flying", destination: 0, index: 0 });
});

test("three quick Next presses move three checkpoints", () => {
  s().begin();
  s().arrive();
  s().next();
  s().next();
  s().next();
  expect(s().destination).toBe(3);
  expect(s().mode).toBe("flying");
});

test("Next at the summit does nothing", () => {
  s().goTo(7);
  s().arrive();
  const id = s().flightId;
  s().next();
  expect(s().flightId).toBe(id);
  expect(s().mode).toBe("checkpoint");
});

test("Previous at the first checkpoint does nothing", () => {
  s().goTo(0);
  s().arrive();
  s().prev();
  expect(s()).toMatchObject({ mode: "checkpoint", index: 0 });
});

test("Next after See all continues from the last checkpoint", () => {
  s().goTo(2);
  s().arrive();
  s().seeAll();
  expect(s().destination).toBe("overview");
  s().arrive();
  expect(s().mode).toBe("overview");
  s().next();
  expect(s().destination).toBe(3);
});

test("taking control cancels a flight", () => {
  s().goTo(4);
  s().takeControl();
  expect(s().mode).toBe("free");
  expect(s().destination).toBeNull();
});

test("returning to the route flies to the last checkpoint", () => {
  s().goTo(4);
  s().takeControl();
  s().returnToRoute();
  expect(s()).toMatchObject({ mode: "flying", destination: 4 });
});

test("returning before visiting any checkpoint shows the whole route", () => {
  s().takeControl();
  s().returnToRoute();
  expect(s().destination).toBe("overview");
});

test.each([-1, 8, 1.5, NaN])("goTo ignores %s", (bad) => {
  s().goTo(bad);
  expect(s().mode).toBe("opening");
});

test("arriving when not flying changes nothing", () => {
  s().goTo(4);
  s().takeControl();
  s().arrive();
  expect(s().mode).toBe("free");
});
