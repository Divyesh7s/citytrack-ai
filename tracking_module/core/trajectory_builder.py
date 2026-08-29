"""
tracking_module/core/trajectory_builder.py

Global trajectory reconstruction.
Maintains in-memory registry of global vehicle trajectories and
merges per-camera tracklet data into stitched city-wide routes.
"""

from __future__ import annotations

import logging
import time
from dataclasses import dataclass, field
from typing import Optional

import numpy as np

log = logging.getLogger(__name__)


@dataclass
class TrajectoryWaypoint:
    camera_id: str
    timestamp: float
    frame_id: int
    bbox: list
    centroid: tuple
    local_track_id: int
    plate: Optional[str] = None
    confidence: float = 0.0
    vehicle_class: str = "car"

    def to_dict(self) -> dict:
        return {
            "camera_id": self.camera_id,
            "timestamp": self.timestamp,
            "frame_id": self.frame_id,
            "bbox": self.bbox,
            "centroid": list(self.centroid),
            "local_track_id": self.local_track_id,
            "plate": self.plate,
            "confidence": round(self.confidence, 4),
            "vehicle_class": self.vehicle_class,
        }


@dataclass
class GlobalTrajectory:
    global_vehicle_id: str
    plate: Optional[str] = None
    vehicle_class: str = "car"
    waypoints: list = field(default_factory=list)
    cameras_visited: list = field(default_factory=list)
    created_at: float = field(default_factory=time.time)
    updated_at: float = field(default_factory=time.time)
    is_active: bool = True
    is_dirty: bool = True

    @property
    def last_seen(self):
        if not self.waypoints:
            return None
        wp = self.waypoints[-1]
        return {"camera_id": wp.camera_id, "timestamp": wp.timestamp}

    @property
    def duration_seconds(self) -> float:
        if len(self.waypoints) < 2:
            return 0.0
        return self.waypoints[-1].timestamp - self.waypoints[0].timestamp

    @property
    def num_cameras(self) -> int:
        return len(self.cameras_visited)

    def add_waypoint(self, wp: TrajectoryWaypoint) -> None:
        self.waypoints.append(wp)
        if wp.camera_id not in self.cameras_visited:
            self.cameras_visited.append(wp.camera_id)
        self.updated_at = wp.timestamp
        self.is_dirty = True
        if wp.plate and (self.plate is None or wp.confidence > 0.8):
            self.plate = wp.plate

    def trim(self, max_length: int = 1000) -> None:
        if len(self.waypoints) > max_length:
            self.waypoints = self.waypoints[-max_length:]

    def to_dict(self) -> dict:
        return {
            "global_vehicle_id": self.global_vehicle_id,
            "plate": self.plate,
            "vehicle_class": self.vehicle_class,
            "trajectory": [wp.to_dict() for wp in self.waypoints],
            "cameras_visited": self.cameras_visited,
            "last_seen": self.last_seen,
            "num_waypoints": len(self.waypoints),
            "duration_seconds": round(self.duration_seconds, 2),
            "is_active": self.is_active,
            "created_at": self.created_at,
            "updated_at": self.updated_at,
        }


class TrajectoryBuilder:
    """
    Builds and maintains global vehicle trajectories.
    """

    def __init__(
        self,
        timeout_seconds: float = 300.0,
        mongo_flush_interval: int = 30,
        max_trajectory_length: int = 1000,
    ):
        self.timeout_seconds = timeout_seconds
        self.mongo_flush_interval = mongo_flush_interval
        self.max_trajectory_length = max_trajectory_length
        self._trajectories: dict = {}
        self._update_count = 0
        self._pending_writes: list = []

    def update(self, tracks: list, global_id_map: dict, frame_id: int, timestamp=None) -> None:
        ts = timestamp or time.time()
        self._update_count += 1
        for track in tracks:
            key = (track.camera_id, track.track_id)
            gid = global_id_map.get(key)
            if gid is None:
                continue
            if gid not in self._trajectories:
                self._trajectories[gid] = GlobalTrajectory(
                    global_vehicle_id=gid,
                    vehicle_class=track.class_name,
                    created_at=ts,
                )
            traj = self._trajectories[gid]
            cx = (track.bbox[0] + track.bbox[2]) / 2
            cy = (track.bbox[1] + track.bbox[3]) / 2
            wp = TrajectoryWaypoint(
                camera_id=track.camera_id,
                timestamp=ts,
                frame_id=frame_id,
                bbox=track.bbox.tolist(),
                centroid=(float(cx), float(cy)),
                local_track_id=track.track_id,
                plate=track.plate,
                confidence=track.score,
                vehicle_class=track.class_name,
            )
            traj.add_waypoint(wp)
            traj.trim(self.max_trajectory_length)
        self._expire_trajectories(ts)
        if self._update_count % self.mongo_flush_interval == 0:
            self._collect_pending_writes()

    def get_pending_writes(self) -> list:
        writes = list(self._pending_writes)
        self._pending_writes.clear()
        for traj in writes:
            traj.is_dirty = False
        return writes

    def force_flush_all(self) -> list:
        all_trajs = list(self._trajectories.values())
        self._pending_writes.clear()
        return all_trajs

    def get_trajectory(self, global_id: str):
        return self._trajectories.get(global_id)

    def get_active_trajectories(self) -> list:
        return [t for t in self._trajectories.values() if t.is_active]

    def get_all_trajectories(self) -> list:
        return list(self._trajectories.values())

    def get_map_state(self) -> dict:
        state = {}
        for gid, traj in self._trajectories.items():
            recent_wps = traj.waypoints[-10:]
            state[gid] = {
                "plate": traj.plate,
                "class": traj.vehicle_class,
                "cameras_visited": traj.cameras_visited,
                "waypoints": [
                    (wp.camera_id, wp.centroid[0], wp.centroid[1], wp.timestamp)
                    for wp in recent_wps
                ],
                "is_active": traj.is_active,
                "num_cameras": traj.num_cameras,
            }
        return state

    def stats(self) -> dict:
        active = sum(1 for t in self._trajectories.values() if t.is_active)
        multi_cam = sum(1 for t in self._trajectories.values() if t.num_cameras > 1)
        return {
            "total_vehicles": len(self._trajectories),
            "active_vehicles": active,
            "multi_camera_trajectories": multi_cam,
            "pending_writes": len(self._pending_writes),
        }

    def _expire_trajectories(self, now: float) -> None:
        for traj in self._trajectories.values():
            if not traj.is_active:
                continue
            if traj.last_seen and (now - traj.last_seen["timestamp"]) > self.timeout_seconds:
                traj.is_active = False
                traj.is_dirty = True
                log.info(f"[Trajectory] {traj.global_vehicle_id} marked inactive")

    def _collect_pending_writes(self) -> None:
        for traj in self._trajectories.values():
            if traj.is_dirty and traj not in self._pending_writes:
                self._pending_writes.append(traj)
