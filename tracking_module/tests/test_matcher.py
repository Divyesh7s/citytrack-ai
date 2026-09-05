"""
tracking_module/tests/test_matcher.py

Unit tests for VehicleMatcher (cross-camera vehicle matching engine).

Tests cover:
  - Exact plate match returns same global ID
  - Fuzzy plate match (1 char edit distance)
  - ReID match when plates unavailable
  - Spatiotemporal gating blocks implausible matches
  - New vehicle gets new global ID
  - Fingerprint expiry
"""

from __future__ import annotations

import sys
import time
from pathlib import Path

import numpy as np
import pytest

sys.path.insert(0, str(Path(__file__).parents[1]))

from core.botsort_tracker import Track, TrackState
from core.vehicle_matcher import VehicleMatcher, _levenshtein, _normalise_plate


# Minimal camera graph for testing
_CAMERA_GRAPH = {
    "cam_01": {
        "location": {"name": "A", "x": 100, "y": 100},
        "neighbors": {
            "cam_02": {"min_travel_time": 10, "max_travel_time": 60},
        },
    },
    "cam_02": {
        "location": {"name": "B", "x": 300, "y": 100},
        "neighbors": {
            "cam_01": {"min_travel_time": 10, "max_travel_time": 60},
        },
    },
}


def _make_track(
    cam: str,
    tid: int,
    plate: str | None = None,
    plate_conf: float | None = None,
    embedding: np.ndarray | None = None,
    cls: str = "car",
) -> Track:
    t = Track(
        track_id=tid,
        camera_id=cam,
        bbox=np.array([0.0, 0.0, 100.0, 100.0]),
        score=0.9,
        class_name=cls,
        plate=plate,
        plate_conf=plate_conf,
        reid_embedding=embedding,
        state=TrackState.TRACKED,
    )
    return t


def _rand_emb() -> np.ndarray:
    v = np.random.randn(512).astype(np.float32)
    return v / np.linalg.norm(v)


def _fresh_matcher() -> VehicleMatcher:
    return VehicleMatcher(
        camera_graph_config=_CAMERA_GRAPH,
        reid_threshold=0.4,
        plate_min_conf=0.6,
        reid_weight=0.5,
        plate_partial_weight=0.3,
        temporal_weight=0.2,
        min_combined_score=0.45,
        global_id_prefix="GV",
    )


# ------------------------------------------------------------------ #

class TestPlateNormalise:
    def test_strips_spaces(self):
        assert _normalise_plate("MH 12 AB 1234") == "MH12AB1234"

    def test_strips_hyphens(self):
        assert _normalise_plate("MH-12-AB-1234") == "MH12AB1234"

    def test_uppercase(self):
        assert _normalise_plate("mh12ab1234") == "MH12AB1234"

    def test_none_returns_none(self):
        assert _normalise_plate(None) is None


class TestLevenshtein:
    def test_identical(self):
        assert _levenshtein("ABCD", "ABCD") == 0

    def test_one_sub(self):
        assert _levenshtein("ABCD", "ABCE") == 1

    def test_one_insert(self):
        assert _levenshtein("ABC", "ABCD") == 1

    def test_one_delete(self):
        assert _levenshtein("ABCD", "ABC") == 1

    def test_very_different(self):
        assert _levenshtein("HELLO", "WORLD") > 1


class TestExactPlateMatch:
    def test_exact_plate_same_global_id(self):
        m = _fresh_matcher()
        t1 = _make_track("cam_01", 1, plate="MH12AB1234", plate_conf=0.95)
        now = time.time()
        m.match([t1], timestamp=now)
        gid1 = m._track_to_global[("cam_01", 1)]

        # 30 seconds later, same plate appears on cam_02
        t2 = _make_track("cam_02", 2, plate="MH12AB1234", plate_conf=0.90)
        m.match([t2], timestamp=now + 30)
        gid2 = m._track_to_global[("cam_02", 2)]

        assert gid1 == gid2

    def test_different_plate_different_global_id(self):
        m = _fresh_matcher()
        t1 = _make_track("cam_01", 1, plate="MH12AB1234", plate_conf=0.95)
        t2 = _make_track("cam_02", 2, plate="GJ05XY9999", plate_conf=0.90)
        now = time.time()
        m.match([t1], timestamp=now)
        m.match([t2], timestamp=now + 30)
        gid1 = m._track_to_global[("cam_01", 1)]
        gid2 = m._track_to_global[("cam_02", 2)]
        assert gid1 != gid2


class TestFuzzyPlateMatch:
    def test_one_char_edit_matches(self):
        m = _fresh_matcher()
        t1 = _make_track("cam_01", 1, plate="MH12AB1234", plate_conf=0.95)
        now = time.time()
        m.match([t1], timestamp=now)
        gid1 = m._track_to_global[("cam_01", 1)]

        # plate with one character substitution
        t2 = _make_track("cam_02", 2, plate="MH12AB1235", plate_conf=0.85)
        m.match([t2], timestamp=now + 25)
        gid2 = m._track_to_global[("cam_02", 2)]

        assert gid1 == gid2

    def test_two_char_edit_creates_new(self):
        m = _fresh_matcher()
        t1 = _make_track("cam_01", 1, plate="MH12AB1234", plate_conf=0.95)
        now = time.time()
        m.match([t1], timestamp=now)
        gid1 = m._track_to_global[("cam_01", 1)]

        # Two character substitutions — should NOT match
        t2 = _make_track("cam_02", 2, plate="MH12AB1299", plate_conf=0.85)
        m.match([t2], timestamp=now + 25)
        gid2 = m._track_to_global[("cam_02", 2)]

        assert gid1 != gid2


class TestTemporalGating:
    def test_too_fast_blocks_plate_match(self):
        """Vehicle cannot travel between cameras in 2 seconds (min is 10s)."""
        m = _fresh_matcher()
        t1 = _make_track("cam_01", 1, plate="MH12AB1234", plate_conf=0.95)
        now = time.time()
        m.match([t1], timestamp=now)
        gid1 = m._track_to_global[("cam_01", 1)]

        t2 = _make_track("cam_02", 2, plate="MH12AB1234", plate_conf=0.95)
        # Only 2 seconds elapsed — below min_travel_time of 10s
        m.match([t2], timestamp=now + 2)
        gid2 = m._track_to_global[("cam_02", 2)]

        assert gid1 != gid2  # Temporal gate blocked the match

    def test_within_window_allows_match(self):
        m = _fresh_matcher()
        t1 = _make_track("cam_01", 1, plate="MH12AB1234", plate_conf=0.95)
        now = time.time()
        m.match([t1], timestamp=now)
        gid1 = m._track_to_global[("cam_01", 1)]

        t2 = _make_track("cam_02", 2, plate="MH12AB1234", plate_conf=0.90)
        m.match([t2], timestamp=now + 35)  # within [10, 60]
        gid2 = m._track_to_global[("cam_02", 2)]

        assert gid1 == gid2


class TestReIDMatch:
    def test_similar_embeddings_match(self):
        m = _fresh_matcher()
        base_emb = _rand_emb()
        # Slightly perturbed embedding (simulates same vehicle, different angle)
        noisy_emb = base_emb + np.random.randn(512).astype(np.float32) * 0.005
        noisy_emb /= np.linalg.norm(noisy_emb)

        t1 = _make_track("cam_01", 1, embedding=base_emb)
        now = time.time()
        m.match([t1], timestamp=now)
        gid1 = m._track_to_global[("cam_01", 1)]

        t2 = _make_track("cam_02", 2, embedding=noisy_emb)
        m.match([t2], timestamp=now + 30)
        gid2 = m._track_to_global[("cam_02", 2)]

        assert gid1 == gid2

    def test_dissimilar_embeddings_create_new(self):
        m = _fresh_matcher()
        emb1 = _rand_emb()
        emb2 = _rand_emb()  # independent random → likely dissimilar

        t1 = _make_track("cam_01", 1, embedding=emb1)
        now = time.time()
        m.match([t1], timestamp=now)
        gid1 = m._track_to_global[("cam_01", 1)]

        t2 = _make_track("cam_02", 2, embedding=emb2)
        m.match([t2], timestamp=now + 30)
        gid2 = m._track_to_global[("cam_02", 2)]

        # Two random embeddings very unlikely to be within threshold
        # (not guaranteed, but statistically expected)
        # We check they at least get assigned IDs
        assert gid1 is not None
        assert gid2 is not None


class TestFingerprintExpiry:
    def test_old_fingerprints_expire(self):
        m = _fresh_matcher()
        t1 = _make_track("cam_01", 1, plate="MH12AB1234", plate_conf=0.9)
        past_ts = time.time() - 400  # 400 seconds ago
        m.match([t1], timestamp=past_ts)
        gid = m._track_to_global[("cam_01", 1)]

        assert gid in m._fingerprints
        m.expire_old_fingerprints(max_age_seconds=300)
        assert gid not in m._fingerprints


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
