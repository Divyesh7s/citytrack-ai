import base64
import json
import os
import re
import sys
import time
from pathlib import Path

import cv2
import numpy as np
import yaml

ROOT = Path(__file__).resolve().parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from pipeline.engine import TrackingEngine

CONFIG_PATH = ROOT / "config" / "settings.yaml"


def decode_image_from_base64(value: str | None):
    if not value:
        return None
    try:
        if "," in value:
            value = value.split(",", 1)[1]
        image_bytes = base64.b64decode(value)
        buffer = np.frombuffer(image_bytes, dtype=np.uint8)
        return cv2.imdecode(buffer, cv2.IMREAD_COLOR)
    except Exception:
        return None


def normalize_detections(raw_detections):
    normalized = []
    for det in raw_detections or []:
        bbox = det.get("vehicle_bbox") or det.get("bbox") or [0, 0, 0, 0]
        bbox = [float(v) for v in bbox]
        normalized.append(
            {
                "bbox": bbox,
                "confidence": float(det.get("vehicle_confidence") or det.get("confidence") or 0.0),
                "class": det.get("vehicle_type") or det.get("class") or "car",
                "plate": det.get("plate_text") or det.get("plate"),
                "plate_conf": det.get("plate_confidence") or det.get("plate_conf"),
            }
        )
    return normalized


def to_jsonable(value):
    if isinstance(value, dict):
        return {str(k): to_jsonable(v) for k, v in value.items()}
    if isinstance(value, list):
        return [to_jsonable(v) for v in value]
    if isinstance(value, tuple):
        return [to_jsonable(v) for v in value]
    if isinstance(value, np.ndarray):
        return value.tolist()
    if isinstance(value, (np.integer,)):
        return int(value)
    if isinstance(value, (np.floating,)):
        return float(value)
    return value


if __name__ == "__main__":
    try:
        raw_input = sys.stdin.read() or "{}"
        raw_input = raw_input.lstrip("\ufeff")
        payload = json.loads(raw_input)
        camera_id = payload.get("camera_id") or "C-01"
        camera_id_key = camera_id
        with CONFIG_PATH.open("r", encoding="utf-8") as handle:
            camera_names = set(yaml.safe_load(handle).get("camera_graph", {}).keys())
        if camera_id_key not in camera_names:
            match = re.search(r"(\d+)", camera_id_key)
            if match:
                camera_id_key = f"cam_{int(match.group(1)):02d}"
        if camera_id_key not in camera_names:
            camera_id_key = next(iter(camera_names), camera_id)
        image_path = payload.get("image_path")
        image_base64 = payload.get("image_base64")
        raw_detections = payload.get("detections") or []

        image = None
        if image_path and os.path.exists(image_path):
            image = cv2.imread(image_path)
        if image is None or image.size == 0:
            image = decode_image_from_base64(image_base64)

        if image is None or image.size == 0:
            print(json.dumps({"success": False, "error": "No valid image provided to tracking bridge"}))
            sys.exit(0)

        engine = TrackingEngine.from_config(str(CONFIG_PATH))
        engine.show_vis = False
        frame_batch = {
            camera_id_key: {
                "frame": image,
                "detections": normalize_detections(raw_detections),
                "timestamp": time.time(),
            }
        }

        result = engine.step(frame_batch, timestamp=time.time())
        serialised = {
            "success": True,
            "tracks": {cam: [track.to_dict() for track in tracks] for cam, tracks in result.get("tracks", {}).items()},
            "global_id_map": [
                {"camera_id": str(key[0]), "track_id": int(key[1]), "global_id": value}
                for key, value in result.get("global_id_map", {}).items()
            ],
            "map_state": to_jsonable(result.get("map_state", {})),
            "stats": to_jsonable(result.get("stats", {})),
        }
        print(json.dumps(serialised))
    except Exception as exc:  # pragma: no cover
        print(json.dumps({"success": False, "error": str(exc)}))
        sys.exit(0)
