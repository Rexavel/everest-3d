# Everest 3D

Follow the South Col route up Everest in 3D, from Base Camp to the summit, one camp at a time.

![The South Col route on Everest](docs/screenshot.jpg)

**Educational only. Not for expedition planning.** Camp positions and the route are typical, and change every season.

## What it does

- Shows the current weather and a 7-day forecast at each camp's real altitude, checked against Everest weather stations and corrected up to Camp 2
- Matches the sun, clouds, snow and wind to the time you choose
- Estimates climbing times from pace, pack weight, oxygen and forecast
- Shows rock, snow and ice, late-afternoon light, valley clouds and snow blowing off the summit
- Flies between eight checkpoints along the real route, with wind and blowing snow
- Shows the whole route from anywhere, or lets you explore freely
- Works with a mouse, touch or keyboard, and respects reduced-motion settings
- Lists the route as text if 3D isn't available

A machine learning forecast is planned. See the [design document](docs/design.md).

## Run it

You need Node.js 24.

```bash
cd web
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm test` | Unit tests |
| `npx playwright install chromium` | Browser for the next two commands, needed once |
| `npm run test:e2e` | Browser tests on a production build |
| `npm run build && npm run check:size` | First-visit download size |

Add `?debug=1` to the address to see the frame rate.

## Rebuild the terrain

The generated files are included, so this is only needed after changing `terrain/everest_terrain/config.py`. You need [uv](https://docs.astral.sh/uv/).

```bash
cd terrain
uv run pytest
uv run python -m everest_terrain.build
```

`terrain/report.md` compares the terrain with published elevations.

## Rebuild the camp models

Only needed after changing `models/build_camp.py`. You need Blender 5.3.

```bash
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python models/build_camp.py
```

## What is real and what isn't

The shape of the mountain, the route, and where rock and snow lie come from real data. Close-up rock and snow texture, clouds, light, tents and climbers are artistic. Tents and people are drawn about seven times life size so you can see them.

## How the weather works

A scheduled GitHub job runs `ml/everest_weather/job.py` every three hours. It takes the GFS forecast from Open-Meteo at each camp's real altitude, corrects it where that has been shown to help, and saves it in Supabase. `ml/corrections.md` shows how much the correction helps on dates it wasn't fitted to.

```bash
cd ml
uv run pytest
```

Visitors can read the weather tables but not change them. `supabase/tests/access.sh` checks this against the real database.

## Data credits

- Route: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the Open Database License
- Terrain: produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.
- Satellite image: contains modified Copernicus Sentinel data 2025
- Close-up rock and snow: [Poly Haven](https://polyhaven.com/), CC0
- Weather: [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0)
- Station readings: [NGS Mount Everest AWS Network](https://doi.org/10.5281/zenodo.18849098) (CC BY 4.0). National Geographic doesn't endorse this project.
