"""
tracking_module/visualizer/map_view.py

Top-down city-wide trajectory map renderer.

Draws a 800x800 canvas showing:
  - Camera nodes (circles) at configured positions
  - Active vehicle trajectories as coloured polylines between cameras
  - Live per-camera vehicle count
  - Global vehicle ID + plate text on trajectory lines
"""

from __future__ import annotations

from typing import Optional

import cv2
import numpy as np


_PALETTE = [
    (0, 255, 100),  (100, 200, 255), (255, 100, 200), (200, 255, 100),
    (100, 255, 200),(255, 200, 100), (200, 100, 255), (150, 255, 150),
    (255, 150, 150),(150, 150, 255), (255, 255, 100), (100, 255, 255),
    (255, 100, 100),(100, 100, 255), (200, 200, 200),
]


def _gid_color(gid: str) -> tuple[int, int, int]:
    """Deterministic colour from global vehicle ID string."""
    idx = hash(gid) % len(_PALETTE)
    return _PALETTE[idx]


class MapView:
    """
    Top-down trajectory map visualizer.

    Parameters
    ----------
    camera_graph_config : 'camera_graph' dict from settings.yaml.
    canvas_size         : (width, height) of the map canvas in pixels.
    camera_node_radius  : Radius of camera node circles.
    """

    def __init__(
        self,
        camera_graph_config: dict,
        canvas_size: tuple[int, int] = (800, 800),
        camera_node_radius: int = 15,
    ):
        self.canvas_size = canvas_size
        self.camera_node_radius = camera_node_radius

        # Extract camera positions from config
        self._cameras: dict[str, dict] = {}
        for cam_id, cam_data in camera_graph_config.items():
            loc = cam_data.get("location", {})
            self._cameras[cam_id] = {
                "name": loc.get("name", cam_id),
                "pos": (int(loc.get("x", 100)), int(loc.get("y", 100))),
            }

        # Active track count per camera (updated externally)
        self._track_counts: dict[str, int] = {}

    def update_track_counts(self, counts: dict[str, int]) -> None:
        """
        Update per-camera active track counts.
        counts: {camera_id: count}
        """
        self._track_counts = counts

    def render(self, map_state: dict) -> np.ndarray:
        """
        Render the trajectory map.

        Parameters
        ----------
        map_state : From TrajectoryBuilder.get_map_state().
            {
              global_id: {
                'plate': str,
                'cameras_visited': [str,...],
                'waypoints': [(cam_id, cx, cy, ts), ...],
                'is_active': bool,
              }
            }

        Returns
        -------
        BGR image (canvas_size).
        """
        W, H = self.canvas_size
        canvas = np.zeros((H, W, 3), dtype=np.uint8)
        canvas[:] = (20, 20, 30)  # Dark background

        # ---- Draw title -------------------------------------------- #
        cv2.putText(
            canvas, "CityTrack — Global Trajectory Map",
            (10, 25), cv2.FONT_HERSHEY_SIMPLEX, 0.65,
            (200, 200, 200), 1, cv2.LINE_AA,
        )

        # ---- Draw vehicle trajectories between cameras ------------- #
        for gid, traj_data in map_state.items():
            if not traj_data["is_active"]:
                continue

            color = _gid_color(gid)
            cam_seq = traj_data["cameras_visited"]

            # Draw edges between sequentially visited cameras
            for i in range(1, len(cam_seq)):
                c1 = self._cameras.get(cam_seq[i - 1])
                c2 = self._cameras.get(cam_seq[i])
                if c1 and c2:
                    pt1 = c1["pos"]
                    pt2 = c2["pos"]
                    cv2.arrowedLine(
                        canvas, pt1, pt2, color, 2,
                        tipLength=0.15, line_type=cv2.LINE_AA,
                    )
                    # Label at midpoint
                    mid = ((pt1[0] + pt2[0]) // 2, (pt1[1] + pt2[1]) // 2)
                    label = gid
                    if traj_data.get("plate"):
                        label += f" [{traj_data['plate']}]"
                    cv2.putText(
                        canvas, label, (mid[0] - 20, mid[1] - 5),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.38,
                        color, 1, cv2.LINE_AA,
                    )

        # ---- Draw camera nodes ------------------------------------- #
        for cam_id, cam_data in self._cameras.items():
            pos = cam_data["pos"]
            count = self._track_counts.get(cam_id, 0)

            # Outer ring — green if active, grey if idle
            ring_color = (0, 220, 0) if count > 0 else (80, 80, 80)
            cv2.circle(canvas, pos, self.camera_node_radius + 3, ring_color, 2)

            # Inner filled circle
            cv2.circle(canvas, pos, self.camera_node_radius, (40, 40, 80), -1)

            # Camera icon (small rectangle)
            r = self.camera_node_radius // 3
            cv2.rectangle(
                canvas,
                (pos[0] - r, pos[1] - r),
                (pos[0] + r, pos[1] + r),
                (180, 180, 220), -1,
            )

            # Label: camera name + active count
            name = cam_data["name"]
            label = f"{name}"
            if count > 0:
                label += f" ({count})"
            cv2.putText(
                canvas, label,
                (pos[0] - self.camera_node_radius, pos[1] + self.camera_node_radius + 14),
                cv2.FONT_HERSHEY_SIMPLEX, 0.4,
                (220, 220, 220), 1, cv2.LINE_AA,
            )

        # ---- Stats panel (bottom-left) ----------------------------- #
        total = len(map_state)
        active = sum(1 for d in map_state.values() if d["is_active"])
        multi_cam = sum(1 for d in map_state.values() if d["num_cameras"] > 1)

        stats_lines = [
            f"Total vehicles: {total}",
            f"Active:         {active}",
            f"Multi-camera:   {multi_cam}",
        ]
        for i, line in enumerate(stats_lines):
            cv2.putText(
                canvas, line,
                (10, H - 60 + i * 18),
                cv2.FONT_HERSHEY_SIMPLEX, 0.45,
                (180, 220, 180), 1, cv2.LINE_AA,
            )

        return canvas
