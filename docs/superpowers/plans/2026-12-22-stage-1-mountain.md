# Stage 1: Mountain Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A deployed website showing a 3D Everest, the Base Camp to summit route, and smooth camera flights with a whoosh and blowing snow.

**Architecture:** Python scripts turn elevation, satellite and route data into a few static files. A Next.js site loads them and renders with React Three Fiber. Camera and effect logic lives in plain TypeScript functions that can be tested without a browser; React components only connect them to the scene.

**Tech Stack:** Python 3.12 (uv, rasterio, numpy, Pillow, pytest); Next.js 16, React 19, three, @react-three/fiber 9, @react-three/drei 10, zustand 5; vitest, Playwright; npm.

**Spec:** `docs/design.md`, mainly sections 2, 3, 8 and 10.

## Global Constraints

- Site is free and non-commercial: no ads, payments or accounts.
- Never use the words "safe to climb" or imply the site gives permission to go.
- Show "Educational only. Not for expedition planning." on the main screen.
- First view: under 8 MB on desktop, under 5 MB on phones.
- Frame rate: 60 fps on desktop, 30 fps on phones.
- Sound starts only after the visitor chooses it; mute is always visible.
- Reduced motion replaces flights with fades and turns off streaks and puffs.
- Metric units first.
- No code may assume there are exactly 8 checkpoints or that the mountain is Everest. Names and positions come from data.
- Scene units: 1 unit = 100 m. X is east, Y is up, Z is south.
- Credits on screen: "© OpenStreetMap contributors" (linked to https://www.openstreetmap.org/copyright), "produced using Copernicus WorldDEM-30 © DLR e.V.", and "Contains modified Copernicus Sentinel data [year of the image]". Copy the rest of the elevation notice from its licence PDF, listed in the spec.
- Downloaded source files stay in `terrain/cache/`, which is ignored by git.

**Left for later stages:** weather, live sun position, Supabase, time estimates, the Lukla trek, dust effects and Blender camps. Stage 1 uses fixed late-morning light and simple tents built from basic shapes.

**One simplification:** motion blur is created by stretching the snow into streaks, not by a full-screen blur, which is costly on phones.

## Review Focus

1. **Pressing Next repeatedly during a flight:** each press moves one checkpoint further, starting from the camera's current position, with no jump. (Tasks 3 and 4)
2. **Switching tabs mid-flight:** on return the flight continues from where it was instead of jumping to the end. (Task 4)
3. **Rotating a phone or resizing in "See all":** the whole route still fits. (Task 3)
4. **Terrain or route file fails to load, or 3D is unavailable:** the visitor sees the checkpoint list and a clear message, not a blank page. (Task 7)
5. **Browser blocks or lacks audio:** the site works silently, with no error. (Task 5)

## File Structure

```text
terrain/
  pyproject.toml
  everest_terrain/config.py      area, tile and checkpoint settings
  everest_terrain/geo.py         projection shared with the website
  everest_terrain/heights.py     elevation -> heights.bin + terrain.json
  everest_terrain/imagery.py     satellite image -> surface.webp
  everest_terrain/route.py       OpenStreetMap -> route.json
  everest_terrain/build.py       runs everything, writes the report
  tests/
web/
  public/data/everest/           generated files, committed to git
  src/lib/                       types, projection, height lookup, loading
  src/camera/                    poses, flight, store, CameraRig
  src/effects/                   whoosh, snow
  src/scene/                     Terrain, Route, Camps, Scene
  src/ui/                        Opening, Controls, CheckpointPanel, Credits, Fallback
  src/app/                       layout, page, global styles
  tests/e2e/
```

---

### Task 1: Terrain, image and route files

**Files:**
- Create: `.gitignore`, `README.md`, everything under `terrain/`
- Create (generated): `web/public/data/everest/{terrain.json,heights.bin,surface.webp,route.json}`, `terrain/report.md`
- Test: `terrain/tests/{test_geo,test_heights,test_route}.py`

**Interfaces:**
- Produces `terrain.json`: `{cols, rows, west, south, east, north, minM, maxM, imageYear}`
- Produces `heights.bin`: little-endian uint16, row 0 is north, column 0 is west; `metres = minM + v / 65535 * (maxM - minM)`
- Produces `route.json`: `{name, points: [[lon, lat], ...], checkpoints: [{id, order, name, elevationM, lon, lat, pointIndex}]}`
- Produces `geo.project(lon, lat, elev_m, bounds) -> (x, y, z)`

**Fixed values**
- Area: west 86.79, south 27.945, east 86.99, north 28.045.
- Grid: 641 columns x 385 rows (10 x 6 tiles of 64 cells, about 30 m each).
- Elevation: `https://copernicus-dem-30m.s3.amazonaws.com/{name}/{name}.tif`, with `Copernicus_DSM_COG_10_N27_00_E086_00_DEM` and `Copernicus_DSM_COG_10_N28_00_E086_00_DEM`.
- Image: `https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/45/R/VM/2025/11/S2B_45RVM_20251117_0_L2A/TCI.tif`. Read only the needed window. If shadows hide the route, try the 2026-10-23 image.
- Projection: centre is the middle of the area; `x = (lon - lon0) * 111320 * cos(lat0) / 100`, `y = elev / 100`, `z = -(lat - lat0) * 111320 / 100`.
- Route: OpenStreetMap ways, joined in this order: 759644765, 1248164526, 1380301536, 1576804925, 1576804926, 518618562. Fetch each from `https://api.openstreetmap.org/api/0.6/way/{id}/full` with a generic User-Agent.

| id | name | elevationM | lat | lon |
|---|---|---|---|---|
| base-camp | Everest Base Camp | 5364 | 27.9997 | 86.8488 |
| camp-1 | Camp 1 | 6060 | 27.9864 | 86.8765 |
| camp-2 | Camp 2 | 6400 | 27.9816 | 86.8991 |
| camp-3 | Camp 3 | 7100 | 27.9689 | 86.9178 |
| camp-4 | Camp 4 (South Col) | 7920 | 27.9734 | 86.9303 |
| balcony | The Balcony | 8400 | 27.9823 | 86.9290 |
| south-summit | South Summit | 8749 | 27.9850 | 86.9254 |
| summit | Summit | 8848.86 | 27.9881 | 86.9252 |

- [ ] **Step 1: Set up.** Run `git init -b main`, create a `stage-1` branch, then the uv project with Python 3.12. Ignore `terrain/cache/`, `node_modules/`, `.next/`, `.venv/`, `.env*`, `.vercel/`, `test-results/`. Commit the existing docs first.
- [ ] **Step 2: Write failing tests**

```python
def test_centre_projects_to_origin():
    assert project(86.89, 27.995, 5000, BOUNDS) == pytest.approx((0, 50, 0))

def test_north_is_negative_z_and_east_is_positive_x():
    x, _, z = project(86.90, 28.005, 0, BOUNDS)
    assert x > 0 and z < 0

def test_heights_round_trip_within_10_cm():
    grid = np.linspace(4800, 8800, 641 * 385).reshape(385, 641)
    encoded, lo, hi = encode_heights(grid)
    assert np.abs(decode_heights(encoded, lo, hi) - grid).max() < 0.1

def test_encode_rejects_missing_elevation():
    with pytest.raises(ValueError):
        encode_heights(np.array([[5000.0, np.nan]]))

def test_join_ways_drops_shared_points():
    assert join_ways([[(0, 0), (1, 1)], [(1, 1), (2, 2)]]) == [(0, 0), (1, 1), (2, 2)]

def test_join_ways_rejects_gap():
    with pytest.raises(ValueError):
        join_ways([[(0, 0), (1, 1)], [(5, 5), (6, 6)]])

def test_checkpoints_must_follow_route_order():
    with pytest.raises(ValueError):
        snap_checkpoints(LINE, [cp(at=LINE[5]), cp(at=LINE[2])])
```

- [ ] **Step 3:** Run `cd terrain && uv run pytest -q`. Expected: import failures.
- [ ] **Step 4: Implement**
  - `encode_heights(grid) -> (np.ndarray[uint16], float, float)` and `decode_heights(encoded, lo, hi)`.
  - `join_ways(ways) -> list[tuple[float, float]]`.
  - `snap_checkpoints(points, checkpoints, max_offset_m=150) -> list[dict]`: uses the nearest route point; raises if it is too far or out of order.
  - `imagery.py`: reproject to longitude/latitude over the area, resize to 2048 px wide, save as WebP at quality 82. Raise if more than 0.1% of pixels are empty.
  - `build.py`: downloads to the cache, writes all outputs, and writes `report.md` listing each checkpoint's published height, terrain height, difference, and distance from the route.
- [ ] **Step 5:** Run `uv run pytest -q`. Expected: all pass.
- [ ] **Step 6:** Run `uv run python -m everest_terrain.build`. Expected: four files, under 2.5 MB in total, and a route of about 13.9 km. Look at `surface.webp` for cloud, gaps and heavy shadow. Any height difference over 50 m gets a one-line explanation in the report. The site displays published elevations but places markers on the terrain.
- [ ] **Step 7:** Commit: `feat: build Everest terrain and route data`.

---

### Task 2: Mountain and route on screen

**Files:**
- Create: `web/` (Next.js app), `web/src/lib/{types,geo,heightfield,loadMountain}.ts`, `web/src/scene/{Terrain,Route,Camps,Scene}.tsx`, `web/src/scene/tileGeometry.ts`
- Test: `web/src/lib/{geo,heightfield}.test.ts`, `web/src/scene/tileGeometry.test.ts`

**Interfaces:**
- Consumes: Task 1 files.
- Produces:

```ts
type Vec3 = [number, number, number];
interface TerrainMeta { cols: number; rows: number; west: number; south: number; east: number; north: number; minM: number; maxM: number; imageYear: number }
interface Checkpoint { id: string; order: number; name: string; elevationM: number; lon: number; lat: number; pointIndex: number }
interface RouteData { name: string; points: [number, number][]; checkpoints: Checkpoint[] }
interface Heightfield { heightAt(x: number, z: number): number; bounds: { minX: number; maxX: number; minZ: number; maxZ: number } }
interface Mountain { meta: TerrainMeta; route: RouteData; field: Heightfield; path: Vec3[]; stops: Vec3[]; imageUrl: string }

project(lon: number, lat: number, elevM: number, meta: TerrainMeta): Vec3
createHeightfield(meta: TerrainMeta, data: Uint16Array): Heightfield
loadMountain(baseUrl: string): Promise<Mountain>   // rejects with a readable message
buildTile(field: Heightfield, meta: TerrainMeta, col: number, row: number, stride: 1 | 2 | 4): THREE.BufferGeometry
```

`path` is the route on the terrain, raised 0.05 units. `stops` are checkpoint positions on the terrain. Both use `heightAt`.

- [ ] **Step 1:** Create the app with `create-next-app` (TypeScript, App Router, `src/`, ESLint, npm, no Tailwind). Keep the TypeScript version it selects. Add three, fiber, drei, zustand, vitest and Playwright. Add `test` and `test:e2e` scripts.
- [ ] **Step 2: Write failing tests**

```ts
test("matches the Python projection", () => {
  const [x, y, z] = project(86.89, 27.995, 5000, meta);
  expect(x).toBeCloseTo(0); expect(y).toBeCloseTo(50); expect(z).toBeCloseTo(0);
});
test("height is blended between grid points", () => {
  // 2x2 grid: west side 5000 m, east side 6000 m
  expect(field.heightAt(midX, midZ)).toBeCloseTo(55);
});
test("height outside the area uses the nearest edge", () => {
  expect(field.heightAt(-99999, midZ)).toBeCloseTo(50);
});
test("neighbouring tiles share edge positions", () => {
  expect(eastEdge(buildTile(f, m, 0, 0, 1))).toEqual(westEdge(buildTile(f, m, 1, 0, 1)));
});
test("loadMountain rejects when heights.bin has the wrong length", async () => {
  await expect(loadMountain("/short")).rejects.toThrow(/terrain/i);
});
```

- [ ] **Step 3:** Run `npm test`. Expected: failures for missing modules.
- [ ] **Step 4: Implement the library functions.** Tiles have downward skirts of 1 unit so different detail levels leave no visible cracks.
- [ ] **Step 5:** Run `npm test`. Expected: all pass.
- [ ] **Step 6: Implement the scene**
  - `Terrain`: `THREE.LOD` per tile at strides 1, 2 and 4, switching at 40 and 100 units. Phones start at stride 2. The satellite image is the surface colour.
  - `Route`: a warm orange line (`#ff9f43`), readable against snow in the wide view.
  - `Camps`: a marker and name label per stop, hiding overlapping labels in the wide view. Checkpoints whose id starts with `base-camp` or `camp-` also get 5 simple tents.
  - `Scene`: sky, light distance haze, and fixed late-morning sun with shadows on desktop only. Load the canvas in the browser only.
- [ ] **Step 7:** Run `npm run dev` and check with a screenshot: the summit pyramid, Lhotse and the Western Cwm are recognisable, the image lines up with the ridges, and the route stays on the surface.
- [ ] **Step 8:** Commit: `feat: render Everest terrain, route and camps`.

---

### Task 3: Camera positions and navigation state

**Files:**
- Create: `web/src/camera/{poses,store}.ts`
- Test: `web/src/camera/{poses,store}.test.ts`

**Interfaces:**
- Consumes: `Vec3`, `Heightfield`, `Mountain`.
- Produces:

```ts
interface Pose { position: Vec3; target: Vec3 }
const MIN_CLEARANCE = 0.6;  // 60 m above terrain
overviewPose(path: Vec3[], field: Heightfield, fovDeg: number, aspect: number): Pose
checkpointPose(index: number, mountain: Mountain): Pose
clampPose(pose: Pose, field: Heightfield): Pose

type Mode = "opening" | "overview" | "flying" | "checkpoint" | "free";
interface CameraState {
  mode: Mode; index: number;          // index -1 = no checkpoint visited yet
  destination: number | "overview" | null;
  flightId: number; count: number;
  begin(): void; goTo(i: number): void; next(): void; prev(): void;
  seeAll(): void; takeControl(): void; returnToRoute(): void; arrive(): void;
}
createCameraStore(count: number): StoreApi<CameraState>
```

**Rules**
- `begin()` flies to checkpoint 0.
- `next` and `prev` count from the current destination if flying to a checkpoint, otherwise from `index`. At either end they do nothing.
- `goTo` sets `index` to its target immediately, so the panel updates at take-off. Invalid numbers are ignored.
- `seeAll` keeps `index`, so Next continues from the last checkpoint visited.
- `takeControl` cancels a flight and sets `free`. `returnToRoute` flies to `index`, or to the overview if it is -1.
- Every new flight increases `flightId`.

- [ ] **Step 1: Write failing tests**

```ts
test("three quick Next presses move three checkpoints", () => {
  s().begin(); s().arrive();
  s().next(); s().next(); s().next();
  expect(s().destination).toBe(3); expect(s().mode).toBe("flying");
});
test("Next at the summit does nothing", () => {
  s().goTo(7); s().arrive(); const id = s().flightId; s().next();
  expect(s().flightId).toBe(id); expect(s().mode).toBe("checkpoint");
});
test("Next after See all continues from the last checkpoint", () => {
  s().goTo(2); s().arrive(); s().seeAll(); s().arrive(); s().next();
  expect(s().destination).toBe(3);
});
test("taking control cancels a flight", () => {
  s().goTo(4); s().takeControl();
  expect(s().mode).toBe("free"); expect(s().destination).toBeNull();
});
test.each([0.46, 1, 1.78, 2.4])("whole route fits at aspect %s", (aspect) => {
  const pose = overviewPose(path, field, 45, aspect);
  for (const p of path) expect(insideView(p, pose, 45, aspect, 0.05)).toBe(true);
});
test("every checkpoint view is above the terrain", () => {
  stops.forEach((_, i) => {
    const [x, y, z] = checkpointPose(i, mountain).position;
    expect(y - field.heightAt(x, z)).toBeGreaterThanOrEqual(MIN_CLEARANCE);
  });
});
```

`insideView` is a test helper using a `THREE.PerspectiveCamera`; the last value is the screen margin. Load the real Task 1 files in the pose tests.

- [ ] **Step 2:** Run `npm test`. Expected: failures.
- [ ] **Step 3: Implement.** The overview looks from the south-west. Checkpoint views sit about 12 units back and 5 units up, on the downhill side of the route, so the next section is visible. If the terrain blocks the line of sight to the camp, rotate around it in 20° steps until it is clear.
- [ ] **Step 4:** Run `npm test`. Expected: all pass.
- [ ] **Step 5:** Commit: `feat: add camera positions and navigation state`.

---

### Task 4: Camera flights and manual control

**Files:**
- Create: `web/src/camera/flight.ts`, `web/src/camera/CameraRig.tsx`, `web/src/camera/motion.ts`
- Modify: `web/src/scene/Scene.tsx`
- Test: `web/src/camera/flight.test.ts`

**Interfaces:**
- Consumes: Task 3.
- Produces:

```ts
interface Flight { durationS: number; poseAt(t: number): Pose }   // t from 0 to 1
planFlight(from: Pose, to: Pose, along: Vec3[], field: Heightfield): Flight
advance(elapsedS: number, deltaS: number): number   // deltaS capped at 0.1
// motion.ts: changing values read each frame, kept outside React state
const motion: { speed: number; direction: Vec3; arrivedAt: number | null }  // speed from 0 to 1
```

`along` is the route section between two checkpoints, or empty for flights to and from the overview.

- [ ] **Step 1: Write failing tests**

```ts
test("starts and ends exactly at the requested views", () => {
  expectPoseClose(flight.poseAt(0), from); expectPoseClose(flight.poseAt(1), to);
});
test("never goes below minimum clearance", () => {
  for (const f of everyConsecutiveFlightBothWays())
    for (let t = 0; t <= 1; t += 0.01) expect(clearance(f.poseAt(t))).toBeGreaterThanOrEqual(0.599);
});
test("has no sudden jumps", () => {
  for (const f of everyConsecutiveFlightBothWays())
    expect(largestStep(f, 200)).toBeLessThan(totalLength(f) * 0.04);
});
test("pulls back in the middle", () => {
  expect(viewDistance(flight.poseAt(0.5))).toBeGreaterThan(viewDistance(flight.poseAt(0)));
});
test("lasts between 2.5 and 6 seconds", () => {
  for (const f of allFlights()) { expect(f.durationS).toBeGreaterThanOrEqual(2.5); expect(f.durationS).toBeLessThanOrEqual(6); }
});
test("a hidden tab cannot skip the flight", () => {
  expect(advance(1, 30)).toBeCloseTo(1.1);
});
```

- [ ] **Step 2:** Run `npm test`. Expected: failures.
- [ ] **Step 3: Implement `planFlight`.** Use slow-fast-slow timing. The target follows a smoothed route section; the camera follows an offset path with a pull-back in the middle. Raise the whole path smoothly where clearance is low, because correcting each frame separately causes jolts.
- [ ] **Step 4:** Run `npm test`. Expected: all pass.
- [ ] **Step 5: Implement `CameraRig`**
  - On a new `flightId`, plan from the camera's **actual current pose**. Call `arrive()` at the end.
  - Use drei's `OrbitControls`. Its start event, or a wheel movement, calls `takeControl()` immediately, even during a flight. Drag orbits, wheel or pinch zooms, right-drag or two fingers pan.
  - In free mode, run `clampPose` every frame. Zoom distance is limited to 3-250 units.
  - At a checkpoint, drift 1° per second after 2 idle seconds. Stop on any input.
  - Recalculate the overview when the window shape changes.
  - With reduced motion: fade out for 200 ms, move, fade in for 200 ms. No drift.
  - Set `data-mode` and `data-checkpoint` on the page's main element for browser tests.
- [ ] **Step 6:** Check in the browser: every flight in both directions, See all from three places, dragging mid-flight, and Next pressed three times quickly. No terrain clipping or jumps.
- [ ] **Step 7:** Commit: `feat: add cinematic camera flights and manual control`.

---

### Task 5: Whoosh sound

**Files:**
- Create: `web/src/effects/{whooshCurve,whoosh}.ts`, `web/src/effects/useWhoosh.ts`
- Test: `web/src/effects/{whooshCurve,whoosh}.test.ts`

**Interfaces:**
- Consumes: `motion` from Task 4.
- Produces:

```ts
whooshLevels(speed: number, variation: number): { gain: number; filterHz: number }
createWhoosh(makeContext?: () => AudioContext): {
  enable(): Promise<boolean>;   // false if audio is unavailable; never throws
  setMuted(muted: boolean): void; update(speed: number): void; newFlight(): void; dispose(): void
}
```

The sound is generated in the browser from filtered noise, so there are no audio files to download or license.

- [ ] **Step 1: Write failing tests**

```ts
test("silent when still, louder and brighter when fast", () => {
  expect(whooshLevels(0, 0).gain).toBe(0);
  expect(whooshLevels(1, 0).gain).toBeGreaterThan(whooshLevels(0.4, 0).gain);
  expect(whooshLevels(1, 0).filterHz).toBeGreaterThan(whooshLevels(0.4, 0).filterHz);
});
test("never exceeds a comfortable level", () => {
  for (const v of [-1, 0, 1]) expect(whooshLevels(1, v).gain).toBeLessThanOrEqual(0.35);
});
test("missing or blocked audio is not an error", async () => {
  const w = createWhoosh(() => { throw new Error("blocked"); });
  expect(await w.enable()).toBe(false);
  expect(() => { w.newFlight(); w.update(1); w.setMuted(true); w.dispose(); }).not.toThrow();
});
```

- [ ] **Step 2:** Run `npm test`. Expected: failures.
- [ ] **Step 3: Implement.** Looping noise passes through a band-pass filter (250-1,800 Hz), gain and stereo pan. Smooth all changes over about 80 ms to avoid clicks. `newFlight` picks a new variation. Silence it when the tab is hidden.
- [ ] **Step 4:** Run `npm test`. Expected: all pass.
- [ ] **Step 5:** Listen to six flights: the sound builds, fades on arrival, varies slightly and has no clicks. Mute works mid-flight.
- [ ] **Step 6:** Commit: `feat: add camera whoosh`.

---

### Task 6: Snow rush and arrival puff

**Files:**
- Create: `web/src/effects/{snowCurve.ts,Snow.tsx}`
- Modify: `web/src/scene/Scene.tsx`
- Test: `web/src/effects/snowCurve.test.ts`

**Interfaces:**
- Consumes: `motion` from Task 4.
- Produces: `snowLevels(speed: number, sinceArrivalS: number | null, reducedMotion: boolean): { drift: number; streak: number; puff: number }`, with all values from 0 to 1, and `<Snow count={number} reducedMotion={boolean} />`.

- [ ] **Step 1: Write failing tests**

```ts
test("snow streaks at speed and drifts when still", () => {
  expect(snowLevels(1, null, false).streak).toBeGreaterThan(0.9);
  expect(snowLevels(0, 10, false)).toMatchObject({ streak: 0, puff: 0 });
  expect(snowLevels(0, 10, false).drift).toBeGreaterThan(0);
});
test("arrival puff clears within 1.8 seconds", () => {
  expect(snowLevels(0, 0.2, false).puff).toBeGreaterThan(0.5);
  expect(snowLevels(0, 1.8, false).puff).toBe(0);
});
test("reduced motion removes streaks and puff", () => {
  expect(snowLevels(1, 0.2, true)).toMatchObject({ streak: 0, puff: 0 });
});
```

- [ ] **Step 2:** Run `npm test`. Expected: failures.
- [ ] **Step 3: Implement.** One instanced mesh in a box around the camera: 6,000 particles on desktop, 2,000 on phones. A shader wraps, moves and stretches them along the direction of travel. The puff is a few soft, camera-facing sprites. It must never fully hide the camp for more than 0.4 seconds.
- [ ] **Step 4:** Run `npm test`. Expected: all pass.
- [ ] **Step 5:** Check in the browser that streaks follow the direction of flight, the puff reveals the camp, and snow is visible against both sky and snowfields.
- [ ] **Step 6:** Commit: `feat: add snow rush and arrival puff`.

---

### Task 7: Interface, failure states and accessibility

**Files:**
- Create: `web/src/ui/{Opening,Controls,CheckpointPanel,Credits,Fallback}.tsx`, `web/src/ui/Experience.tsx`, `web/playwright.config.ts`, `web/tests/e2e/journey.spec.ts`
- Modify: `web/src/app/{layout,page}.tsx`, `web/src/app/globals.css`

**Interfaces:**
- Consumes: the camera store, `createWhoosh`, `loadMountain`, `Scene`.
- Produces: the complete stage 1 page.

**Exact text**
- Opening button: "Begin the ascent". Sound choice: "Sound on" / "Sound off".
- Controls: "Previous", "Next", "See all", "Return to route", "Mute" / "Unmute".
- Load failure: "The 3D mountain could not load. The route is listed below." with a "Try again" button.
- No 3D support: "Your browser can't show the 3D mountain. The route is listed below."

- [ ] **Step 1: Write failing browser tests**, one per line:
  - Begin leads to `data-checkpoint="base-camp"` and the panel shows "5,364 m".
  - Pressing Next seven times reaches `summit`, and Next is then disabled.
  - See all leads to `data-mode="overview"`; clicking "Camp 2" leads to `camp-2`.
  - Dragging the scene leads to `data-mode="free"` and shows "Return to route".
  - Blocking `heights.bin` shows the load failure text and all 8 checkpoint names.
  - Disabling WebGL shows the no-3D text and all 8 checkpoint names.
  - At 390 x 844, no controls overlap and there is no sideways scrolling.
  - The whole journey can be completed using only the keyboard.
  - No console errors during a complete journey.

  Use reduced motion in all but one test, so software rendering stays quick. One test runs a normal flight with a 60-second limit. Run Chromium with `--enable-unsafe-swiftshader`.
- [ ] **Step 2:** Run `npm run test:e2e`. Expected: failures.
- [ ] **Step 3: Implement.** Use the frontend-design skill. The style is a dark, clean expedition interface that keeps the mountain dominant. The panel sits at the side on desktop and becomes a pull-up sheet on phones. Left and right arrows mean Previous and Next; Escape means See all. Include the educational notice and credits.
- [ ] **Step 4:** Run `npm test`, `npm run lint`, `npm run build` and `npm run test:e2e`. Expected: all pass.
- [ ] **Step 5:** Commit: `feat: complete stage 1 interface`.

---

### Task 8: Performance check and release

**Files:**
- Create: `web/src/ui/FpsMeter.tsx` (shown only with `?debug=1`), `web/scripts/check-size.mjs`
- Modify: `README.md`

**Interfaces:**
- Consumes: the finished site.
- Produces: `npm run check:size` and the public website.

- [ ] **Step 1:** Write `check-size.mjs`. It opens the production build with an empty cache at desktop and phone sizes, totals the transferred bytes up to the opening screen, and fails at 8 MB or 5 MB.
- [ ] **Step 2:** Run `npm run build && npm run check:size`. Expected: both pass.
- [ ] **Step 3:** Measure frame rate during a complete journey on the Mac: 60 fps target, with no drop below 45. If it misses, reduce shadows first, then particles, then terrain detail.
- [ ] **Step 4:** Write the README: what it is, a screenshot, how to run and rebuild it, credits, and the educational notice.
- [ ] **Step 5: Ask before publishing.** Confirm the repository name and check that no secrets or personal details are committed. A public repository exposes the email in every commit, so set the project's git email to the user's GitHub no-reply address **before Task 1's first commit**.
- [ ] **Step 6:** After approval, create the public GitHub repository, push, and import it into Vercel with `web` as the root folder. The user signs in to Vercel.
- [ ] **Step 7:** Repeat the browser tests against the public address. The user checks one real phone: 30 fps target, pinch, two-finger pan, rotation, sound and mute.
- [ ] **Step 8:** Commit: `docs: add stage 1 release notes`.

## Stage 1 is done when

- The public site works on a laptop and a real phone.
- Every checkpoint can be reached by button, click and See all.
- Download and frame-rate targets are met.
- All automated checks pass.
