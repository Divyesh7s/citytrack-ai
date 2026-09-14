"""
tracking_module/demo/run_demo.py

Multi-camera simulation demo for the CityTrack tracking module.

Reads up to 4 MP4 video files (one per simulated camera), generates
synthetic ANPR detection data, and runs the full pipeline with live
OpenCV visualisation and MongoDB trajectory storage.

Usage::
    # Edit config/settings.yaml to point to your video files, then:
    python -m demo.run_demo

    # Or pass video paths directly:
    python -m demo.run_demo --videos cam_01=path/to/v1.mp4 cam_02=path/to/v2.mp4

    # Disable MongoDB (no connection required):
    python -m demo.run_demo --no-mongo
"""

from __future__ import annotations

import argparse
import logging
import os
import random
import sys
import time
from pathlib import Path
from typing import Optional

import cv2
import numpy as np
import yaml

# Force FFmpeg to use TCP for RTSP streams (prevents UDP packet loss across firewalls/NAT)
os.environ["OPENCV_FFMPEG_CAPTURE_OPTIONS"] = "rtsp_transport;tcp"

# Add parent to path for relative imports when running as script
sys.path.insert(0, str(Path(__file__).parents[1]))

from pipeline.engine import TrackingEngine

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
log = logging.getLogger("demo")


# ------------------------------------------------------------------ #
#  Synthetic ANPR plate generator (for demo)
# ------------------------------------------------------------------ #

# Pool of fake plates shared across cameras (to test cross-cam matching)
_PLATE_POOL = [
    "MH12AB1234", "MH14CD5678", "GJ05EF9012", "KA09GH3456",
    "DL01IJ7890", "TN22KL2345", "UP16MN6789", "RJ14OP1234",
    "MH12QR5678", "GJ01ST9012", "WB20UV3456", "MP09WX7890",
]


def _simulate_detections(
    frame: np.ndarray,
    num_vehicles: int = 3,
    anpr_error_rate: float = 0.15,
    vehicle_class_probs: dict | None = None,
) -> list[dict]:
    """
    Generate synthetic detection dicts that mimic YOLO+ANPR output.

    In a real system this data comes from your teammates' detection module.
    For demo purposes we create random bounding boxes with fake plate strings.
    """
    if vehicle_class_probs is None:
        vehicle_class_probs = {"car": 0.7, "truck": 0.15, "bus": 0.1, "motorcycle": 0.05}

    h, w = frame.shape[:2]
    classes = list(vehicle_class_probs.keys())
    class_weights = list(vehicle_class_probs.values())

    dets = []
    for _ in range(num_vehicles):
        # Random box
        x1 = random.randint(0, w - 100)
        y1 = random.randint(0, h - 80)
        bw = random.randint(80, min(200, w - x1))
        bh = random.randint(60, min(120, h - y1))
        x2, y2 = x1 + bw, y1 + bh

        # Plate (sometimes unreadable)
        plate = None
        plate_conf = None
        if random.random() > anpr_error_rate:
            plate = random.choice(_PLATE_POOL)
            plate_conf = round(random.uniform(0.65, 0.99), 3)

        det = {
            "bbox": [float(x1), float(y1), float(x2), float(y2)],
            "confidence": round(random.uniform(0.65, 0.99), 3),
            "class": random.choices(classes, class_weights)[0],
            "plate": plate,
            "plate_conf": plate_conf,
        }
        dets.append(det)
    return dets


# ------------------------------------------------------------------ #
#  Video source management
# ------------------------------------------------------------------ #

class MultiCameraSource:
    """
    Manages multiple video file captures as simulated camera feeds.
    Loops video files when loop=True.
    """

    def __init__(
        self,
        sources: dict[str, str],
        loop: bool = True,
        target_fps: int = 15,
        anpr_error_rate: float = 0.15,
        real_pipeline = None,
    ):
        self.sources = sources
        self.loop = loop
        self.target_fps = target_fps
        self.anpr_error_rate = anpr_error_rate
        self.real_pipeline = real_pipeline
        self._delay = 1.0 / target_fps

        self._caps: dict[str, cv2.VideoCapture] = {}
        self._open_all()

    def _open_all(self) -> None:
        for cam_id, path in self.sources.items():
            is_stream = str(path).startswith(('rtsp://', 'http://', 'https://'))
            if is_stream or os.path.exists(path):
                cap = cv2.VideoCapture(path, cv2.CAP_FFMPEG if is_stream else cv2.CAP_ANY)
                if cap.isOpened():
                    self._caps[cam_id] = cap
                    log.info(f"[Demo] Opened {cam_id} → {path} (TCP stream)" if is_stream else f"[Demo] Opened {cam_id} → {path}")
                else:
                    log.warning(f"[Demo] Failed to open {path}")
                    self._caps[cam_id] = None
            else:
                log.warning(f"[Demo] Video/stream not found: {path}. Generating synthetic frames.")
                self._caps[cam_id] = None

    def _read_frame(self, cam_id: str) -> Optional[np.ndarray]:
        cap = self._caps.get(cam_id)
        if cap is None:
            # Generate a synthetic grey frame if no video available
            frame = np.random.randint(60, 180, (480, 640, 3), dtype=np.uint8)
            cv2.putText(
                frame, f"SYNTHETIC | {cam_id}", (20, 40),
                cv2.FONT_HERSHEY_SIMPLEX, 1.0, (255, 200, 100), 2,
            )
            return frame
        ret, frame = cap.read()
        if not ret:
            if self.loop:
                cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                ret, frame = cap.read()
            if not ret:
                return None
        return frame

    def __iter__(self):
        return self

    def __next__(self) -> Optional[dict[str, dict]]:
        t0 = time.perf_counter()
        batch = {}
        for cam_id in self.sources:
            frame = self._read_frame(cam_id)
            if frame is None:
                continue
            
            if self.real_pipeline is not None:
                pipeline_results = self.real_pipeline.process_frame(frame, camera_id=cam_id)
                dets = []
                for res in pipeline_results:
                    dets.append({
                        "bbox": list(res.vehicle_bbox),
                        "confidence": float(res.vehicle_confidence),
                        "class": str(res.vehicle_type),
                        "plate": str(res.plate_text) if res.plate_text else None,
                        "plate_conf": float(res.plate_confidence) if res.plate_confidence else None,
                    })
            else:
                dets = _simulate_detections(
                    frame,
                    num_vehicles=random.randint(1, 5),
                    anpr_error_rate=self.anpr_error_rate,
                )
            
            batch[cam_id] = {
                "frame": frame,
                "detections": dets,
                "timestamp": time.time(),
            }
        if not batch:
            return None

        # Rate limiting
        elapsed = time.perf_counter() - t0
        sleep_time = self._delay - elapsed
        if sleep_time > 0:
            time.sleep(sleep_time)

        return batch

    def release(self) -> None:
        for cap in self._caps.values():
            if cap:
                cap.release()


# ------------------------------------------------------------------ #
#  Main
# ------------------------------------------------------------------ #

def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="CityTrack multi-camera tracking demo"
    )
    parser.add_argument(
        "--config",
        default=str(Path(__file__).parents[1] / "config" / "settings.yaml"),
        help="Path to settings.yaml",
    )
    parser.add_argument(
        "--videos",
        nargs="*",
        default=None,
        metavar="cam_id=path",
        help="Override video sources: cam_01=path/to/v1.mp4 cam_02=path/to/v2.mp4",
    )
    parser.add_argument(
        "--no-mongo",
        action="store_true",
        default=False,
        help="Disable MongoDB (run fully in-memory)",
    )
    parser.add_argument(
        "--max-frames",
        type=int,
        default=None,
        help="Stop after N frames (default: run until video ends or Ctrl+C)",
    )
    parser.add_argument(
        "--log-level",
        default="INFO",
        choices=["DEBUG", "INFO", "WARNING", "ERROR"],
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    logging.getLogger().setLevel(getattr(logging, args.log_level))

    # Load config
    with open(args.config) as f:
        cfg = yaml.safe_load(f)

    # Resolve video sources
    demo_sources = {
        cam_id: src_path
        for cam_id, src_path in cfg["demo"]["camera_sources"].items()
    }
    if args.videos:
        for kv in args.videos:
            cam_id, path = kv.split("=", 1)
            demo_sources[cam_id] = path.strip()

    log.info(f"[Demo] Camera sources: {demo_sources}")

    # Build engine
    engine = TrackingEngine.from_config(args.config)

    # Optionally disable MongoDB
    if args.no_mongo:
        engine.mongo = None
        log.info("[Demo] MongoDB disabled")

    # Build frame generator
    source = MultiCameraSource(
        sources=demo_sources,
        loop=cfg["demo"]["loop_video"],
        target_fps=cfg["demo"]["target_fps"],
        anpr_error_rate=cfg["demo"]["simulated_anpr_error_rate"],
    )

    log.info("[Demo] Starting demo. Press 'q' in any OpenCV window to quit.")

    frame_id = 0
    try:
        for frame_batch in source:
            if frame_batch is None:
                break
            result = engine.step(frame_batch, frame_id=frame_id)
            frame_id += 1
            stats = result["stats"]
            if frame_id % 30 == 0:
                log.info(
                    f"[Demo] Frame {frame_id:04d} | "
                    f"Active={stats['active_vehicles']} "
                    f"MultiCam={stats['multi_camera_trajectories']} "
                    f"Total={stats['total_vehicles']}"
                )
            if args.max_frames and frame_id >= args.max_frames:
                break
            if not engine.show_vis:
                break
    except KeyboardInterrupt:
        log.info("[Demo] Stopped by user")
    finally:
        source.release()
        engine._shutdown()
        log.info("[Demo] Done")


if __name__ == "__main__":
    main()
