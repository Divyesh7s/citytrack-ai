# CityTrack AI — Tracking Module

## Overview

This module implements the **ByteSort/BOT-sort, vehicle matching, and trajectory reconstruction** layer of the CityTrack AI system.

The tracker uses the ByteTrack-style two-stage association pass by default: high-confidence detections are matched first, then low-confidence detections are associated to recover briefly occluded or partially missed vehicles.

It sits between the upstream YOLO+ANPR detection layer and the downstream analytics/dashboard, providing:

| Component | Description |
|---|---|
| **BoT-SORT** | Single-camera vehicle tracking with Kalman filter + Camera Motion Compensation |
| **ReID Extractor** | OSNet-x1.0 512-d embedding extractor for cross-camera appearance matching |
| **Vehicle Matcher** | Hybrid ANPR plate + ReID cosine + spatiotemporal matching |
| **Trajectory Builder** | Global city-wide vehicle trajectory stitching and MongoDB persistence |
| **Visualizer** | Per-camera OpenCV overlay + top-down global trajectory map |

---

## Project Structure

```
tracking_module/
├── config/
│   └── settings.yaml          ← All tunable parameters
├── core/
│   ├── kalman_utils.py        ← Kalman filter + sparse optical flow CMC
│   ├── botsort_tracker.py     ← BoT-SORT per-camera tracker
│   ├── reid_extractor.py      ← OSNet ReID embedding extractor
│   ├── vehicle_matcher.py     ← Cross-camera hybrid matching
│   └── trajectory_builder.py ← Global trajectory stitcher
├── db/
│   └── mongo_client.py        ← MongoDB read/write
├── visualizer/
│   ├── camera_view.py         ← Per-camera OpenCV frame renderer
│   └── map_view.py            ← Top-down trajectory map
├── pipeline/
│   └── engine.py              ← Main orchestration loop
├── tests/
│   ├── test_botsort.py
│   ├── test_matcher.py
│   └── test_trajectory.py
└── demo/
    └── run_demo.py            ← Multi-camera simulation demo
```

---

## Installation

```bash
pip install -r requirements.txt

# For best ReID accuracy (optional, falls back to ResNet-50 if not installed):
pip install git+https://github.com/KaiyangZhou/deep-person-reid.git
```

---

## Quick Start

### Running the Demo

```bash
# Edit config/settings.yaml to add your video file paths, then:
python -m demo.run_demo

# Pass video files directly:
python -m demo.run_demo --videos cam_01=traffic1.mp4 cam_02=traffic2.mp4

# No MongoDB required:
python -m demo.run_demo --no-mongo

# Stop after 500 frames:
python -m demo.run_demo --max-frames 500
```

### Integrating with Your Team's Code

```python
from pipeline.engine import TrackingEngine

# Load engine from config
engine = TrackingEngine.from_config("config/settings.yaml")

# Each frame, pass detections from your YOLO+ANPR teammates:
frame_batch = {
    "cam_01": {
        "frame": bgr_frame_cam_01,          # np.ndarray
        "detections": [
            {
                "bbox": [x1, y1, x2, y2],   # pixel coords
                "confidence": 0.92,
                "class": "car",
                "plate": "MH12AB1234",       # None if unreadable
                "plate_conf": 0.87,
            },
            # ... more detections
        ],
        "timestamp": 1724690400.123,
    },
    "cam_02": { ... },
}

result = engine.step(frame_batch)

# result contains:
# result["tracks"]        → {cam_id: [Track, ...]}
# result["global_id_map"] → {(cam_id, track_id): "GV-00042"}
# result["map_state"]     → trajectory data for visualization
# result["stats"]         → active vehicles, multi-cam count, etc.
```

---

## Matching Strategy

Cross-camera vehicle matching uses a three-tier strategy:

```
Tier 1: Exact ANPR plate match          → score = 1.0  (definitive)
Tier 2: Fuzzy plate (Levenshtein ≤ 1)  → score = 0.95 (high confidence)
Tier 3: ReID cosine similarity          → score ∈ [0,1] (visual fallback)
         + Spatiotemporal plausibility gate
```

All plate matches are validated against the camera graph's travel time constraints.

---

## Configuration

Edit `config/settings.yaml` to configure:

- **Camera topology**: Camera positions and expected travel times between cameras
- **BoT-SORT parameters**: Detection thresholds, track buffer, CMC method
- **ReID parameters**: Model name, device (cuda/cpu), embedding rolling mean window
- **Matching thresholds**: ReID cosine threshold, plate confidence minimum, combined score threshold
- **MongoDB**: URI, database name, collection names
- **Demo sources**: Map camera IDs to video file paths

---

## Running Tests

```bash
# From the tracking_module directory:
pytest tests/ -v

# Individual test suites:
pytest tests/test_botsort.py -v
pytest tests/test_matcher.py -v
pytest tests/test_trajectory.py -v
```

---

## MongoDB Collections

| Collection | Description |
|---|---|
| `tracklets` | Per-frame per-camera track records (time-series) |
| `global_trajectories` | One document per global vehicle, updated on each camera visit |
| `cameras` | Camera metadata and topology |

### Example global trajectory document:
```json
{
  "global_vehicle_id": "GV-00042",
  "plate": "MH12AB1234",
  "vehicle_class": "car",
  "cameras_visited": ["cam_01", "cam_03"],
  "trajectory": [
    {"camera_id": "cam_01", "timestamp": 1724690400.1, "bbox": [...]},
    {"camera_id": "cam_03", "timestamp": 1724690512.8, "bbox": [...]}
  ],
  "is_active": true,
  "created_at": 1724690400.1,
  "updated_at": 1724690512.8
}
```

---

## Architecture

```
[YOLO + ANPR detections]
         │
         ▼
[BotSortTracker × N cameras]  ← Kalman + CMC + IoU+ReID association
         │
         ▼
[ReIDExtractor]  ← OSNet-x1.0 → 512-d embeddings (batch)
         │
         ▼
[VehicleMatcher]  ← Plate (exact/fuzzy) + ReID + spatiotemporal
         │
         ▼
[TrajectoryBuilder]  ← Stitch waypoints → GlobalTrajectory
         │
    ┌────┴────┐
    ▼         ▼
[MongoDB]  [OpenCV Visualizer]
```
