"""
tracking_module/visualizer/camera_view.py

Per-camera OpenCV overlay renderer.

Draws bounding boxes, track IDs, plate text, vehicle class,
and centroid trail for all active tracks in a single camera frame.
"""

from __future__ import annotations

from typing import Optional

import cv2
import numpy as np


# Colour palette — 20 distinct colours for track IDs (cycles)
_PALETTE = [
    (0, 255, 0),    (0, 165, 255),  (0, 0, 255),    (255, 0, 255),
    (255, 255, 0),  (0, 255, 255),  (128, 0, 255),   (255, 128, 0),
    (0, 128, 255),  (0, 255, 128),  (128, 255, 0),   (255, 0, 128),
    (200, 200, 0),  (0, 200, 200),  (200, 0, 200),   (100, 200, 255),
    (255, 200, 100),(100, 255, 200),(200, 100, 255),  (255, 100, 100),
]

# Class-specific box colours (override palette if desired)
_CLASS_COLORS = {
    "car": (0, 255, 0),
    "truck": (0, 165, 255),
    "bus": (0, 0, 255),
    "motorcycle": (255, 0, 255),
}


def _track_color(track_id: int) -> tuple[int, int, int]:
    return _PALETTE[track_id % len(_PALETTE)]


def render_camera_frame(
    frame: np.ndarray,
    tracks: list,
    global_id_map: Optional[dict] = None,
    camera_id: str = "",
    frame_id: int = 0,
    fps: Optional[float] = None,
    tail_length: int = 20,
    font_scale: float = 0.5,
    show_reid: bool = False,
) -> np.ndarray:
    """
    Draw tracking overlay on a camera frame.

    Parameters
    ----------
    frame        : BGR frame to draw on (modified in-place, returned).
    tracks       : List of Track objects (from BotSortTracker.update()).
    global_id_map: Optional {(cam_id, track_id): global_id} for global ID display.
    camera_id    : Camera label shown in top-left corner.
    frame_id     : Frame number shown in top-left corner.
    fps          : Processing FPS displayed top-left.
    tail_length  : How many past centroid positions to draw as trail.
    font_scale   : OpenCV font scale for labels.
    show_reid    : If True, show cosine distance score (for debugging).

    Returns
    -------
    Annotated frame (same object as input).
    """
    overlay = frame.copy()

    for track in tracks:
        tid = track.track_id
        color = _track_color(tid)

        x1, y1, x2, y2 = [int(v) for v in track.bbox]

        # ---- Bounding box ------------------------------------------ #
        cv2.rectangle(overlay, (x1, y1), (x2, y2), color, 2)

        # ---- Centroid trail ---------------------------------------- #
        history = track.centroid_history[-tail_length:]
        for i in range(1, len(history)):
            alpha = i / len(history)
            trail_color = tuple(int(c * alpha) for c in color)
            p1 = (int(history[i - 1][0]), int(history[i - 1][1]))
            p2 = (int(history[i][0]), int(history[i][1]))
            cv2.line(overlay, p1, p2, trail_color, 1)

        # ---- Label construction ------------------------------------ #
        gid = ""
        if global_id_map:
            gid = global_id_map.get((track.camera_id, tid), "")

        label_parts = [f"#{tid}"]
        if gid:
            label_parts.append(gid)
        if track.plate:
            label_parts.append(f"[{track.plate}]")
        label_parts.append(track.class_name)
        label_parts.append(f"{track.score:.2f}")
        label = " | ".join(label_parts)

        # Background rectangle for label
        (lw, lh), baseline = cv2.getTextSize(
            label, cv2.FONT_HERSHEY_SIMPLEX, font_scale, 1
        )
        label_y = max(y1 - 5, lh + 5)
        cv2.rectangle(
            overlay,
            (x1, label_y - lh - baseline - 2),
            (x1 + lw, label_y + baseline),
            color,
            -1,
        )
        cv2.putText(
            overlay, label, (x1, label_y - baseline),
            cv2.FONT_HERSHEY_SIMPLEX, font_scale, (0, 0, 0), 1, cv2.LINE_AA,
        )

    # ---- HUD (top-left info bar) ------------------------------------ #
    hud_lines = [
        f"Camera: {camera_id}  Frame: {frame_id}",
        f"Tracks: {len(tracks)}",
    ]
    if fps is not None:
        hud_lines[0] += f"  FPS: {fps:.1f}"

    for i, line in enumerate(hud_lines):
        cv2.putText(
            overlay, line, (10, 20 + i * 20),
            cv2.FONT_HERSHEY_SIMPLEX, 0.55, (255, 255, 255), 2, cv2.LINE_AA,
        )
        cv2.putText(
            overlay, line, (10, 20 + i * 20),
            cv2.FONT_HERSHEY_SIMPLEX, 0.55, (0, 0, 0), 1, cv2.LINE_AA,
        )

    # Blend overlay with original for slight transparency
    cv2.addWeighted(overlay, 0.85, frame, 0.15, 0, frame)
    return frame
