"""One scheduled update: uv run python -m everest_weather.job"""

import json
import os
from dataclasses import asdict
from datetime import UTC, datetime, timedelta

from .correction import ROOT
from .fetch import fetch_hours
from .store import Store

STEP = timedelta(hours=3)
DAYS = 7
# The day before is saved too, so the site can add up the last 24 hours of snow from the first step.
PAST_STEPS = 8
ARCHIVE_STEP = timedelta(hours=6)
ARCHIVE_STEPS = 8
ANALYSIS_STEPS = 12
KEEP_RUNS = timedelta(days=3)


def _floor(time, step):
    day = time.replace(hour=0, minute=0, second=0, microsecond=0)
    return day + step * ((time - day) // step)


def _rounded(row):
    return {k: round(v, 2) if isinstance(v, float) else v for k, v in row.items()}


def run(now, fetch, store):
    """Fetches everything first, then writes, and only then shows the new run to visitors."""
    hours = {(h.checkpoint_id, h.valid_time): h for h in fetch(now)}
    checkpoints = list(dict.fromkeys(c for c, _ in hours))

    start = _floor(now, STEP)
    forecasts = []
    for checkpoint in checkpoints:
        for i in range(-PAST_STEPS, int(timedelta(days=DAYS) / STEP) + 1):
            time = start + STEP * i
            # Each hour's snowfall covers the hour before it, so add up the whole step.
            snow = sum(hours[checkpoint, time - timedelta(hours=h)].snowfall_cm for h in range(3))
            forecasts.append(_rounded({**asdict(hours[checkpoint, time]), "snowfall_cm": snow}))

    brief = lambda h: {"checkpoint_id": h.checkpoint_id, "temperature_c": h.temperature_c, "wind_ms": h.wind_ms}
    base = _floor(now, ARCHIVE_STEP)
    archive = []
    for checkpoint in checkpoints:
        current = hours[checkpoint, now.replace(minute=0, second=0, microsecond=0)]
        for i in range(1, ARCHIVE_STEPS + 1):
            time = base + ARCHIVE_STEP * i
            for source, hour in (("professional", hours[checkpoint, time]), ("persistence", current)):
                archive.append(_rounded({**brief(hour), "source": source, "issued_at": now, "valid_time": time}))
    analyses = [
        _rounded({**brief(hours[checkpoint, base - ARCHIVE_STEP * i]), "valid_time": base - ARCHIVE_STEP * i})
        for checkpoint in checkpoints for i in range(ANALYSIS_STEPS)
    ]

    run_id = store.create_run(now)
    store.insert("forecasts", [{"run_id": run_id, **row} for row in forecasts])
    store.insert("forecast_archive", archive, on_duplicate="ignore")
    store.insert("analyses", analyses, on_duplicate="replace")
    store.finish_run(run_id)
    return run_id


def clean_up(now, store):
    """Deletes old runs, but always keeps the newest finished one."""
    runs = store.runs()
    newest = next((r["id"] for r in runs if r["complete"]), None)
    old = [r["id"] for r in runs if r["id"] != newest and now - r["issued_at"] > KEEP_RUNS]
    if old:
        store.delete_runs(old)


def main():
    route = json.loads((ROOT.parent / "web/public/data/everest/route.json").read_text())
    store = Store(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SECRET_KEY"])
    now = datetime.now(UTC).replace(second=0, microsecond=0)
    run(now, lambda at: fetch_hours(route["checkpoints"], at), store)
    clean_up(now, store)
    print(f"Saved the forecast issued at {now:%Y-%m-%d %H:%M} UTC")


if __name__ == "__main__":
    main()
