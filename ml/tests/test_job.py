from datetime import timedelta
from uuid import uuid4

import pytest

from everest_weather.altitude import BadForecast
from everest_weather.fetch import fetch_hours
from everest_weather.job import clean_up, run

from .sample import CHECKPOINTS, NOW, sample

KEYS = {
    "forecasts": ("run_id", "checkpoint_id", "valid_time"),
    "forecast_archive": ("checkpoint_id", "source", "issued_at", "valid_time"),
    "analyses": ("checkpoint_id", "valid_time"),
}


class MemoryStore:
    """Behaves like the database: keys are unique, and deleting a run deletes its forecasts."""

    def __init__(self, fail_on=None):
        self.tables = {"forecast_runs": {}, "forecasts": {}, "forecast_archive": {}, "analyses": {}}
        self.fail_on = fail_on

    def create_run(self, issued_at):
        run_id = str(uuid4())
        self.tables["forecast_runs"][run_id] = {"id": run_id, "issued_at": issued_at, "complete": False}
        return run_id

    def insert(self, table, rows, on_duplicate="error"):
        if table == self.fail_on:
            raise RuntimeError("database went away")
        for row in rows:
            key = tuple(row[k] for k in KEYS[table])
            if key in self.tables[table]:
                if on_duplicate == "error":
                    raise RuntimeError("duplicate")
                if on_duplicate == "ignore":
                    continue
            self.tables[table][key] = row

    def finish_run(self, run_id):
        self.tables["forecast_runs"][run_id]["complete"] = True

    def runs(self):
        return sorted(self.tables["forecast_runs"].values(), key=lambda r: r["issued_at"], reverse=True)

    def delete_runs(self, ids):
        for run_id in ids:
            del self.tables["forecast_runs"][run_id]
        self.tables["forecasts"] = {k: v for k, v in self.tables["forecasts"].items() if k[0] not in ids}

    def newest(self):
        return next(r for r in self.runs() if r["complete"])

    def count(self, table):
        return len(self.tables[table])


def fetch(now):
    return fetch_hours(CHECKPOINTS, now, get=lambda _: sample())


def test_one_run_saves_everything():
    store = MemoryStore()
    run(NOW, fetch, store)
    assert store.newest()["issued_at"] == NOW
    # Seven days in 3-hour steps for eight camps, plus the day before for snow totals.
    # Together they stay under the API's 1,000-row limit.
    assert store.count("forecasts") == 8 * (57 + 8)
    assert store.count("forecast_archive") == 8 * 8 * 2
    assert store.count("analyses") == 8 * 12


def test_forecast_covers_the_day_before_and_the_week_after():
    store = MemoryStore()
    run(NOW, fetch, store)
    times = sorted({k[2] for k in store.tables["forecasts"]})
    assert times[8] <= NOW < times[9]
    assert times[-1] - times[8] == timedelta(days=7)
    assert times[8] - times[0] == timedelta(days=1)


def test_snow_is_added_up_over_each_step():
    store = MemoryStore()
    run(NOW, fetch, store)
    assert all(r["snowfall_cm"] == pytest.approx(1.5) for r in store.tables["forecasts"].values())


def test_archive_only_holds_the_future_and_analyses_only_the_past():
    store = MemoryStore()
    run(NOW, fetch, store)
    assert all(k[3] > NOW for k in store.tables["forecast_archive"])
    assert all(k[1] <= NOW for k in store.tables["analyses"])


def test_failure_part_way_leaves_the_old_run_showing():
    store = MemoryStore()
    run(NOW, fetch, store)
    store.fail_on = "forecasts"
    with pytest.raises(RuntimeError):
        run(NOW + timedelta(hours=3), fetch, store)
    assert store.newest()["issued_at"] == NOW


def test_bad_forecast_writes_nothing():
    store = MemoryStore()

    def broken(_):
        raise BadForecast("missing")

    with pytest.raises(BadForecast):
        run(NOW, broken, store)
    assert store.runs() == []


def test_rerun_adds_no_duplicates():
    store = MemoryStore()
    run(NOW, fetch, store)
    run(NOW, fetch, store)
    assert store.count("forecast_archive") == 8 * 8 * 2
    assert store.count("analyses") == 8 * 12


def test_old_runs_are_removed_but_the_newest_good_one_is_kept():
    store = MemoryStore()
    run(NOW - timedelta(hours=3), fetch, store)
    run(NOW, fetch, store)
    clean_up(NOW + timedelta(days=30), store)
    assert [r["issued_at"] for r in store.runs()] == [NOW]
