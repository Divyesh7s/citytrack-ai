"""
CityTrack AI — Python AI Microservice

Exposes a FastAPI REST server for the Node.js Express server to connect to.
Integrates with the citytrack_ai pipeline package.

Endpoints:
  GET  /health  - Health check
  POST /detect  - Processes an image from disk path or base64 data and returns detections
"""

import base64
import logging
import os
import time
from typing import Optional

import cv2
import numpy as np
import uvicorn

# Force FFmpeg to use TCP for RTSP streams (prevents UDP packet loss across firewalls/NAT)
os.environ["OPENCV_FFMPEG_CAPTURE_OPTIONS"] = "rtsp_transport;tcp"
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from citytrack_ai import ANPRPipeline
from citytrack_ai.face_engine import FaceEngine

# Setup logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(name)-20s | %(levelname)-5s | %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger("citytrack_ai.api")

app = FastAPI(title="CityTrack AI — Detection Service")

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize pipeline once at startup
logger.info("Initializing ANPR pipeline...")
pipeline = ANPRPipeline()
logger.info("ANPR pipeline successfully loaded.")

logger.info("Initializing Facial Recognition & Person Embedding Engine...")
face_engine = FaceEngine()
logger.info("Face Engine successfully loaded.")


class DetectionRequest(BaseModel):
    camera_id: str = "C-01"
    image_path: Optional[str] = None
    image_base64: Optional[str] = None


@app.get("/health")
def health():
    """Health check endpoint required by the Express API Gateway."""
    return {"status": "online"}


@app.post("/detect")
def detect(payload: DetectionRequest):
    """
    Detect vehicles and license plates in an image.
    Supports reading from a local file path or base64 encoded string.
    """
    camera_id = payload.camera_id
    image = None

    start_time = time.time()

    # 1. Load image from path
    if payload.image_path:
        path = payload.image_path
        if not os.path.exists(path):
            logger.error(f"Image file not found on disk: {path}")
            raise HTTPException(status_code=400, detail=f"Image file not found: {path}")
        
        image = cv2.imread(path)
        if image is None:
            logger.error(f"Failed to read image from path: {path}")
            raise HTTPException(status_code=400, detail="Failed to decode image from path.")
        logger.info(f"Loaded image from path: {path}")

    # 2. Load image from base64 string
    elif payload.image_base64:
        try:
            base64_data = payload.image_base64
            # Handle data URL prefix if present (e.g. data:image/jpeg;base64,...)
            if "," in base64_data:
                _, base64_data = base64_data.split(",", 1)
            
            image_bytes = base64.b64decode(base64_data)
            nparr = np.frombuffer(image_bytes, np.uint8)
            image = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            
            if image is None:
                raise ValueError("cv2.imdecode returned None")
            logger.info("Loaded image from base64 string")
        except Exception as e:
            logger.error(f"Failed to decode base64 image: {str(e)}")
            raise HTTPException(status_code=400, detail=f"Failed to decode base64 image: {str(e)}")

    else:
        raise HTTPException(
            status_code=400, 
            detail="No image source provided. Must supply image_path or image_base64."
        )

    # 3. Process frame through pipeline
    try:
        results = pipeline.process_frame(image, camera_id=camera_id)
    except Exception as e:
        logger.exception("Error executing ANPR pipeline")
        raise HTTPException(status_code=500, detail=f"Error executing ANPR pipeline: {str(e)}")

    elapsed = time.time() - start_time
    logger.info(f"Processed frame in {elapsed:.3f}s: found {len(results)} plates.")

    # 4. Generate base64 representations for frontend display
    annotated_base64 = None
    if results:
        try:
            annotated_img = pipeline.draw_detections(image, results)
            _, encoded_annotated = cv2.imencode(".jpg", annotated_img)
            annotated_base64 = f"data:image/jpeg;base64,{base64.b64encode(encoded_annotated).decode('utf-8')}"
        except Exception as draw_err:
            logger.error(f"Failed to draw detections: {str(draw_err)}")

    detections_list = []
    for r in results:
        plate_crop_base64 = None
        if r.plate_crop is not None and r.plate_crop.size > 0:
            try:
                _, encoded_crop = cv2.imencode(".jpg", r.plate_crop)
                plate_crop_base64 = f"data:image/jpeg;base64,{base64.b64encode(encoded_crop).decode('utf-8')}"
            except Exception as crop_err:
                logger.error(f"Failed to encode crop: {str(crop_err)}")

        detections_list.append({
            "plate_text": r.plate_text,
            "plate_confidence": float(r.plate_confidence),
            "vehicle_type": r.vehicle_type,
            "vehicle_confidence": float(r.vehicle_confidence),
            "vehicle_bbox": list(r.vehicle_bbox),
            "plate_bbox": list(r.plate_bbox),
            "plate_crop": plate_crop_base64
        })

    return {
        "detections": detections_list,
        "annotated_image": annotated_base64,
        "processing_time_sec": float(round(elapsed, 4)),
    }


class VideoDetectionRequest(BaseModel):
    camera_id: str = "C-01"
    video_path: str
    frame_skip: int = 5
    max_frames: Optional[int] = 60


@app.post("/detect-video")
def detect_video(payload: VideoDetectionRequest):
    """
    Process a video file frame by frame, detecting vehicles and license plates.
    Aggregates unique plate sightings with crops and yields keyframe annotations.
    """
    camera_id = payload.camera_id
    video_path = payload.video_path
    frame_skip = max(1, payload.frame_skip)
    max_frames = payload.max_frames

    if not os.path.exists(video_path):
        logger.error(f"Video file not found: {video_path}")
        raise HTTPException(status_code=400, detail=f"Video file not found: {video_path}")

    start_time = time.time()
    total_frames_processed = 0
    all_detections_count = 0
    unique_plates = {}
    best_keyframe_image = None
    max_plates_in_single_frame = 0

    try:
        cap = cv2.VideoCapture(video_path)
        if not cap.isOpened():
            raise RuntimeError(f"Could not open video file: {video_path}")

        total_video_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        video_fps = float(cap.get(cv2.CAP_PROP_FPS) or 25.0)
        frame_idx = 0

        while True:
            ret, frame = cap.read()
            if not ret:
                break
            frame_idx += 1

            if frame_idx % frame_skip != 0:
                continue

            total_frames_processed += 1
            pts_msec = cap.get(cv2.CAP_PROP_POS_MSEC)
            frame_time_sec = round(pts_msec / 1000.0, 3) if pts_msec > 0 else (round(frame_idx / video_fps, 3) if video_fps > 0 else 0)
            results = pipeline.process_frame(frame, camera_id=camera_id)

            if results:
                all_detections_count += len(results)

                if len(results) > max_plates_in_single_frame:
                    max_plates_in_single_frame = len(results)
                    try:
                        best_keyframe_image = pipeline.draw_detections(frame, results)
                    except Exception:
                        best_keyframe_image = frame.copy()

                for r in results:
                    plate_str = (r.plate_text or "").strip().upper()
                    if not plate_str:
                        continue

                    crop_b64 = None
                    if r.plate_crop is not None and r.plate_crop.size > 0:
                        try:
                            _, encoded_crop = cv2.imencode(".jpg", r.plate_crop)
                            crop_b64 = f"data:image/jpeg;base64,{base64.b64encode(encoded_crop).decode('utf-8')}"
                        except Exception:
                            pass

                    if plate_str not in unique_plates:
                        unique_plates[plate_str] = {
                            "plate_text": plate_str,
                            "plate_confidence": float(r.plate_confidence),
                            "vehicle_type": r.vehicle_type,
                            "vehicle_confidence": float(r.vehicle_confidence),
                            "vehicle_bbox": list(r.vehicle_bbox),
                            "plate_bbox": list(r.plate_bbox),
                            "plate_crop": crop_b64,
                            "first_seen_sec": round(frame_time_sec, 2),
                            "last_seen_sec": round(frame_time_sec, 2),
                            "seen_count": 1,
                        }
                    else:
                        existing = unique_plates[plate_str]
                        existing["seen_count"] += 1
                        existing["last_seen_sec"] = round(frame_time_sec, 2)
                        if float(r.plate_confidence) > existing["plate_confidence"]:
                            existing["plate_confidence"] = float(r.plate_confidence)
                            existing["vehicle_confidence"] = float(r.vehicle_confidence)
                            existing["vehicle_type"] = r.vehicle_type
                            if crop_b64:
                                existing["plate_crop"] = crop_b64

            if max_frames and total_frames_processed >= max_frames:
                break

        cap.release()

    except Exception as e:
        logger.exception("Error processing video")
        raise HTTPException(status_code=500, detail=f"Error processing video: {str(e)}")

    elapsed = time.time() - start_time
    logger.info(
        f"Video processed in {elapsed:.2f}s: {total_frames_processed} frames analyzed, "
        f"{len(unique_plates)} unique plates found."
    )

    annotated_keyframe_b64 = None
    if best_keyframe_image is not None:
        try:
            _, encoded_keyframe = cv2.imencode(".jpg", best_keyframe_image)
            annotated_keyframe_b64 = f"data:image/jpeg;base64,{base64.b64encode(encoded_keyframe).decode('utf-8')}"
        except Exception as e:
            logger.error(f"Failed to encode keyframe: {str(e)}")

    return {
        "success": True,
        "camera_id": camera_id,
        "total_frames_processed": total_frames_processed,
        "total_detections_count": all_detections_count,
        "unique_plates_count": len(unique_plates),
        "unique_plates": list(unique_plates.values()),
        "annotated_keyframe": annotated_keyframe_b64,
        "processing_time_sec": float(round(elapsed, 2)),
        "fps": float(round(total_frames_processed / max(0.001, elapsed), 1)),
    }


class CCTVScanItem(BaseModel):
    camera_id: str
    video_path: str


class CCTVPoolScanRequest(BaseModel):
    plate: str
    footages: list[CCTVScanItem] = []
    frame_skip: int = 5
    max_frames_per_camera: int = 40


@app.post("/scan-cctv-pool")
def scan_cctv_pool(payload: CCTVPoolScanRequest):
    """
    Scans multiple CCTV camera video footages for a specific target license plate.
    Returns matching camera sightings chronologically.
    """
    target_plate = payload.plate.strip().upper().replace(" ", "").replace("-", "")
    footages = payload.footages
    frame_skip = max(1, payload.frame_skip)
    max_frames = payload.max_frames_per_camera

    results_by_camera = []
    start_all = time.time()

    for item in footages:
        cam_id = item.camera_id
        video_path = item.video_path

        if not os.path.exists(video_path):
            continue

        cap = cv2.VideoCapture(video_path)
        if not cap.isOpened():
            continue

        matched_sighting = None
        fps = float(cap.get(cv2.CAP_PROP_FPS) or 25.0)
        frame_idx = 0
        processed_count = 0

        try:
            while True:
                ret, frame = cap.read()
                if not ret:
                    break
                frame_idx += 1
                if frame_idx % frame_skip != 0:
                    continue

                processed_count += 1
                pts_msec = cap.get(cv2.CAP_PROP_POS_MSEC)
                frame_time_sec = round(pts_msec / 1000.0, 3) if pts_msec > 0 else (round(frame_idx / fps, 3) if fps > 0 else 0)
                dets = pipeline.process_frame(frame, camera_id=cam_id)

                for d in dets:
                    detected_clean = (d.plate_text or "").strip().upper().replace(" ", "").replace("-", "")
                    # Exact or close match
                    if detected_clean and (detected_clean == target_plate or target_plate in detected_clean or detected_clean in target_plate):
                        crop_b64 = None
                        if d.plate_crop is not None and d.plate_crop.size > 0:
                            try:
                                _, encoded = cv2.imencode(".jpg", d.plate_crop)
                                crop_b64 = f"data:image/jpeg;base64,{base64.b64encode(encoded).decode('utf-8')}"
                            except Exception:
                                pass

                        matched_sighting = {
                            "camera_id": cam_id,
                            "plate_text": d.plate_text,
                            "confidence": float(d.plate_confidence),
                            "vehicle_type": d.vehicle_type,
                            "timestamp_sec": round(frame_time_sec, 2),
                            "plate_crop": crop_b64,
                            "detected": True,
                        }
                        break

                if matched_sighting is not None:
                    break  # Early exit once vehicle is confirmed sighted on this camera

                if max_frames and processed_count >= max_frames:
                    break
        finally:
            cap.release()

        if matched_sighting:
            results_by_camera.append(matched_sighting)
        else:
            results_by_camera.append({
                "camera_id": cam_id,
                "detected": False,
            })

    total_time = round(time.time() - start_all, 2)
    return {
        "success": True,
        "target_plate": target_plate,
        "cameras_checked": len(footages),
        "sightings_found": len([r for r in results_by_camera if r.get("detected")]),
        "results": results_by_camera,
        "scan_time_sec": total_time,
    }


# ======================================================================
# Missing Persons & Facial Recognition Endpoints
# ======================================================================

class FaceEmbeddingRequest(BaseModel):
    image_path: Optional[str] = None
    image_base64: Optional[str] = None


class TargetFaceItem(BaseModel):
    id: str
    name: str
    embedding: list[float]


class FaceMatchRequest(BaseModel):
    image_path: Optional[str] = None
    image_base64: Optional[str] = None
    targets: list[TargetFaceItem] = []
    threshold: float = 0.65


@app.post("/extract-face-embedding")
def extract_face_embedding(payload: FaceEmbeddingRequest):
    """
    Extracts detected face crop and 128-d normalized embedding from an uploaded photo.
    """
    img = None
    if payload.image_path and os.path.exists(payload.image_path):
        img = cv2.imread(payload.image_path)
    elif payload.image_base64:
        raw_b64 = payload.image_base64
        if "," in raw_b64:
            raw_b64 = raw_b64.split(",", 1)[1]
        img_bytes = base64.b64decode(raw_b64)
        nparr = np.frombuffer(img_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

    if img is None:
        raise HTTPException(status_code=400, detail="Invalid image input. Provide image_path or image_base64.")

    crop = face_engine.crop_face_or_person(img)
    embedding = face_engine.compute_embedding(crop)

    # Encode crop as base64 JPEG
    crop_b64 = None
    if crop is not None and crop.size > 0:
        _, encoded = cv2.imencode(".jpg", crop)
        crop_b64 = f"data:image/jpeg;base64,{base64.b64encode(encoded).decode('utf-8')}"

    return {
        "success": True,
        "embedding": embedding,
        "face_crop": crop_b64,
        "vector_dimensions": len(embedding)
    }


@app.post("/match-faces-cctv")
def match_faces_cctv(payload: FaceMatchRequest):
    """
    Scans a CCTV camera frame for persons, extracts face embeddings, and matches against targets.
    """
    img = None
    if payload.image_path and os.path.exists(payload.image_path):
        img = cv2.imread(payload.image_path)
    elif payload.image_base64:
        raw_b64 = payload.image_base64
        if "," in raw_b64:
            raw_b64 = raw_b64.split(",", 1)[1]
        img_bytes = base64.b64decode(raw_b64)
        nparr = np.frombuffer(img_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

    if img is None:
        raise HTTPException(status_code=400, detail="Invalid frame input.")

    targets_dict = [{"id": t.id, "name": t.name, "embedding": t.embedding} for t in payload.targets]
    raw_matches = face_engine.scan_cctv_frame(img, targets_dict, threshold=payload.threshold)

    formatted_matches = []
    for m in raw_matches:
        crop_b64 = None
        crop = m.get("crop")
        if crop is not None and crop.size > 0:
            _, encoded = cv2.imencode(".jpg", crop)
            crop_b64 = f"data:image/jpeg;base64,{base64.b64encode(encoded).decode('utf-8')}"

        formatted_matches.append({
            "target_id": m["target_id"],
            "target_name": m["target_name"],
            "similarity": m["similarity"],
            "confidence_pct": m["confidence_pct"],
            "bbox": m["bbox"],
            "person_conf": m["person_conf"],
            "crop_base64": crop_b64
        })

    return {
        "success": True,
        "matches": formatted_matches,
        "total_matches": len(formatted_matches)
    }


if __name__ == "__main__":
    # Start on port 8000 (standard for the Python microservice)
    uvicorn.run(app, host="127.0.0.1", port=8000)


