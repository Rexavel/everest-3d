# Everest 3D: design document

Date: 2026-12-22
Status: **approved 2026-12-22**. No app code has been written.

Items marked **[changed]** differ from what we discussed, because checking the data showed a problem. Section 11 records the approved changes.

## 1. Goal

A free public website that shows the Everest route from Lukla to the summit in 3D, with current weather, a 7-day forecast and time estimates between checkpoints.

Priorities, in order:

1. **Portfolio and learning:** a weather model trained from scratch, tested honestly and explained clearly.
2. **Useful planning:** good enough to help someone plan the Base Camp trek.
3. **Visual polish:** cinematic camera, snow, sound and lighting.

**Not in version 1:** other mountains, user accounts, first-person walking, live climber tracking, ads or payments.

**Safety rule:** the site never says a day is "safe". Everything above Base Camp is labelled educational. Every estimate is a range and shows when it was last updated.

## 2. Experience

### Screens

| Screen | Contents |
|---|---|
| **Opening** | Wide view of the route and a "Begin the ascent" button with sound on or off |
| **Mountain** | 3D scene, checkpoint panel, 7-day slider, planner inputs |
| **ML Lab** | The trained model against the professional forecast and simple baselines, with scores |
| **About** | Method, limits, data credits, safety notice |

On phones, the checkpoint panel becomes a pull-up sheet, with lighter terrain and fewer particles.

### Camera

- **Opening shot:** starts wide, then glides in to the first checkpoint.
- **Next / Previous:** pulls back, follows the trail, then pushes in on the next camp.
- **See all:** pulls out from anywhere to frame the whole route.
- **Click a checkpoint:** flies straight to it.
- **Manual:** drag to orbit, scroll or pinch to zoom, right-drag or two-finger drag to pan. A button returns to the route.
- **At rest:** a slow drift that stops on any input.
- **Limits:** stays above the terrain and inside the route area.
- **Interruptions:** new input during a flight takes over immediately from the current position.

### Flight effects

- A wind whoosh that follows camera speed, with small random variations.
- Snow and ice streaks during flight, then a soft puff that clears on arrival.
- Dust and mist near Lukla, blending to snow and ice higher up.
- From stage 2, forecast wind controls the ambient snow and wind sound at each camp.

Flight effects are decoration. Weather shown after arrival comes from the forecast.

Sound starts only after the visitor chooses it, and mute is always visible. The reduced-motion setting replaces flights with fades and turns off streaks and blur.

### Live environment

- Opens on current conditions, with the correct sun position for Nepal time.
- The slider covers the next 7 days and updates the light, cloud, snowfall, wind and panel values.
- "Demo storm" is clearly labelled as simulated and never changes the planner or forecast numbers.
- "Live" means the latest forecast model's estimate, not a sensor reading.
- Weather between checkpoints is interpolated. Cloud shapes are illustrative.

## 3. Route

Stored as data in `routes` and `checkpoints`, so nothing in the code is specific to Everest.

| # | Checkpoint | Elevation (m) | Section |
|---|---|---|---|
| 1 | Lukla | ~2,860 * | Trek |
| 2 | Phakding | ~2,610 * | Trek |
| 3 | Namche Bazaar | ~3,440 * | Trek |
| 4 | Tengboche | ~3,860 * | Trek |
| 5 | Dingboche | ~4,410 * | Trek |
| 6 | Lobuche | ~4,940 * | Trek |
| 7 | Gorak Shep | 5,175 | Trek |
| 8 | Everest Base Camp | 5,364 | Both |
| 9 | Camp 1 | 6,060 | Climb |
| 10 | Camp 2 | 6,400 | Climb |
| 11 | Camp 3 | 7,100 | Climb |
| 12 | Camp 4 (South Col) | 7,920 | Climb |
| 13 | The Balcony | 8,400 | Climb |
| 14 | South Summit | 8,749 | Climb |
| 15 | Summit | 8,848.86 | Climb |

\* From general knowledge, still to be checked. The others are OpenStreetMap values.

**Route source, checked:** OpenStreetMap has connected paths from Base Camp to the summit, a route named "Everest South Col" (relation 17822898), and a Lobuche to Base Camp route (relation 20257596). Trail data from Lukla to Lobuche has not been checked yet.

Camps and the icefall route move every season, so positions are typical, not current. Checkpoint elevations will be compared with the terrain, and mismatches over 50 m reviewed by hand.

## 4. System design

```text
OFFLINE (Mac, run when needed)
  ERA5 history ------> pretrain --+
  Everest stations --> fine-tune -+-> test on unseen dates -> model file
  Elevation + imagery -> terrain tiles --+
  Blender / MapAnything -> .glb models --+-> static files

LIVE (every 3 hours)
  Open-Meteo -> GitHub Actions (Python)
                  fetch -> run model -> score old forecasts -> save
                      |
                  Supabase (Postgres)
                      |
                  Next.js on Vercel <- static files
                      |
                  Browser
```

| Part | Technology | Job |
|---|---|---|
| Website | Next.js, React Three Fiber, TypeScript | Scene, camera, panels, ML Lab |
| Time estimator | Plain TypeScript function | Instant results in the browser |
| Scheduled job | Python on GitHub Actions | Forecast, inference, scoring |
| Database | Supabase Postgres | Forecasts and scores |
| Training | Python, PyTorch | Data preparation, training, testing |
| 3D assets | Blender | Camps, landmarks, cleanup |

```text
everest-3d/
  docs/        design and data notes
  web/         Next.js site
  ml/          data preparation, training, scheduled job
  terrain/     scripts that build terrain and route files
  .github/     scheduled workflow
```

`web/` and `ml/` share only the database schema.

### Tables

| Table | Main fields |
|---|---|
| `routes` | id, name, country, section |
| `checkpoints` | id, route_id, order, name, lat, lon, elevation, section |
| `forecasts_latest` | checkpoint, valid_time, temperature, wind, gust, snow, cloud, ranges, issued_at |
| `forecast_archive` | checkpoint, source, issued_at, valid_time, values, ranges, model_version |
| `analyses` | checkpoint, valid_time, values |
| `scores` | checkpoint, source, variable, lead_time, period, error, sample count |
| `job_runs` | started_at, finished_at, status, message |

- `forecast_archive` rows are never edited. This keeps the live scoreboard honest.
- The archive stores only the 48-hour ML comparison at 6-hour steps. Saving every full 7-day forecast could fill the free database within months.
- Visitors can read weather tables but not write. Only the scheduled job holds the write key, stored as a GitHub secret.
- Each job can be rerun safely without creating duplicates.

### When things fail

| Failure | What the visitor sees |
|---|---|
| Scheduled job late or failed | Last saved forecast with its age, and a warning after 9 hours |
| ML model fails | Planning forecast is unaffected; ML Lab says "not updated" |
| Database unavailable | 3D mountain and time estimates still work; weather says "unavailable" |
| 3D not supported | Route list, forecast and planner without the 3D scene |

## 5. Weather for planning **[changed]**

### What the check found

Open-Meteo's normal surface wind is badly wrong high on Everest. I compared it with real station readings from May to December 2022:

| South Col, 7,945 m | Station average | Source average | Average error | Correlation |
|---|---|---|---|---|
| Surface wind (GFS) | 10.3 m/s | 2.6 m/s | 7.9 m/s | 0.53 |
| Surface wind (ERA5) | 10.3 m/s | 1.0 m/s | 9.4 m/s | 0.16 |
| **Wind at camp altitude (GFS)** | 10.3 m/s | 7.7 m/s | **3.1 m/s** | **0.93** |

Temperature at camp altitude was also better at South Col: 1.9°C average error against 3.5°C for the surface value.

At Bishop Rock (8,810 m), wind error fell from 5.5 to 4.4 m/s. At Camp 2, altitude wind had a better correlation (0.72 against 0.39) but a larger average error (1.9 against 1.5 m/s), probably because the valley shelters it.

These are archived short-range forecasts, so real errors several days ahead will be larger. Stations measure wind about 2 m above ground, and ice on the sensors can make readings too low.

### Decision

- **Camp 1 and above:** use temperature and wind interpolated to the camp's altitude from pressure levels.
- **Base Camp and below:** use whichever method scores better at the Base Camp and Phortse stations.
- Apply a simple per-station correction where there is enough data. Camps without a station show wider ranges.
- Precipitation and cloud come from the normal forecast.

Showing the raw surface wind would make the summit look calm in dangerous conditions, so this belongs in the first weather release.

### Forecast model

The job asks Open-Meteo for GFS by name (`gfs_seamless`), because the correction and ranges were checked against GFS. The first runs on 2026-12-22 used Open-Meteo's default model by mistake. **Stage 3 scoring must ignore archive rows issued before the fix was deployed.**

### Summit windows

A day is highlighted when predicted wind and snowfall stay below limits displayed on the page. Limits will come from published sources, cited in the About page. The label is "lower wind and snow forecast", never "safe" or "go".

## 6. Time estimates

Two separate results:

- **Moving time** between checkpoints, as a range.
- **Total journey time**, including acclimatisation, rest and weather waiting days.

Moving time = (distance time + climbing time) x altitude x terrain x pace x pack x weather, with a separate rule for descents.

- **Inputs:** pace, pack weight, start date, and supplemental oxygen for the climb.
- **Starting values** come from standard hiking formulas, then are tuned until typical results match several published itineraries.
- **Above Base Camp**, terrain and queues matter more than distance, so each section also has published minimum and maximum bounds.
- Faster pace shortens walking time but **never removes acclimatisation days**.
- Acclimatisation rules follow published altitude-medicine guidance, cited on the site.
- The formula and its values are shown on the About page.

## 7. Machine learning

### Data found

| Station | Elevation (m) | Usable data |
|---|---|---|
| Phortse | 3,810 | 2019-2025, good; gaps in 2024 |
| Base Camp | 5,315 | 2019-2025, good; gaps in 2024 |
| **Camp 2** | 6,464 | **2019-2025, nearly complete: the best station** |
| South Col | 7,945 | Temperature in parts of 2019-2025; **wind only in 2019 and 2022** |
| Balcony | 8,430 | May 2019 to early 2020 |
| Bishop Rock | 8,810 | Temperature in parts of 2022-2024; main wind sensor only in 2022 |

Hourly data, CC BY 4.0. Precipitation is measured only at Phortse and Base Camp.

### What the model predicts

- **Input:** the last 72 hours of temperature, wind, pressure-level weather and humidity, plus elevation, time of day and season.
- **Output:** temperature and wind for the next 48 hours, each with a low, middle and high value.
- **Snowfall [changed]:** chance of precipitation is trained and scored only at Phortse and Base Camp, because no higher station measures it.
- **Time steps [changed]:** 6-hourly instead of hourly, so 12 steps in and 8 steps out. The practical high-altitude ERA5 download is 6-hourly. Hourly global files exist, but each hour of one variable is about 85 MB, which is far too much for decades of data.

### Training stages

1. **Baselines:** "same as now", "same as this time yesterday" and the seasonal average.
2. **GRU:** pretrained on ERA5, then fine-tuned on station readings.
3. **Small Transformer:** same data and tests.

The model with the lowest validation error goes live. The test set does not influence that choice.

### Data split

| Use | Dates |
|---|---|
| Pretraining (ERA5) | 1980-2021 |
| Fine-tuning (stations) | 2019-2021 |
| Validation | 2023 |
| Test 1: high camps | May-December 2022 |
| Test 2: most recent | January 2024 to April 2025 |

- Leave at least 5 days between blocks, so no input window crosses from one into another.
- Test 1 exists because 2022 is the only later period with wind data at South Col and Bishop Rock.
- Known sensor faults in the station notes are removed before training. Missing wind is never filled in and scored as real.

### Scoring

**Historical test:** error against real station readings, by station, variable and hours ahead, plus how often the truth falls inside the predicted range.

**Live scoreboard:** error against the latest weather analysis, clearly labelled as a model estimate. It may favour the professional forecast, because both can come from the same model family.

**Fair comparison:** the professional forecast must be scored at the same hours ahead as our model. Open-Meteo's normal archive joins together short-range forecasts, so it would look unfairly good. Its Previous Runs service keeps older forecasts, but its date coverage for our levels has not been checked.

**Expected result:** the model should aim to beat the simple baselines. It may well lose to the professional forecast, and the site will say so if it does.

### Live input gap

ERA5 is published about 5 days late, so the live model uses Open-Meteo's last 3 days instead. I confirmed that this returns all values, including high-altitude ones. Before launch, we run the model on both sources for the same dates and measure the difference. If it is large, we fine-tune on Open-Meteo's archive.

## 8. 3D scene

- **Elevation:** Copernicus GLO-30, about 30 m detail. Both tiles we need (N27 E086 and N28 E086) are available without an account.
- **Imagery:** a low-cloud Sentinel-2 image, about 10 m detail.
- **Terrain:** prepared once into several detail levels, with nearby areas sharper than distant ones.
- **Camps:** Blender models exported as compressed `.glb`, with tents and flags reused between camps.
- **Close-ups:** 30 m terrain looks soft near the ground, so each camp gets a small modelled ground patch.
- **MapAnything:** one Base Camp experiment in stage 5, using the Apache-licensed checkpoint and photos we may reuse. The Blender camp is the fallback, so this cannot block a release.

### Realism upgrade (2026-12-22)

Brought forward from stage 4 at the owner's request:

- Rock, snow and ice textures, chosen from satellite colour and steepness.
- Fixed late-afternoon sun, natural shadowing in valleys, haze, valley clouds and summit snow.
- Blender camps, flags and climbers, at about seven times life size.

Stage 2 will replace the fixed sun and decorative clouds with live conditions. The High Mountain Asia 8 m elevation data (NSIDC) could sharpen the terrain, once its coverage of Everest and its terms are checked. A photo-based Base Camp stays a stage 5 experiment.

### Performance targets

| Target | Desktop | Phone |
|---|---|---|
| Frame rate | 60 fps | 30 fps |
| First view download | under 8 MB | under 5 MB |
| Whole journey download | under 25 MB | under 15 MB |

At 25 MB a visit, Vercel's 100 GB monthly allowance covers about 4,000 full visits.

## 9. Services and credits

| Service | Limit that matters | Response |
|---|---|---|
| Open-Meteo | Non-commercial, under 10,000 calls a day | 8 runs a day; no ads or subscriptions |
| Vercel Hobby | Personal or non-commercial; 100 GB a month; can pause if exceeded | Small assets, long caching |
| Supabase Free | 500 MB database; pauses after about a week of low activity | Compact archive; regular job activity |
| GitHub Actions | Free standard runners for public repos; schedules stop after 60 days without repo activity | Public repo; re-enable if stopped |

Scheduled jobs can run late or be dropped when GitHub is busy, so the job avoids the start of the hour and the site always shows forecast age.

Required credits:

- Open-Meteo and its underlying weather providers
- National Geographic Everest station dataset and its papers, with no implied endorsement
- "© OpenStreetMap contributors", linked to its copyright page
- "produced using Copernicus WorldDEM-30 © DLR e.V." and the rest of the notice its licence requires
- "Contains modified Copernicus Sentinel data [year]"
- ERA5 / Copernicus Climate Change Service, with wording to be confirmed

## 10. Build stages

| Stage | Delivers | Done when |
|---|---|---|
| **1. Mountain** | Terrain, Base Camp to summit route, full camera, whoosh and snow | Live on Vercel; every checkpoint reachable by button, click and see-all; frame-rate targets met |
| **2. Weather and planning** | Scheduled job, altitude-corrected forecast, slider, live effects, time estimates, summit windows, forecast archive | Runs unattended for 7 days; failures show the correct message; estimates match published itineraries |
| **3. ML Lab** | Baselines, GRU, Transformer, historical test, live scoreboard | Results can be reproduced with one command; test dates unused in training |
| **4. Full journey** | Lukla to Base Camp, Blender camps | All 15 checkpoints work in the scene and planner |
| **5. Experiment** | MapAnything Base Camp | Used if it beats the Blender version, otherwise written up |
| **6. Version 2** | Kilimanjaro | Added mostly as data, with few code changes |

Stages 1-3 make a complete portfolio project by themselves.

### Testing

- **Time estimator:** fixed examples, plus checks that acclimatisation days are never removed.
- **Weather job:** saved sample responses, missing values, reruns and service failures.
- **ML:** automated checks for date overlap between training, validation and test data.
- **Camera:** browser tests for next, previous, see all, click and interrupted flights.
- **Devices:** one real phone and one laptop before each release.

## 11. Approved changes (2026-12-22)

1. **Altitude-based wind and temperature** for high camps, replacing the raw surface forecast.
2. **6-hourly ML steps** instead of hourly.
3. **ML precipitation only at Phortse and Base Camp.** Other camps use the professional forecast.
4. **Public GitHub repository**, which keeps the scheduled job free.

## 12. Still open

- A free Copernicus Climate Data Store account is needed for ERA5. You would create this yourself.
- Confirm ERA5 licence wording. Its 6-hourly service is described as something that may change, so download once and keep a copy.
- Check how far back Previous Runs data goes at our pressure levels.
- Check OpenStreetMap trail coverage from Lukla to Lobuche.
- Find published sources for wind limits, acclimatisation rules and section times.
- Test whether MapAnything runs on the M4 (stage 5).

## 13. Sources

- Station data: https://zenodo.org/records/21666973
- Station paper: https://essd.copernicus.org/articles/18/7253/2026/
- Open-Meteo terms: https://open-meteo.com/en/terms
- Open-Meteo historical forecasts: https://open-meteo.com/en/docs/historical-forecast-api
- Open-Meteo previous runs: https://open-meteo.com/en/docs/previous-runs-api
- ERA5 pressure-level time series: https://cds.climate.copernicus.eu/datasets/reanalysis-era5-pressure-levels-timeseries
- Copernicus elevation: https://registry.opendata.aws/copernicus-dem/
- Copernicus elevation licence: https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf
- Sentinel licence: https://ads.atmosphere.copernicus.eu/licences/ec-sentinel
- OpenStreetMap copyright: https://www.openstreetmap.org/copyright
- Vercel limits: https://vercel.com/docs/limits/fair-use-guidelines
- Vercel terms: https://vercel.com/legal/terms
- Supabase database size: https://supabase.com/docs/guides/platform/database-size
- Supabase pausing: https://supabase.com/kb/faqs/platform/free-project-pausing
- GitHub Actions billing: https://docs.github.com/en/billing/concepts/product-billing/github-actions
- GitHub scheduled workflows: https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
- MapAnything: https://github.com/facebookresearch/map-anything
- MapAnything Apache checkpoint: https://huggingface.co/facebook/map-anything-apache-v1

The station comparison in section 5 was calculated on 2026-12-22 from the Zenodo files and Open-Meteo archives.
