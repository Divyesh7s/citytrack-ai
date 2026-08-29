"""
tracking_module/tests/test_trajectory.py

Unit tests for TrajectoryBuilder (global trajectory reconstruction).

Tests cover:
  - New global vehicle creates new trajectory
  - Waypoints append correctly
  - Multi-camera visit recorded
  - Trajectory expires after timeout
  - get_map_state returns correct structure
  - Pending writes collected and cleared
"""

from __future__ import annotations

import sys
import time
from pathlib import Path

import numpy as np
import pytest

sys.path.insert(0, str(Path(__file__).parents[1]))

from core.botsort_tracker import Track, TrackState
from core.trajectory_builder import TrajectoryBuilder, GlobalTrajectory, TrajectoryWaypoint


def _make_track(cam: str, tid: int, bbox=None, plate: str | None = None) -> Track:
    if bbox is None:
        bbox = [10.0, 10.0, 100.0, 80.0]
    return Track(
        track_id=tid,
        camera_id=cam,
        bbox=np.array(bbox, dtype=np.float32),
        score=0.9,
        class_name="car",
        plate=plate,
        state=TrackState.TRACKED,
    )


# ------------------------------------------------------------------ #

class TestTrajectoryCreation:
    def test_new_vehicle_creates_trajectory(self):
        tb = TrajectoryBuilder(timeout_seconds=300)
        t = _make_track("cam_01", 1)
        gmap = {("cam_01", 1): "GV-00001"}
        tb.update([t], gmap, frame_id=0)
        traj = tb.get_trajectory("GV-00001")
        assert traj is not None
        assert traj.global_vehicle_id == "GV-00001"

    def test_waypoint_appended(self):
        tb = TrajectoryBuilder()
        t = _make_track("cam_01", 1)
        gmap = {("cam_01", 1): "GV-00001"}
        tb.update([t], gmap, frame_id=0)
        tb.update([t], gmap, frame_id=1)
        traj = tb.get_trajectory("GV-00001")
        assert len(traj.waypoints) == 2

    def test_trajectory_starts_active(self):
        tb = TrajectoryBuilder()
        t = _make_track("cam_01", 1)
        gmap = {("cam_01", 1): "GV-00001"}
        tb.update([t], gmap, frame_id=0)
        traj = tb.get_trajectory("GV-00001")
        assert traj.is_active


class TestMultiCameraVisit:
    def test_cameras_visited_ordered(self):
        tb = TrajectoryBuilder()
        t1 = _make_track("cam_01", 1)
        t2 = _make_track("cam_02", 2)
        gmap_1 = {("cam_01", 1): "GV-00001"}
        gmap_2 = {("cam_02", 2): "GV-00001"}

        now = time.time()
        tb.update([t1], gmap_1, frame_id=0, timestamp=now)
        tb.update([t2], gmap_2, frame_id=10, timestamp=now + 30)

        traj = tb.get_trajectory("GV-00001")
        assert traj.cameras_visited == ["cam_01", "cam_02"]
        assert traj.num_cameras == 2

    def test_same_camera_not_duplicated(self):
        tb = TrajectoryBuilder()
        t = _make_track("cam_01", 1)
        gmap = {("cam_01", 1): "GV-00001"}
        for i in range(5):
            tb.update([t], gmap, frame_id=i)
        traj = tb.get_trajectory("GV-00001")
        assert traj.cameras_visited == ["cam_01"]


class TestPlateCapture:
    def test_plate_captured_from_waypoint(self):
        tb = TrajectoryBuilder()
        t = _make_track("cam_01", 1, plate="MH12AB1234")
        t.score = 0.95  # High confidence
        gmap = {("cam_01", 1): "GV-00001"}
        tb.update([t], gmap, frame_id=0)
        traj = tb.get_trajectory("GV-00001")
        assert traj.plate == "MH12AB1234"


class TestExpiry:
    def test_trajectory_expires(self):
        tb = TrajectoryBuilder(timeout_seconds=1)  # Very short timeout
        t = _make_track("cam_01", 1)
        gmap = {("cam_01", 1): "GV-00001"}
        past = time.time() - 10  # 10 seconds ago
        tb.update([t], gmap, frame_id=0, timestamp=past)

        # Trigger expiry check
        tb.update([], {}, frame_id=1, timestamp=time.time())
        traj = tb.get_trajectory("GV-00001")
        assert not traj.is_active


class TestMapState:
    def test_map_state_structure(self):
        tb = TrajectoryBuilder()
        t = _make_track("cam_01", 1, plate="MH12AB")
        gmap = {("cam_01", 1): "GV-00001"}
        tb.update([t], gmap, frame_id=0)
        state = tb.get_map_state()
        assert "GV-00001" in state
        v = state["GV-00001"]
        assert "cameras_visited" in v
        assert "waypoints" in v
        assert "is_active" in v
        assert "plate" in v

    def test_map_state_waypoints_limit(self):
        tb = TrajectoryBuilder()
        t = _make_track("cam_01", 1)
        gmap = {("cam_01", 1): "GV-00001"}
        for i in range(20):
            tb.update([t], gmap, frame_id=i)
        state = tb.get_map_state()
        # map_state returns last 10 waypoints
        assert len(state["GV-00001"]["waypoints"]) <= 10


class TestPendingWrites:
    def test_pending_writes_collected(self):
        tb = TrajectoryBuilder(mongo_flush_interval=2)
        t = _make_track("cam_01", 1)
        gmap = {("cam_01", 1): "GV-00001"}
        tb.update([t], gmap, frame_id=0)
        tb.update([t], gmap, frame_id=1)  # triggers flush_interval=2
        pending = tb.get_pending_writes()
        assert len(pending) > 0

    def test_pending_writes_cleared_after_get(self):
        tb = TrajectoryBuilder(mongo_flush_interval=2)
        t = _make_track("cam_01", 1)
        gmap = {("cam_01", 1): "GV-00001"}
        tb.update([t], gmap, frame_id=0)
        tb.update([t], gmap, frame_id=1)
        tb.get_pending_writes()  # consume
        pending2 = tb.get_pending_writes()
        assert len(pending2) == 0

    def test_stats(self):
        tb = TrajectoryBuilder()
        t1 = _make_track("cam_01", 1)
        t2 = _make_track("cam_02", 2)
        gmap = {("cam_01", 1): "GV-00001", ("cam_02", 2): "GV-00001"}
        now = time.time()
        tb.update([t1], {("cam_01", 1): "GV-00001"}, frame_id=0, timestamp=now)
        tb.update([t2], {("cam_02", 2): "GV-00001"}, frame_id=1, timestamp=now + 30)
        stats = tb.stats()
        assert stats["total_vehicles"] == 1
        assert stats["active_vehicles"] == 1
        assert stats["multi_camera_trajectories"] == 1


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
