"""
tracking_module/pipeline/engine.py

Main orchestration loop for the CityTrack tracking module.

Manages the full per-frame pipeline for all cameras:
  1. Per-camera BoT-SORT tracking
  2. ReID embedding extraction (batch)
  3. Cross-camera vehicle matching
  4. Global trajectory building
  5. MongoDB flush
  6. OpenCV visualisation

Usage::
    from pipeline.engine import TrackingEngine
    engine = TrackingEngine.from_config("config/settings.yaml")
    engine.run(camera_sources={"cam_01": frames_cam_01, ...})
"""

from __future__ import annotations

import logging
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Callable, Optional

import cv2
import numpy as np
import yaml

from core.botsort_tracker import BotSortTracker, Track
from core.reid_extractor import ReIDExtractor
from core.vehicle_matcher import VehicleMatcher
from core.trajectory_builder import TrajectoryBuilder
from db.mongo_client import TrackingMongoClient
from visualizer.camera_view import render_camera_frame
from visualizer.map_view import MapView

log = logging.getLogger(__name__)


class TrackingEngine:
    """
    Orchestrates the full multi-camera tracking pipeline.

    Parameters
    ----------
    camera_ids       : List of camera identifiers.
    botsort_cfg      : BotSortTracker kwargs (applied to all cameras).
    reid_cfg         : ReIDExtractor kwargs.
    matcher_cfg      : VehicleMatcher kwargs.
    trajectory_cfg   : TrajectoryBuilder kwargs.
    camera_graph_cfg : Camera topology dict.
    mongo_cfg        : MongoDB connection kwargs (or None to disable).
    vis_cfg          : Visualiser config dict.
    """

    def __init__(
        self,
        camera_ids: list[str],
        botsort_cfg: dict,
        reid_cfg: dict,
        matcher_cfg: dict,
        trajectory_cfg: dict,
        camera_graph_cfg: dict,
        mongo_cfg: Optional[dict] = None,
        vis_cfg: Optional[dict] = None,
    ):
        # ---- Per-camera BoT-SORT trackers ------------------------- #
        self.trackers: dict[str, BotSortTracker] = {
            cam_id: BotSortTracker(camera_id=cam_id, **botsort_cfg)
            for cam_id in camera_ids
        }

        # ---- ReID extractor --------------------------------------- #
        self.reid = ReIDExtractor(**reid_cfg)

        # ---- Cross-camera matcher --------------------------------- #
        self.matcher = VehicleMatcher(
            camera_graph_config=camera_graph_cfg, **matcher_cfg
        )

        # ---- Trajectory builder ----------------------------------- #
        self.trajectory_builder = TrajectoryBuilder(**trajectory_cfg)

        # ---- MongoDB client --------------------------------------- #
        self.mongo: Optional[TrackingMongoClient] = None
        if mongo_cfg:
            self.mongo = TrackingMongoClient(**mongo_cfg)
            connected = self.mongo.connect()
            if not connected:
                log.warning("[Engine] MongoDB not available — running without persistence")
                self.mongo = None

        # ---- Visualiser ------------------------------------------ #
        self.vis_cfg = vis_cfg or {}
        self.map_view = MapView(
            camera_graph_config=camera_graph_cfg,
            canvas_size=tuple(self.vis_cfg.get("map_canvas_size", [800, 800])),
            camera_node_radius=self.vis_cfg.get("camera_node_radius", 15),
        )
        self.show_vis = True

        # State
        self.frame_count = 0
        self._fps_history: list[float] = []

    # ---------------------------------------------------------------- #
    #  Factory method
    # ---------------------------------------------------------------- #

    @classmethod
    def from_config(cls, config_path: str) -> "TrackingEngine":
        """Load engine from a settings.yaml file."""
        with open(config_path) as f:
            cfg = yaml.safe_load(f)

        camera_ids = list(cfg["camera_graph"].keys())
        botsort_cfg = {k: v for k, v in cfg["botsort"].items() if k != "frame_rate"}
        botsort_cfg["frame_rate"] = cfg["botsort"].get("frame_rate", 30)

        reid_cfg = {
            "model_name": cfg["reid"]["model"],
            "weights": cfg["reid"]["weights"],
            "device": cfg["reid"]["device"],
            "input_size": tuple(cfg["reid"]["input_size"]),
            "embedding_dim": cfg["reid"]["embedding_dim"],
            "rolling_mean": cfg["reid"]["rolling_mean_window"],
        }

        matcher_cfg = {
            "reid_threshold": cfg["matcher"]["reid_threshold"],
            "plate_min_conf": cfg["matcher"]["plate_min_conf"],
            "reid_weight": cfg["matcher"]["reid_weight"],
            "plate_partial_weight": cfg["matcher"]["plate_partial_weight"],
            "temporal_weight": cfg["matcher"]["temporal_weight"],
            "min_combined_score": cfg["matcher"]["min_combined_score"],
            "global_id_prefix": cfg["trajectory"]["global_id_prefix"],
        }

        trajectory_cfg = {
            "timeout_seconds": cfg["trajectory"]["timeout_seconds"],
            "mongo_flush_interval": cfg["trajectory"]["mongo_flush_interval"],
            "max_trajectory_length": cfg["trajectory"]["max_trajectory_length"],
        }

        mongo_cfg = {
            "uri": cfg["mongodb"]["uri"],
            "database": cfg["mongodb"]["database"],
            "collections": cfg["mongodb"]["collections"],
        }

        return cls(
            camera_ids=camera_ids,
            botsort_cfg=botsort_cfg,
            reid_cfg=reid_cfg,
            matcher_cfg=matcher_cfg,
            trajectory_cfg=trajectory_cfg,
            camera_graph_cfg=cfg["camera_graph"],
            mongo_cfg=mongo_cfg,
            vis_cfg=cfg.get("visualizer", {}),
        )

    # ---------------------------------------------------------------- #
    #  Main pipeline step
    # ---------------------------------------------------------------- #

    def step(
        self,
        frame_batch: dict[str, dict],
        frame_id: Optional[int] = None,
        timestamp: Optional[float] = None,
    ) -> dict:
        """
        Process one frame from each camera.

        Parameters
        ----------
        frame_batch : {camera_id: FrameDetection}
            FrameDetection = {
              'frame': np.ndarray,       # BGR
              'detections': [
                {'bbox', 'confidence', 'class', 'plate', 'plate_conf'}
              ],
              'frame_id': int,           # optional
              'timestamp': float,        # optional
            }
        frame_id    : Global frame counter (auto-increments if None).
        timestamp   : Override timestamp (epoch seconds).

        Returns
        -------
        {
          'tracks'       : {cam_id: [Track, ...]},
          'global_id_map': {(cam_id, track_id): global_id},
          'map_state'    : {...},
          'stats'        : {...},
        }
        """
        t_start = time.perf_counter()
        ts = timestamp or time.time()
        fid = frame_id if frame_id is not None else self.frame_count
        self.frame_count += 1

        # ---- Step 1: Per-camera BoT-SORT (parallel) --------------- #
        all_tracks_per_cam: dict[str, list[Track]] = {}

        def _track_camera(cam_id: str) -> tuple[str, list[Track]]:
            data = frame_batch.get(cam_id)
            if data is None:
                return cam_id, []
            tracker = self.trackers[cam_id]
            tracks = tracker.update(
                detections=data.get("detections", []),
                frame=data.get("frame"),
                timestamp=ts,
            )
            return cam_id, tracks

        with ThreadPoolExecutor(max_workers=len(self.trackers)) as pool:
            futures = {pool.submit(_track_camera, cid): cid for cid in self.trackers}
            for future in as_completed(futures):
                cam_id, tracks = future.result()
                all_tracks_per_cam[cam_id] = tracks

        all_tracks_flat = [
            t for tracks in all_tracks_per_cam.values() for t in tracks
        ]

        # ---- Step 2: Batch ReID embedding extraction -------------- #
        reid_inputs = []
        for cam_id, tracks in all_tracks_per_cam.items():
            frame_data = frame_batch.get(cam_id)
            if frame_data is None:
                continue
            frame = frame_data.get("frame")
            if frame is None:
                continue
            for track in tracks:
                reid_inputs.append({
                    "frame": frame,
                    "bbox": track.bbox.tolist(),
                    "camera_id": cam_id,
                    "track_id": track.track_id,
                })

        emb_map = self.reid.extract_batch(reid_inputs)

        # Attach embeddings back to tracks
        for track in all_tracks_flat:
            key = (track.camera_id, track.track_id)
            if key in emb_map:
                track.reid_embedding = emb_map[key]

        # ---- Step 3: Cross-camera matching ------------------------ #
        global_id_map = self.matcher.match(all_tracks_flat, timestamp=ts)

        # ---- Step 4: Trajectory building -------------------------- #
        self.trajectory_builder.update(
            tracks=all_tracks_flat,
            global_id_map=global_id_map,
            frame_id=fid,
            timestamp=ts,
        )

        # Expire old fingerprints periodically
        if self.frame_count % 300 == 0:
            self.matcher.expire_old_fingerprints(max_age_seconds=300)

        # ---- Step 5: MongoDB flush -------------------------------- #
        if self.mongo:
            pending = self.trajectory_builder.get_pending_writes()
            if pending:
                self.mongo.flush(pending)

        # ---- Step 6: Visualise ------------------------------------ #
        if self.show_vis:
            self._render(frame_batch, all_tracks_per_cam, global_id_map, fid, t_start)

        t_end = time.perf_counter()
        elapsed = t_end - t_start
        self._fps_history.append(1.0 / elapsed if elapsed > 0 else 0)
        if len(self._fps_history) > 30:
            self._fps_history.pop(0)

        return {
            "tracks": all_tracks_per_cam,
            "global_id_map": global_id_map,
            "map_state": self.trajectory_builder.get_map_state(),
            "stats": self.trajectory_builder.stats(),
        }

    # ---------------------------------------------------------------- #
    #  Visualisation
    # ---------------------------------------------------------------- #

    def _render(
        self,
        frame_batch: dict,
        all_tracks_per_cam: dict,
        global_id_map: dict,
        frame_id: int,
        t_start: float,
    ) -> None:
        fps = float(np.mean(self._fps_history)) if self._fps_history else 0

        # Camera windows
        for cam_id, tracks in all_tracks_per_cam.items():
            data = frame_batch.get(cam_id)
            if data is None or data.get("frame") is None:
                continue
            frame = data["frame"].copy()
            render_camera_frame(
                frame=frame,
                tracks=tracks,
                global_id_map=global_id_map,
                camera_id=cam_id,
                frame_id=frame_id,
                fps=fps,
                tail_length=self.vis_cfg.get("track_tail_length", 20),
                font_scale=self.vis_cfg.get("font_scale", 0.5),
            )
            cv2.imshow(f"CityTrack | {cam_id}", frame)

        # Map window
        track_counts = {cam_id: len(tracks) for cam_id, tracks in all_tracks_per_cam.items()}
        self.map_view.update_track_counts(track_counts)
        map_canvas = self.map_view.render(self.trajectory_builder.get_map_state())
        cv2.imshow("CityTrack | Global Map", map_canvas)

        # Press 'q' to quit
        if cv2.waitKey(1) & 0xFF == ord("q"):
            self.show_vis = False
            cv2.destroyAllWindows()

    # ---------------------------------------------------------------- #
    #  Run loop (for demo / simulation)
    # ---------------------------------------------------------------- #

    def run(
        self,
        frame_generator: Callable[[], Optional[dict[str, dict]]],
        max_frames: Optional[int] = None,
    ) -> None:
        """
        Run the pipeline using a frame generator.

        Parameters
        ----------
        frame_generator : Callable that returns frame_batch dict or None to stop.
        max_frames      : Optional stop after N frames.
        """
        log.info("[Engine] Starting pipeline loop")
        try:
            while True:
                frame_batch = frame_generator()
                if frame_batch is None:
                    log.info("[Engine] Frame generator exhausted. Stopping.")
                    break

                result = self.step(frame_batch)

                if max_frames and self.frame_count >= max_frames:
                    break

        except KeyboardInterrupt:
            log.info("[Engine] Interrupted by user")
        finally:
            self._shutdown()

    def _shutdown(self) -> None:
        """Flush remaining data and close resources."""
        log.info("[Engine] Shutting down...")
        if self.mongo:
            remaining = self.trajectory_builder.force_flush_all()
            self.mongo.flush(remaining)
            self.mongo.disconnect()
        cv2.destroyAllWindows()
        log.info("[Engine] Shutdown complete")
        stats = self.trajectory_builder.stats()
        log.info(f"[Engine] Final stats: {stats}")
