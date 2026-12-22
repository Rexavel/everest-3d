# Stage 2: Live Weather and Planning Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The live site shows current weather and a 7-day forecast at every checkpoint, changes the 3D scene to match, and estimates climbing times.

**Architecture:** A Python job on GitHub Actions fetches Open-Meteo every 3 hours, converts it to each camp's altitude, corrects it and saves it in Supabase. The site reads it through one cached route, `/api/weather`. Time estimates, sun position and summit windows are plain TypeScript functions in the browser.

**Tech Stack:** Python 3.12 (uv, standard-library HTTP, pytest); Supabase Postgres through its Data API; Next.js 16, React Three Fiber, zustand, vitest, Playwright.

**Spec:** `docs/design.md`, sections 2, 4, 5, 6 and 10.

## Global Constraints

- Free tiers only. No ads, accounts or personal data. Planner choices stay in the browser.
- Never say a day is "safe". Summit windows are labelled "Lower wind and snow forecast".
- Every forecast shows its age, with a warning after 9 hours.
- Anything simulated is labelled "Demo storm, not a forecast" and never changes the numbers.
- Pace never shortens the acclimatisation schedule.
- High camps use wind and temperature at altitude, never the raw surface forecast.
- Secret key: GitHub encrypted secret `SUPABASE_SECRET_KEY` only. Never in code, logs, Vercel or chat.
- Use `sb_publishable_` and `sb_secret_` keys. The older `anon` and `service_role` keys are being retired in early 2027.
- Times are stored in UTC and shown in Nepal time (UTC+5:45).
- Metric units. Commits carry no Claude co-author. Ask before pushing.
- Existing download, frame-rate and accessibility limits from stage 1 still apply.

## What the checks showed

| Station | Surface wind error | Altitude wind error | Surface temperature error | Altitude temperature error |
|---|---|---|---|---|
| Base Camp (2023, four months) | 2.0 m/s | **1.2** | 4.2°C | **3.3** |
| Camp 2 (May-Dec 2022) | **1.5** | 1.9 | 4.2 | **2.2** |
| South Col (May-Dec 2022) | 7.9 | **3.1** | 3.5 | **1.9** |
| Bishop Rock (May-Dec 2022) | 5.5 | **4.4** | 4.1 | **2.5** |

These are average errors for archived short-range GFS forecasts, so errors several days ahead will be larger. All eight checkpoints use the altitude method. Camp 2's wind is then corrected, because the forecast runs too high in its sheltered valley.

One request covers all eight checkpoints for 8 days. It took 2.3 seconds and had no gaps.

## Review Focus

1. **A run saves only part of its data:** visitors never see a mix of old and new forecasts. (Tasks 1 and 3)
2. **Open-Meteo returns missing values or fewer places:** the run fails clearly and the last good forecast stays. (Task 2)
3. **The forecast is old or the database is down:** the panel says so, and the 3D scene and time estimates still work. (Tasks 5 and 7)
4. **The visitor isn't in Nepal's time zone:** the slider, day labels and sun all follow Nepal time. (Tasks 5 and 6)
5. **Extreme planner inputs:** an unusual pack weight or storm wind gives a sensible range, never a negative or endless time. (Task 4)

## File Structure

```text
supabase/migrations/20261222000000_weather.sql   tables and access rules
ml/
  pyproject.toml
  everest_weather/altitude.py     wind and temperature at a given altitude
  everest_weather/correction.py   fits and applies station corrections
  everest_weather/corrections.json
  everest_weather/fetch.py        Open-Meteo request and checks
  everest_weather/store.py        Supabase reads and writes
  everest_weather/job.py          one scheduled run
  tests/
.github/workflows/weather.yml
web/src/app/api/weather/route.ts
web/src/weather/{types,timeline,window,sun,conditions}.ts
web/src/planner/{estimate,sections}.ts
web/src/ui/{TimeSlider,WeatherPanel,PlannerPanel}.tsx
```

---

### Task 1: Database

**Files:** Create `supabase/migrations/20261222000000_weather.sql`, `supabase/tests/access.sh`

**Interfaces: Produces**

| Table | Columns | Key |
|---|---|---|
| `forecast_runs` | `id uuid`, `issued_at timestamptz`, `complete boolean` | `id` |
| `forecasts` | `run_id`, `checkpoint_id text`, `valid_time timestamptz`, `temperature_c`, `temperature_low_c`, `temperature_high_c`, `wind_ms`, `wind_low_ms`, `wind_high_ms`, `wind_direction_deg`, `snowfall_cm`, `cloud_percent` (all `real`) | `run_id, checkpoint_id, valid_time` |
| `forecast_archive` | `checkpoint_id`, `source text`, `issued_at`, `valid_time`, `temperature_c`, `wind_ms` | `checkpoint_id, source, issued_at, valid_time` |
| `analyses` | `checkpoint_id`, `valid_time`, `temperature_c`, `wind_ms` | `checkpoint_id, valid_time` |

- [ ] **Step 1: Write the migration.** For all four tables:
  - Enable row level security.
  - Revoke everything from `anon` and `authenticated`, then grant only `select` to `anon`.
  - Grant `select, insert, update, delete` to `service_role`.
  - Policies for `anon`: archive and analyses `using (true)`; runs `using (complete)`; forecasts only when their run is complete.
  - `forecasts.run_id` references `forecast_runs` with `on delete cascade`.
  - Check constraints: wind and snowfall are 0 or more, cloud is 0-100, `source in ('professional', 'persistence', 'ml')`.
  - A trigger rejects updates to `forecast_archive`, so past forecasts can't be rewritten.
- [ ] **Step 2: Write `access.sh`.** Using only the publishable key, it checks that:
  - reading each table returns 200;
  - insert, update and delete on each table are refused, and the row count is unchanged;
  - a run with `complete = false` is not visible.
- [ ] **Step 3: Apply it.** The user pastes the migration into the Supabase SQL Editor and runs it. This avoids sharing the database password.
- [ ] **Step 4:** Run `access.sh`. Expected: every check passes. Ask the user to confirm that Security Advisor shows no errors.
- [ ] **Step 5:** Commit: `feat: add weather tables with read-only public access`.

---

### Task 2: Forecast at each camp's altitude

**Files:** Create `ml/pyproject.toml`, `ml/everest_weather/{altitude,correction,fetch}.py`, `corrections.json`, `ml/tests/{test_altitude,test_correction,test_fetch}.py`, `ml/tests/data/forecast.json`

**Interfaces: Produces**

```python
def at_altitude(heights_m: list[float], values: list[float], altitude_m: float) -> float
def wind_direction_at(heights_m, speeds, directions, altitude_m) -> float   # blends as vectors
@dataclass(frozen=True)
class Correction: temperature_offset_c: float; wind_factor: float; temperature_spread_c: float; wind_spread_ms: float
def correction_for(elevation_m: float) -> Correction        # blends between stations by elevation
@dataclass(frozen=True)
class Hour: checkpoint_id: str; valid_time: datetime; temperature_c: float; ...  # same names as `forecasts`
def fetch_hours(checkpoints: list[dict], get=http_get) -> list[Hour]
class BadForecast(Exception)
```

Request: all checkpoints in one call; `temperature`, `wind_speed`, `wind_direction` and `geopotential_height` at 300, 400, 500 and 600 hPa; `snowfall`, `cloud_cover`; `past_days=3`, `forecast_days=8`; m/s; GMT. Checkpoints come from `web/public/data/everest/route.json`.

- [ ] **Step 1: Write failing tests**

```python
def test_blends_between_levels():
    assert at_altitude([7500, 9500], [-20, -40], 8500) == pytest.approx(-30)

def test_altitude_outside_levels_is_an_error():
    with pytest.raises(BadForecast):
        at_altitude([7500, 9500], [-20, -40], 3000)

def test_direction_blends_across_north():
    d = wind_direction_at([0, 100], [10, 10], [350, 10], 50)
    assert min(d, 360 - d) == pytest.approx(0, abs=0.01)

def test_missing_value_fails_the_run():
    with pytest.raises(BadForecast):
        fetch_hours(CHECKPOINTS, get=lambda _: with_null(SAMPLE))

def test_missing_place_fails_the_run():
    with pytest.raises(BadForecast):
        fetch_hours(CHECKPOINTS, get=lambda _: SAMPLE[:-1])

def test_wind_and_ranges_are_never_negative():
    assert all(h.wind_ms >= h.wind_low_ms >= 0 for h in fetch_hours(CHECKPOINTS, get=lambda _: SAMPLE))

def test_correction_improves_unseen_dates():
    for station in ("base-camp", "camp-2", "south-col"):
        assert error(corrected(TEST[station])) <= error(uncorrected(TEST[station]))
```

- [ ] **Step 2:** Run `cd ml && uv run pytest -q`. Expected: import failures.
- [ ] **Step 3: Implement.** Fit corrections with archived forecasts and station readings, using separate dates for fitting and testing:
  - Base Camp and Camp 2: fit on 2022, test on 2023.
  - South Col: fit on May-August 2022, test on September-December 2022.
  - Each correction is one temperature offset and one wind factor. Spreads are the 80th percentile of absolute error on the test dates.
  - If a correction does not help on its test dates, use none for that value, and record that.
  - Station files are downloaded to an ignored cache. A small extract for the tests is committed, with credit.
- [ ] **Step 4:** Run the tests. Expected: all pass. Write the before and after errors to `ml/corrections.md`.
- [ ] **Step 5:** Commit: `feat: forecast weather at each camp's altitude`.

---

### Task 3: Scheduled job

**Files:** Create `ml/everest_weather/{store,job}.py`, `ml/tests/test_job.py`, `.github/workflows/weather.yml`

**Interfaces**
- Consumes: Task 1 tables, `fetch_hours`.
- Produces: `run(now: datetime, fetch, store: Store) -> UUID` and `class Store` with `insert`, `upsert`, `update` and `delete`, using `SUPABASE_URL` and `SUPABASE_SECRET_KEY`.

**One run, in order**
1. Fetch and check everything before writing anything.
2. Insert a run with `complete = false`.
3. Insert forecasts at **3-hour steps** for 7 days: 8 camps x 57 times = 456 rows, below the Data API's default 1,000-row limit.
4. Add archive rows for the next 48 hours at 6-hour steps, for `professional` and `persistence` ("same as now").
5. Upsert the last 72 hours of analyses at 6-hour steps.
6. Set `complete = true`.
7. Delete runs older than 3 days, always keeping the newest complete run.

- [ ] **Step 1: Write failing tests** with an in-memory store:

```python
def test_failure_part_way_leaves_the_old_run_showing():
    run(T0, fetch, store)
    with pytest.raises(RuntimeError):
        run(T1, fetch, FailsOnInsert(store, "forecasts"))
    assert store.newest_complete_run().issued_at == T0

def test_bad_forecast_writes_nothing():
    with pytest.raises(BadForecast):
        run(T0, raises(BadForecast), store)
    assert store.is_empty()

def test_rerun_adds_no_duplicates():
    run(T0, fetch, store); run(T0, fetch, store)
    assert store.count("forecast_archive") == 8 * 8 * 2

def test_a_run_stays_under_the_api_row_limit():
    run(T0, fetch, store)
    assert store.count("forecasts") == 456

def test_the_only_good_run_is_kept_however_old():
    run(T0, fetch, store); clean_up(T0 + timedelta(days=30), store)
    assert store.newest_complete_run().issued_at == T0
```

- [ ] **Step 2:** Run the tests. Expected: failures.
- [ ] **Step 3: Implement.** Error messages must never include request headers or the key.
- [ ] **Step 4:** Run the tests. Expected: all pass.
- [ ] **Step 5: Write the workflow.** Schedule `23 */3 * * *`, plus manual start; `permissions: contents: read`; one run at a time; 10-minute limit; actions pinned to commit hashes.
- [ ] **Step 6: The user adds two GitHub Actions secrets** in the repository settings: `SUPABASE_URL` and `SUPABASE_SECRET_KEY`.
- [ ] **Step 7:** Commit: `feat: save forecasts every three hours`. After approval to push, start it manually. Expected: green run, one complete run, 456 forecast rows.

---

### Task 4: Time estimates

**Files:** Create `web/src/planner/{sections,estimate}.ts`, `web/src/planner/estimate.test.ts`

**Interfaces: Produces**

```ts
interface PlannerInputs { pace: "relaxed" | "average" | "fast"; packKg: number; oxygen: boolean }
interface HoursRange { low: number; high: number }
estimateSection(mountain: Mountain, from: number, inputs: PlannerInputs, weather?: { windMs: number; snowfallCm: number }): HoursRange
estimateToEnd(mountain: Mountain, from: number, inputs: PlannerInputs): HoursRange
journeyDays(): { low: number; high: number; source: string }
```

**Formula:** `middle = (km / 3 + climb_m / 400) / altitude x terrain x pace x pack x oxygen x weather`

- `altitude = max(0.25, 1 - 0.1 x (mean elevation in km - 1.5))`
- pace: 1.3, 1 or 0.8. Pack: `1 + 0.015 x (kg - 8)`, for 0-25 kg.
- Without oxygen above 7,000 m: 1.3.
- Wind above 10 m/s: `+3%` for each extra m/s. Snowfall: `+2%` per cm in 24 hours. Together at most 1.6.
- Range: 0.75 to 1.3 times the middle, rounded to half hours.

| Section | Published hours | Terrain |
|---|---|---|
| Base Camp to Camp 1 | 3-6 | 0.75 |
| Camp 1 to Camp 2 | 2-3 | 0.75 |
| Camp 2 to Camp 3 | 3-7 | 0.90 |
| Camp 3 to Camp 4 | 3-6 | 0.67 |
| Camp 4 to Balcony | 3-6 | 0.95 |
| Balcony to South Summit | 3-5 | 1.05 |
| South Summit to Summit | 1-2 | 1.10 |

Published times: https://www.alanarnette.com/everest/everestsouthroutes.php (Camp 3 to 4 combines its three parts).

- [ ] **Step 1: Write failing tests**

```ts
test("average conditions fall inside the published times", () => {
  for (const [i, [low, high]] of PUBLISHED.entries()) {
    const r = estimateSection(mountain, i, AVERAGE);
    expect((r.low + r.high) / 2).toBeGreaterThanOrEqual(low);
    expect((r.low + r.high) / 2).toBeLessThanOrEqual(high);
  }
});
test("faster pace shortens climbing but not the schedule", () => {
  expect(estimateToEnd(mountain, 0, FAST).high).toBeLessThan(estimateToEnd(mountain, 0, AVERAGE).high);
  expect(journeyDays).toHaveLength(0);   // takes no pace
});
test("strange inputs still give a sensible range", () => {
  for (const packKg of [-5, 0, 25, 9999, NaN])
    for (const windMs of [0, 80]) {
      const r = estimateSection(mountain, 0, { ...AVERAGE, packKg }, { windMs, snowfallCm: 100 });
      expect(r.low).toBeGreaterThan(0); expect(r.high).toBeLessThan(24); expect(r.high).toBeGreaterThan(r.low);
    }
});
test("a storm takes longer", () => { /* 25 m/s against 0 m/s: high is greater */ });
```

- [ ] **Step 2:** Run `npm test`. Expected: failures.
- [ ] **Step 3: Implement.** Read two published expedition schedules, starting with Alan Arnette and Alpine Ascents. Record the range of days from reaching Base Camp to the summit, with links. If terrain values need changing to pass, change the table and note why.
- [ ] **Step 4:** Run the tests. Expected: all pass.
- [ ] **Step 5:** Commit: `feat: estimate climbing times`.

---

### Task 5: Weather in the site

**Files:** Create `web/src/app/api/weather/route.ts`, `web/src/weather/{types,timeline,window}.ts` and tests

**Interfaces: Produces**

```ts
interface Conditions { temperatureC: number; temperatureLowC: number; temperatureHighC: number; windMs: number; windLowMs: number; windHighMs: number; windFromDeg: number; snowfallCm: number; cloudPercent: number }
interface Forecast { issuedAt: string; times: string[]; stops: Record<string, Conditions[]> }
// GET /api/weather -> 200 Forecast, or 503 { error: "unavailable" }
conditionsAt(f: Forecast, checkpointId: string, timeMs: number): Conditions   // blended; clamped to the forecast
ageHours(f: Forecast, nowMs: number): number
nepalLabel(timeMs: number): string                                           // "Wed 23 Dec, 14:45"
summitWindows(f: Forecast, checkpointId: string): { from: number; to: number }[]
```

**Summit window:** at least 12 hours in a row at the highest checkpoint with the **high end** of the wind range at or below 13 m/s, and no more than 5 cm of snow in the previous 24 hours. The wind limit is based on teams looking for under 30 mph (https://www.outsideonline.com/1813511/summit-weather-windows-everest-too-narrow-safety/). The snow limit and 12 hours are our own choices. The page says so.

- [ ] **Step 1: Write failing tests** for: blending halfway between two times; wind direction blending across north; times before and after the forecast using the nearest value; `nepalLabel(Date.UTC(2026, 11, 23, 9, 0)) === "Wed 23 Dec, 14:45"` with the test run under `TZ=America/New_York`; a 12-hour calm spell counts and a 9-hour one doesn't; wind that is calm only at the low end doesn't count; the route returns 503 when Supabase fails, returns no rows, or returns an incomplete set.
- [ ] **Step 2:** Run `npm test`. Expected: failures.
- [ ] **Step 3: Implement.** The route reads the newest complete run using `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, and is cached for 10 minutes. Don't cache failures.
- [ ] **Step 4:** Run the tests. Expected: all pass.
- [ ] **Step 5:** Commit: `feat: serve the latest forecast`.

---

### Task 6: Live scene

**Files:** Create `web/src/weather/{sun,conditions}.ts` and tests. Modify `web/src/scene/{look,Scene,Sky,Clouds}.tsx`, `web/src/effects/{Snow,snowCurve,whooshCurve}`

**Interfaces: Produces**

```ts
sunDirection(timeMs: number, lat: number, lon: number): Vec3    // scene axes; y below 0 at night
sceneAt(c: Conditions, sun: Vec3): { daylight: number; warmth: number; cloud: number; snow: number; wind: number; windFrom: Vec3 }
const DEMO_STORM: Conditions   // -32°C, wind 32 m/s, snow 4 cm in 3 hours, cloud 100%
```

- [ ] **Step 1: Write failing tests:** on 21 June 2026 at 06:15 UTC the sun is within 3° of overhead-minus-4.5° at Everest; it is below the horizon at midnight in Nepal; morning sun is in the east (+x) and evening sun in the west; more wind gives more drift and louder wind; ambient wind never exceeds a gain of 0.15; zero snowfall and calm wind give almost no snow.
- [ ] **Step 2:** Run `npm test`. Expected: failures.
- [ ] **Step 3: Implement.** Sun, sky, haze, stars, cloud amount, snow, summit plume and quiet ambient wind follow the selected time and checkpoint. In the wide view, use the average of all checkpoints. Changes ease over 0.6 seconds. Nights stay bright enough to see the route. With no forecast, keep stage 1's afternoon light.
- [ ] **Step 4:** Run the tests, then check screenshots at dawn, noon, dusk and midnight, clear and stormy. Frame rate stays at 60 on the Mac.
- [ ] **Step 5:** Commit: `feat: match the scene to the forecast`.

---

### Task 7: Slider, weather and planner panels

**Files:** Create `web/src/ui/{TimeSlider,WeatherPanel,PlannerPanel}.tsx`, `web/tests/e2e/weather.spec.ts`. Modify `web/src/ui/{Experience,Controls,CheckpointPanel}.tsx`, `globals.css`, the README

**Exact text**
- "Forecast updated 2 hours ago"; after 9 hours: "This forecast is 11 hours old and may be out of date".
- "Weather is unavailable right now. The route and time estimates still work."
- "Lower wind and snow forecast". "Demo storm" / "End demo storm" and the banner "Demo storm, not a forecast".
- Planner: "Pace", "Pack weight", "Supplemental oxygen above Camp 3", "Climbing time to Camp 1", "Climbing time to the summit", "Whole expedition from Base Camp".

- [ ] **Step 1: Write failing browser tests**, using a fixed forecast in place of `/api/weather`: the panel shows the selected camp's temperature, wind and range; moving the slider by keyboard changes them and the Nepal time; a highlighted window can be selected; a 10-hour-old forecast shows the warning; a 503 shows the unavailable text while the journey and estimates still work; the demo storm shows its banner and leaves every number unchanged; choosing "fast" changes climbing time but not expedition days; at 390 x 844 and 844 x 390 nothing overlaps; the whole planner works by keyboard.
- [ ] **Step 2:** Run `npm run test:e2e`. Expected: failures.
- [ ] **Step 3: Implement.** Use the frontend-design skill and extend the current style. The slider sits above the elevation profile and uses 3-hour steps with day marks. On phones, the weather summary stays visible and the planner lives in the sheet. Add credits for Open-Meteo and the National Geographic stations, with no implied endorsement.
- [ ] **Step 4:** Run all tests, lint, build and `check:size`. Expected: all pass.
- [ ] **Step 5:** Commit: `feat: add weather, time slider and planner`.

---

### Task 8: Release

- [ ] **Step 1:** Independent review of the whole branch. Fix serious findings with tests.
- [ ] **Step 2:** The user adds `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` to Vercel.
- [ ] **Step 3:** Check history for secrets and Claude co-author lines. **Ask before merging and pushing.**
- [ ] **Step 4:** Run the browser tests, `access.sh` and `check:size` against the live site.
- [ ] **Step 5:** After 7 days, check that at least 50 of 56 scheduled runs succeeded and the database is growing by less than 1 MB a day.

## Done when

- The live site shows real forecasts and survives a failed run.
- The job has run unattended for 7 days.
- Visitors demonstrably can't write to the database.
- Climbing times agree with published ones.
