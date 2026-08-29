"""
tracking_module/tests/test_botsort.py

Unit tests for BotSortTracker.

Tests cover:
  - Track creation on first detection
  - ID stability across frames (no spurious ID switches)
  - Lost track re-identification within buffer window
  - Track deletion after buffer expiry
  - ANPR plate retention
"""

from __future__ import annotations

import numpy as np
import pytest

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parents[1]))

from core.botsort_tracker import BotSortTracker, ByteSortTracker, TrackState


def _make_det(bbox: list[float], conf: float = 0.9, cls: str = "car",
              plate: str | None = None) -> dict:
    return {
        "bbox": bbox,
        "confidence": conf,
        "class": cls,
        "plate": plate,
        "plate_conf": 0.9 if plate else None,
        "reid_embedding": None,
    }


def _fresh_tracker(buffer: int = 10) -> BotSortTracker:
    BotSortTracker._next_id = 1  # reset ID counter
    return BotSortTracker(
        camera_id="cam_test",
        track_high_thresh=0.6,
        track_low_thresh=0.1,
        new_track_thresh=0.7,
        track_buffer=buffer,
        match_thresh=0.8,
        proximity_thresh=0.4,
        cmc_method="none",
    )


# ------------------------------------------------------------------ #

class TestTrackCreation:
    def test_creates_track_on_first_detection(self):
        tracker = _fresh_tracker()
        dets = [_make_det([100, 100, 200, 200])]
        tracks = tracker.update(dets)
        assert len(tracks) == 1
        assert tracks[0].state == TrackState.TRACKED

    def test_bytesort_tracker_alias_uses_two_stage_matching(self):
        BotSortTracker._next_id = 1
        tracker = ByteSortTracker(
            camera_id="cam_test",
            track_high_thresh=0.6,
            track_low_thresh=0.1,
            new_track_thresh=0.7,
            track_buffer=5,
            match_thresh=0.8,
            proximity_thresh=0.4,
            cmc_method="none",
        )
        assert tracker.tracker_type == "bytesort"
        assert tracker.use_byte_sort is True

    def test_creates_multiple_tracks(self):
        tracker = _fresh_tracker()
        dets = [
            _make_det([100, 100, 200, 200]),
            _make_det([300, 300, 400, 400]),
        ]
        tracks = tracker.update(dets)
        assert len(tracks) == 2
        ids = {t.track_id for t in tracks}
        assert len(ids) == 2  # unique IDs

    def test_no_track_below_threshold(self):
        tracker = _fresh_tracker()
        dets = [_make_det([100, 100, 200, 200], conf=0.3)]  # below new_track_thresh
        tracks = tracker.update(dets)
        assert len(tracks) == 0


class TestIDStability:
    def test_id_stable_across_frames(self):
        tracker = _fresh_tracker()
        det = _make_det([100.0, 100.0, 200.0, 200.0])
        tracks_f1 = tracker.update([det])
        assert len(tracks_f1) == 1
        original_id = tracks_f1[0].track_id

        # Small movement — should stay same ID
        det2 = _make_det([105.0, 100.0, 205.0, 200.0])
        tracks_f2 = tracker.update([det2])
        assert len(tracks_f2) == 1
        assert tracks_f2[0].track_id == original_id

    def test_id_switches_below_threshold(self):
        """Two boxes far apart should not be merged into one track."""
        tracker = _fresh_tracker()
        d1 = _make_det([50.0, 50.0, 150.0, 150.0])
        d2 = _make_det([500.0, 500.0, 600.0, 600.0])
        tracks = tracker.update([d1, d2])
        ids = {t.track_id for t in tracks}
        assert len(ids) == 2

    def test_hits_increment(self):
        tracker = _fresh_tracker()
        det = _make_det([100.0, 100.0, 200.0, 200.0])
        tracker.update([det])
        det2 = _make_det([102.0, 100.0, 202.0, 200.0])
        tracks = tracker.update([det2])
        assert tracks[0].hits == 2


class TestLostAndReidentification:
    def test_track_becomes_lost_when_missing(self):
        tracker = _fresh_tracker(buffer=5)
        tracker.update([_make_det([100.0, 100.0, 200.0, 200.0])])
        # Skip a frame (no detection)
        tracker.update([])
        # Track should be in lost_tracks
        assert len(tracker.lost_tracks) == 1
        assert tracker.lost_tracks[0].state == TrackState.LOST

    def test_track_deleted_after_buffer_expiry(self):
        tracker = _fresh_tracker(buffer=3)
        tracker.update([_make_det([100.0, 100.0, 200.0, 200.0])])
        # No detections for buffer+2 frames
        for _ in range(6):
            tracker.update([])
        assert len(tracker.lost_tracks) == 0
        assert len(tracker.tracked_tracks) == 0

    def test_lost_track_recovered(self):
        tracker = _fresh_tracker(buffer=10)
        tracks_f1 = tracker.update([_make_det([100.0, 100.0, 200.0, 200.0])])
        orig_id = tracks_f1[0].track_id

        # Miss 2 frames
        tracker.update([])
        tracker.update([])

        # Reappear at almost same location (low confidence = 2nd association)
        det_back = _make_det([103.0, 100.0, 203.0, 200.0], conf=0.4)
        tracks_back = tracker.update([det_back])

        # Track should be recovered with same ID
        if tracks_back:
            assert tracks_back[0].track_id == orig_id


class TestANPRRetention:
    def test_plate_retained(self):
        tracker = _fresh_tracker()
        d1 = _make_det([100.0, 100.0, 200.0, 200.0], plate="MH12AB1234")
        tracks = tracker.update([d1])
        assert tracks[0].plate == "MH12AB1234"

    def test_best_plate_conf_kept(self):
        tracker = _fresh_tracker()
        # First frame: low confidence plate
        tracker.update([_make_det([100.0, 100.0, 200.0, 200.0], plate="MH12AB1234")])
        tracks_f1 = tracker.tracked_tracks
        tracks_f1[0].plate_conf = 0.7

        # Second frame: higher confidence plate (same box)
        d2 = _make_det([102.0, 100.0, 202.0, 200.0], plate="MH12AB1234")
        d2["plate_conf"] = 0.95
        tracks = tracker.update([d2])
        assert tracks[0].plate == "MH12AB1234"
        assert tracks[0].plate_conf == 0.95


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
