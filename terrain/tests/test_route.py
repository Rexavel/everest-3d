import pytest

from everest_terrain.route import join_ways, snap_checkpoints

LINE = [(86.85 + i * 0.001, 28.0) for i in range(10)]


def cp(at):
    return {"id": "a", "name": "A", "elevationM": 5000, "lon": at[0], "lat": at[1]}


def test_join_ways_drops_shared_points():
    assert join_ways([[(0, 0), (1, 1)], [(1, 1), (2, 2)]]) == [(0, 0), (1, 1), (2, 2)]


def test_join_ways_rejects_gap():
    with pytest.raises(ValueError):
        join_ways([[(0, 0), (1, 1)], [(5, 5), (6, 6)]])


def test_checkpoints_snap_to_nearest_point():
    out = snap_checkpoints(LINE, [cp(LINE[2]), cp(LINE[5])])
    assert [c["pointIndex"] for c in out] == [2, 5]
    assert [c["order"] for c in out] == [1, 2]


def test_checkpoints_must_follow_route_order():
    with pytest.raises(ValueError):
        snap_checkpoints(LINE, [cp(LINE[5]), cp(LINE[2])])


def test_checkpoint_far_from_route_is_rejected():
    with pytest.raises(ValueError):
        snap_checkpoints(LINE, [cp((86.85, 28.01))])
