"""
tracking_module/core/vehicle_matcher.py

Cross-camera vehicle matching engine.
Links local per-camera Track objects to global vehicle identities
using a three-tier hybrid strategy:
  Tier 1 - Exact ANPR plate match
  Tier 2 - Fuzzy plate match (Levenshtein <= 1)
  Tier 3 - ReID cosine similarity + spatiotemporal gate
"""

from __future__ import annotations

import logging
import time
from dataclasses import dataclass, field
from typing import Optional

import numpy as np

from .reid_extractor import cosine_distance

log = logging.getLogger(__name__)


def _levenshtein(s1: str, s2: str) -> int:
    if len(s1) < len(s2):
        return _levenshtein(s2, s1)
    if len(s2) == 0:
        return len(s1)
    prev = list(range(len(s2) + 1))
    for i, c1 in enumerate(s1):
        curr = [i + 1]
        for j, c2 in enumerate(s2):
            ins = prev[j + 1] + 1
            del_ = curr[j] + 1
            sub = prev[j] + (c1 != c2)
            curr.append(min(ins, del_, sub))
        prev = curr
    return prev[-1]


def _normalise_plate(plate):
    if plate is None:
        return None
    return plate.upper().replace(" ", "").replace("-", "")


@dataclass
class CameraEdge:
    from_camera: str
    to_camera: str
    min_travel_time: float
    max_travel_time: float


class CameraGraph:
    def __init__(self, graph_config: dict):
        self._edges = {}
        for cam_id, cam_data in graph_config.items():
            neighbors = cam_data.get("neighbors", {})
            for nbr_id, edge_data in neighbors.items():
                self._edges[(cam_id, nbr_id)] = CameraEdge(
                    from_camera=cam_id,
                    to_camera=nbr_id,
                    min_travel_time=edge_data["min_travel_time"],
                    max_travel_time=edge_data["max_travel_time"],
                )

    def get_edge(self, from_cam, to_cam):
        return self._edges.get((from_cam, to_cam)) or self._edges.get((to_cam, from_cam))

    def is_temporally_plausible(self, from_cam, to_cam, elapsed_seconds) -> bool:
        if from_cam == to_cam:
            return True
        edge = self.get_edge(from_cam, to_cam)
        if edge is None:
            return True
        return edge.min_travel_time <= elapsed_seconds <= edge.max_travel_time

    def temporal_plausibility_score(self, from_cam, to_cam, elapsed_seconds) -> float:
        if from_cam == to_cam:
            return 1.0
        edge = self.get_edge(from_cam, to_cam)
        if edge is None:
            return 0.5
        mn, mx = edge.min_travel_time, edge.max_travel_time
        if elapsed_seconds < mn or elapsed_seconds > mx:
            return 0.0
        midpoint = (mn + mx) / 2
        half_range = (mx - mn) / 2
        if half_range == 0:
            return 1.0
        return 1.0 - abs(elapsed_seconds - midpoint) / half_range


@dataclass
class VehicleFingerprint:
    global_id: str
    plate: Optional[str] = None
    plate_conf: float = 0.0
    mean_embedding: Optional[np.ndarray] = None
    embedding_count: int = 0
    last_camera: Optional[str] = None
    last_seen_ts: float = field(default_factory=time.time)
    vehicle_class: str = "car"

    def update_embedding(self, new_emb: np.ndarray) -> None:
        if self.mean_embedding is None:
            self.mean_embedding = new_emb.copy()
            self.embedding_count = 1
        else:
            n = self.embedding_count
            self.mean_embedding = (self.mean_embedding * n + new_emb) / (n + 1)
            norm = np.linalg.norm(self.mean_embedding)
            if norm > 0:
                self.mean_embedding /= norm
            self.embedding_count += 1

    def update_plate(self, plate, conf) -> None:
        plate_norm = _normalise_plate(plate)
        if plate_norm and conf and conf > self.plate_conf:
            self.plate = plate_norm
            self.plate_conf = conf


class VehicleMatcher:
    """
    Cross-camera vehicle identity matching engine.
    """

    def __init__(
        self,
        camera_graph_config: dict,
        reid_threshold: float = 0.4,
        plate_min_conf: float = 0.6,
        reid_weight: float = 0.5,
        plate_partial_weight: float = 0.3,
        temporal_weight: float = 0.2,
        min_combined_score: float = 0.5,
        global_id_prefix: str = "GV",
    ):
        self.camera_graph = CameraGraph(camera_graph_config)
        self.reid_threshold = reid_threshold
        self.plate_min_conf = plate_min_conf
        self.reid_weight = reid_weight
        self.plate_partial_weight = plate_partial_weight
        self.temporal_weight = temporal_weight
        self.min_combined_score = min_combined_score
        self.global_id_prefix = global_id_prefix

        self._fingerprints: dict = {}
        self._track_to_global: dict = {}
        self._id_counter = 0

    def match(self, tracks: list, timestamp=None) -> dict:
        ts = timestamp or time.time()
        result = {}
        for track in tracks:
            key = (track.camera_id, track.track_id)
            if key in self._track_to_global:
                gid = self._track_to_global[key]
                self._update_fingerprint(gid, track, ts)
                result[key] = gid
                continue
            gid = self._find_match(track, ts)
            if gid is None:
                gid = self._new_global_id()
                fp = VehicleFingerprint(global_id=gid, vehicle_class=track.class_name)
                self._fingerprints[gid] = fp
                log.debug(f"[Matcher] New global vehicle {gid} from {track.camera_id}::{track.track_id}")
            self._track_to_global[key] = gid
            self._update_fingerprint(gid, track, ts)
            result[key] = gid
        return result

    def get_fingerprint(self, global_id: str):
        return self._fingerprints.get(global_id)

    def get_all_global_ids(self) -> list:
        return list(self._fingerprints.keys())

    def expire_old_fingerprints(self, max_age_seconds: float = 300.0) -> None:
        now = time.time()
        expired = [gid for gid, fp in self._fingerprints.items() if now - fp.last_seen_ts > max_age_seconds]
        for gid in expired:
            del self._fingerprints[gid]
            self._track_to_global = {k: v for k, v in self._track_to_global.items() if v != gid}
        if expired:
            log.info(f"[Matcher] Expired {len(expired)} global vehicles")

    def _find_match(self, track, ts):
        track_plate = _normalise_plate(track.plate)
        best_gid = None
        best_score = -1.0
        for gid, fp in self._fingerprints.items():
            if fp.last_camera == track.camera_id:
                continue
            elapsed = ts - fp.last_seen_ts
            # Tier 1: Exact plate
            if (track_plate and fp.plate and track.plate_conf
                    and track.plate_conf >= self.plate_min_conf
                    and track_plate == fp.plate):
                if fp.last_camera and self.camera_graph.is_temporally_plausible(
                        fp.last_camera, track.camera_id, elapsed):
                    return gid
            # Tier 2: Fuzzy plate
            if (track_plate and fp.plate and track.plate_conf
                    and track.plate_conf >= self.plate_min_conf):
                lev = _levenshtein(track_plate, fp.plate)
                if lev <= 1:
                    if fp.last_camera and self.camera_graph.is_temporally_plausible(
                            fp.last_camera, track.camera_id, elapsed):
                        return gid
            # Tier 3: Combined score
            score = self._combined_score(track, fp, elapsed)
            if score > best_score:
                best_score = score
                best_gid = gid
        if best_gid and best_score >= self.min_combined_score:
            return best_gid
        return None

    def _combined_score(self, track, fp, elapsed_seconds) -> float:
        reid_sim = 0.0
        if track.reid_embedding is not None and fp.mean_embedding is not None:
            cos_dist = cosine_distance(track.reid_embedding, fp.mean_embedding)
            if cos_dist > self.reid_threshold:
                return 0.0
            reid_sim = 1.0 - (cos_dist / self.reid_threshold)
        plate_sim = 0.0
        t_plate = _normalise_plate(track.plate)
        f_plate = fp.plate
        if t_plate and f_plate:
            max_len = max(len(t_plate), len(f_plate))
            if max_len > 0:
                lev = _levenshtein(t_plate, f_plate)
                plate_sim = max(0.0, 1.0 - lev / max_len)
        temporal_score = 0.5
        if fp.last_camera:
            temporal_score = self.camera_graph.temporal_plausibility_score(
                fp.last_camera, track.camera_id, elapsed_seconds)
        score = (self.reid_weight * reid_sim
                 + self.plate_partial_weight * plate_sim
                 + self.temporal_weight * temporal_score)
        return float(score)

    def _update_fingerprint(self, global_id, track, ts) -> None:
        fp = self._fingerprints[global_id]
        if track.reid_embedding is not None:
            fp.update_embedding(track.reid_embedding)
        fp.update_plate(track.plate, track.plate_conf)
        fp.last_camera = track.camera_id
        fp.last_seen_ts = ts
        fp.vehicle_class = track.class_name

    def _new_global_id(self) -> str:
        self._id_counter += 1
        return f"{self.global_id_prefix}-{self._id_counter:05d}"
