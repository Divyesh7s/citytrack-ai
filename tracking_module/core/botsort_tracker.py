"""
tracking_module/core/botsort_tracker.py

BoT-SORT (Bag of Tricks SORT) — single-camera vehicle tracker.

One instance of BotSortTracker is created per camera. It receives
raw detection dicts per frame and returns a list of Track objects
with stable local track IDs.

Algorithm steps per frame:
  1. Predict: Kalman filter advances all existing track states.
  2. CMC     : Camera Motion Compensation warps predictions.
  3. Associate (high conf)  : IoU + appearance cosine distance (Hungarian).
  4. Associate (low conf)   : IoU only for unmatched tracks.
  5. Update matched tracks, create new tracks for unmatched detections.
  6. Remove tracks lost for > track_buffer frames.
"""

from __future__ import annotations

import time
from dataclasses import dataclass, field
from typing import Optional

import numpy as np
from scipy.optimize import linear_sum_assignment

from .kalman_utils import KalmanBoxTracker, SparseOptFlowCMC, apply_warp_to_tracks


class TrackState:
    NEW = "new"
    TRACKED = "tracked"
    LOST = "lost"
    REMOVED = "removed"


@dataclass
class Track:
    """
    Represents a single tracked vehicle within one camera's view.
    """
    track_id: int
    camera_id: str
    bbox: np.ndarray
    score: float
    class_name: str
    plate: Optional[str] = None
    plate_conf: Optional[float] = None
    reid_embedding: Optional[np.ndarray] = None
    state: str = TrackState.NEW
    age: int = 0
    hits: int = 1
    time_since_update: int = 0
    created_at: float = field(default_factory=time.time)
    last_seen: float = field(default_factory=time.time)
    centroid_history: list = field(default_factory=list)
    _kf: Optional[object] = field(default=None, repr=False)

    def centroid(self):
        cx = (self.bbox[0] + self.bbox[2]) / 2
        cy = (self.bbox[1] + self.bbox[3]) / 2
        return cx, cy

    def to_dict(self):
        return {
            "track_id": self.track_id,
            "camera_id": self.camera_id,
            "bbox": self.bbox.tolist(),
            "score": round(float(self.score), 4),
            "class": self.class_name,
            "plate": self.plate,
            "plate_conf": round(float(self.plate_conf), 4) if self.plate_conf else None,
            "state": self.state,
            "hits": self.hits,
            "age": self.age,
        }


class BotSortTracker:
    """
    BoT-SORT multi-object tracker for a single camera.

    This tracker includes the ByteSort/ByteTrack pattern of splitting detections
    into high-confidence and low-confidence groups and re-associating the low
    confidence set after the high-confidence matches. That keeps small occlusions
    and short missed detections from dropping valid tracks.
    """

    _next_id: int = 1

    def __init__(
        self,
        camera_id: str,
        track_high_thresh: float = 0.6,
        track_low_thresh: float = 0.1,
        new_track_thresh: float = 0.7,
        track_buffer: int = 30,
        match_thresh: float = 0.8,
        proximity_thresh: float = 0.5,
        appearance_thresh: float = 0.25,
        frame_rate: int = 30,
        cmc_method: str = "sparseOptFlow",
        tracker_type: str = "botsort",
    ):
        self.camera_id = camera_id
        self.tracker_type = (tracker_type or "botsort").lower()
        self.track_high_thresh = track_high_thresh
        self.track_low_thresh = track_low_thresh
        self.new_track_thresh = new_track_thresh
        self.track_buffer = track_buffer
        self.match_thresh = match_thresh
        self.proximity_thresh = proximity_thresh
        self.appearance_thresh = appearance_thresh
        self.frame_rate = frame_rate
        self.max_time_lost = int(frame_rate / 30.0 * track_buffer)
        self.use_byte_sort = self.tracker_type in {"bytesort", "bytetrack", "byte_sort", "byte-track"}

        self.tracked_tracks: list = []
        self.lost_tracks: list = []
        self.removed_tracks: list = []
        self._last_pts: Optional[float] = None

        if cmc_method == "sparseOptFlow":
            self.cmc = SparseOptFlowCMC()
        else:
            self.cmc = None

        self.frame_count = 0

    def update(self, detections: list, frame=None, timestamp=None) -> list:
        """
        Main update step. Call once per frame.
        Returns list of confirmed Track objects.

        Drives timing from PTS timestamp when available, scaling Kalman filter
        steps by actual elapsed PTS delta rather than arrival time.
        """
        self.frame_count += 1
        ts = timestamp if timestamp is not None else time.time()

        # Compute PTS delta for Kalman prediction
        dt = 1.0
        if timestamp is not None and isinstance(timestamp, (int, float)):
            if self._last_pts is not None:
                pts_delta = timestamp - self._last_pts
                # DO — Expect a scene discontinuity / stream loop
                if pts_delta < -1.0:
                    # Stream looped back to start! Reset tracks on scene cut
                    self.tracked_tracks.clear()
                    self.lost_tracks.clear()
                    dt = 1.0
                elif 0.0 < pts_delta < 5.0:
                    # Normalize dt assuming standard frame interval ~ 1/frame_rate
                    dt = max(0.1, min(4.0, pts_delta * self.frame_rate))
            self._last_pts = timestamp

        high_dets, low_dets = self._split_detections(detections)

        all_tracks = self.tracked_tracks + self.lost_tracks
        for t in all_tracks:
            if t._kf is not None:
                pred_bbox = t._kf.predict(dt=dt)
                t.bbox = pred_bbox
                t.age += 1

        if self.cmc is not None and frame is not None:
            warp = self.cmc.apply(frame)
            tracked_bboxes = [t.bbox for t in self.tracked_tracks]
            warped = apply_warp_to_tracks(tracked_bboxes, warp)
            for t, wb in zip(self.tracked_tracks, warped):
                t.bbox = wb
                if t._kf is not None:
                    t._kf.x[:4] = KalmanBoxTracker._bbox_to_z(wb)

        matched_h, unmatched_tracks_h, unmatched_dets_h = self._associate(
            self.tracked_tracks, high_dets,
            iou_thresh=self.proximity_thresh,
            use_appearance=True,
        )

        for ti, di in matched_h:
            self._update_track(self.tracked_tracks[ti], high_dets[di], ts)

        unmatched_tracked = [self.tracked_tracks[i] for i in unmatched_tracks_h]

        second_pool = unmatched_tracked + self.lost_tracks
        matched_l, unmatched_tracks_l, unmatched_dets_l = self._associate(
            second_pool, low_dets,
            iou_thresh=0.5,
            use_appearance=False,
        )

        for ti, di in matched_l:
            self._update_track(second_pool[ti], low_dets[di], ts)

        for i in unmatched_tracks_l:
            track = second_pool[i]
            if track.state != TrackState.LOST:
                track.state = TrackState.LOST
            track.time_since_update += 1

        for i in unmatched_dets_h:
            det = high_dets[i]
            if det["confidence"] >= self.new_track_thresh:
                t = self._create_track(det, ts)
                self.tracked_tracks.append(t)

        for ti, _ in matched_l:
            t = second_pool[ti]
            if t.state == TrackState.LOST:
                t.state = TrackState.TRACKED
                self.tracked_tracks.append(t)

        # Rebuild tracked and lost lists based on their current states
        all_processed = list({id(t): t for t in self.tracked_tracks + self.lost_tracks + second_pool}.values())

        self.tracked_tracks = []
        self.lost_tracks = []

        for t in all_processed:
            if t.state == TrackState.TRACKED:
                self.tracked_tracks.append(t)
            elif t.state == TrackState.LOST:
                if t.time_since_update <= self.max_time_lost:
                    self.lost_tracks.append(t)
                else:
                    t.state = TrackState.REMOVED

        for t in self.tracked_tracks:
            t.centroid_history.append(t.centroid())

        return self.tracked_tracks

    def _split_detections(self, detections: list) -> tuple[list, list]:
        """Split detections into high/low confidence buckets for ByteSort matching."""
        high_dets = [d for d in detections if d.get("confidence", 0.0) >= self.track_high_thresh]
        low_dets = [d for d in detections if self.track_low_thresh <= d.get("confidence", 0.0) < self.track_high_thresh]
        if not self.use_byte_sort:
            return high_dets, low_dets
        return high_dets, low_dets

    def _associate(self, tracks, detections, iou_thresh, use_appearance):
        if not tracks or not detections:
            return [], list(range(len(tracks))), list(range(len(detections)))

        iou_matrix = self._iou_batch(
            [t.bbox for t in tracks],
            [d["bbox"] for d in detections],
        )
        cost_matrix = 1.0 - iou_matrix

        if use_appearance:
            for ti, track in enumerate(tracks):
                for di, det in enumerate(detections):
                    if track.reid_embedding is not None and det.get("reid_embedding") is not None:
                        cos_dist = 1.0 - float(np.dot(track.reid_embedding, det["reid_embedding"]))
                        cos_dist = max(0.0, cos_dist)
                        cost_matrix[ti, di] = 0.6 * cost_matrix[ti, di] + 0.4 * cos_dist

        gate = iou_matrix < iou_thresh
        cost_matrix[gate] = 1.0 + 1e-5

        row_ind, col_ind = linear_sum_assignment(cost_matrix)

        matched_pairs = []
        unmatched_tracks = list(range(len(tracks)))
        unmatched_dets = list(range(len(detections)))

        for ri, ci in zip(row_ind, col_ind):
            if cost_matrix[ri, ci] <= self.match_thresh:
                matched_pairs.append((ri, ci))
                if ri in unmatched_tracks:
                    unmatched_tracks.remove(ri)
                if ci in unmatched_dets:
                    unmatched_dets.remove(ci)

        return matched_pairs, unmatched_tracks, unmatched_dets

    @staticmethod
    def _iou_batch(bboxes_a, bboxes_b):
        iou = np.zeros((len(bboxes_a), len(bboxes_b)), dtype=np.float32)
        for i, a in enumerate(bboxes_a):
            for j, b in enumerate(bboxes_b):
                xi1 = max(a[0], b[0])
                yi1 = max(a[1], b[1])
                xi2 = min(a[2], b[2])
                yi2 = min(a[3], b[3])
                inter = max(0, xi2 - xi1) * max(0, yi2 - yi1)
                area_a = (a[2] - a[0]) * (a[3] - a[1])
                area_b = (b[2] - b[0]) * (b[3] - b[1])
                union = area_a + area_b - inter + 1e-6
                iou[i, j] = inter / union
        return iou

    def _create_track(self, det, ts):
        track_id = BotSortTracker._next_id
        BotSortTracker._next_id += 1
        bbox = np.array(det["bbox"], dtype=np.float32)
        kf = KalmanBoxTracker(bbox.tolist(), frame_rate=self.frame_rate)
        t = Track(
            track_id=track_id,
            camera_id=self.camera_id,
            bbox=bbox,
            score=det["confidence"],
            class_name=det.get("class", "car"),
            plate=det.get("plate"),
            plate_conf=det.get("plate_conf"),
            reid_embedding=det.get("reid_embedding"),
            state=TrackState.TRACKED,
            created_at=ts,
            last_seen=ts,
        )
        t._kf = kf
        return t

    def _update_track(self, track, det, ts):
        bbox = np.array(det["bbox"], dtype=np.float32)
        if track._kf is not None:
            track._kf.update(bbox.tolist())
            track.bbox = track._kf.get_state()
        else:
            track.bbox = bbox
        track.score = det["confidence"]
        track.class_name = det.get("class", track.class_name)
        track.state = TrackState.TRACKED
        track.time_since_update = 0
        track.hits += 1
        track.last_seen = ts
        new_plate = det.get("plate")
        new_conf = det.get("plate_conf")
        if new_plate and new_conf:
            if track.plate_conf is None or new_conf > track.plate_conf:
                track.plate = new_plate
                track.plate_conf = new_conf
        new_emb = det.get("reid_embedding")
        if new_emb is not None:
            track.reid_embedding = new_emb

    def get_all_tracks(self):
        return self.tracked_tracks + self.lost_tracks

    def reset(self):
        self.tracked_tracks.clear()
        self.lost_tracks.clear()
        self.removed_tracks.clear()
        self.frame_count = 0
        if self.cmc:
            self.cmc.reset()


class ByteSortTracker(BotSortTracker):
    """Explicit ByteSort/ByteTrack-style tracker alias.

    This is intentionally a thin subclass so the project can expose the
    ByteSort feature name in configuration and downstream code without
    changing the existing BoT-SORT logic.
    """

    def __init__(self, *args, **kwargs):
        kwargs.setdefault("tracker_type", "bytesort")
        super().__init__(*args, **kwargs)
