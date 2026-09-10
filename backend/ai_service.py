"""
CityTrack AI — Python AI Pipeline Microservice

Exposes the ANPRPipeline over a lightweight HTTP API on port 8000.
Allows the Node.js backend to invoke the AI models with sub-second inference
without reloading YOLOv8 and PyTorch on each request.
"""

import base64
import json
import logging
import os
import sys
import time
from http.server import HTTPServer, BaseHTTPRequestHandler
from pathlib import Path
from typing import Optional

import cv2
import numpy as np

# Ensure backend root is on sys.path
BASE_DIR = Path(__file__).resolve().parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from citytrack_ai.pipeline import ANPRPipeline
from citytrack_ai.models import DetectionResult
from citytrack_ai.face_engine import FaceEngine

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(name)-20s | %(levelname)-5s | %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger("CityTrackAI-Service")

# Initialize global pipeline instance (loads YOLO & OCR models)
pipeline: Optional[ANPRPipeline] = None
face_engine: Optional[FaceEngine] = None


def get_pipeline() -> ANPRPipeline:
    global pipeline
    if pipeline is None:
        logger.info("Loading ANPR Pipeline models into memory...")
        vehicle_model = str(BASE_DIR / "yolov8n.pt")
        plate_model = str(BASE_DIR / "citytrack_ai" / "weights" / "plate_detect.pt")
        
        config = {}
        if os.path.exists(vehicle_model):
            config["vehicle_model"] = vehicle_model
        if os.path.exists(plate_model):
            config["plate_model"] = plate_model
            
        pipeline = ANPRPipeline(config=config)
        logger.info("ANPR Pipeline loaded successfully and ready for inference.")
    return pipeline


def get_face_engine() -> FaceEngine:
    global face_engine
    if face_engine is None:
        logger.info("Loading FaceEngine into memory...")
        face_engine = FaceEngine()
        logger.info("FaceEngine loaded successfully.")
    return face_engine


def encode_image_to_base64(img: np.ndarray) -> str:
    """Encode OpenCV BGR image to base64 JPEG string."""
    if img is None or img.size == 0:
        return ""
    success, buffer = cv2.imencode(".jpg", img)
    if not success:
        return ""
    return base64.b64encode(buffer).decode("utf-8")


def decode_image_from_base64(b64_str: str) -> Optional[np.ndarray]:
    """Decode base64 string to OpenCV BGR image."""
    try:
        if "," in b64_str:
            b64_str = b64_str.split(",", 1)[1]
        img_bytes = base64.b64decode(b64_str)
        nparr = np.frombuffer(img_bytes, np.uint8)
        return cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    except Exception as e:
        logger.error(f"Failed to decode base64 image: {e}")
        return None


class AIServiceHandler(BaseHTTPRequestHandler):
    def _set_headers(self, status=200, content_type="application/json"):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.end_headers()

    def do_OPTIONS(self):
        self._set_headers(200)

    def do_GET(self):
        if self.path == "/health" or self.path == "/":
            self._set_headers(200)
            response = {
                "status": "online",
                "service": "citytrack-ai-python-pipeline",
                "models_ready": pipeline is not None,
                "timestamp": time.time(),
            }
            self.wfile.write(json.dumps(response).encode("utf-8"))
        else:
            self._set_headers(404)
            self.wfile.write(json.dumps({"error": "Not Found"}).encode("utf-8"))

    def do_POST(self):
        content_length = int(self.headers.get("Content-Length", 0))
        if content_length == 0:
            self._set_headers(400)
            self.wfile.write(json.dumps({"error": "Empty request body"}).encode("utf-8"))
            return

        body = self.rfile.read(content_length)
        try:
            data = json.loads(body.decode("utf-8"))
        except Exception as e:
            self._set_headers(400)
            self.wfile.write(json.dumps({"error": f"Invalid JSON: {str(e)}"}).encode("utf-8"))
            return

        # ----------------------------------------------------
        # 1. Single Image Detection Route
        # ----------------------------------------------------
        if self.path == "/detect":
            start_time = time.time()
            camera_id = data.get("camera_id", "C-01")
            image_path = data.get("image_path")
            image_b64 = data.get("image_base64")
            include_crops = data.get("include_crops", True)

            img = None
            if image_path and os.path.exists(image_path):
                img = cv2.imread(image_path)
            elif image_b64:
                img = decode_image_from_base64(image_b64)

            if img is None or img.size == 0:
                self._set_headers(400)
                self.wfile.write(json.dumps({"error": "Could not read image from image_path or image_base64"}).encode("utf-8"))
                return

            try:
                pipe = get_pipeline()
                detections = pipe.process_frame(img, camera_id=camera_id)
                elapsed = time.time() - start_time

                results = []
                for det in detections:
                    det_dict = det.to_dict()
                    if include_crops:
                        det_dict["vehicle_crop_base64"] = encode_image_to_base64(det.vehicle_crop)
                        det_dict["plate_crop_base64"] = encode_image_to_base64(det.plate_crop)
                    results.append(det_dict)

                annotated_base64 = None
                if results:
                    try:
                        annotated_img = pipe.draw_detections(img, detections)
                        annotated_base64 = f"data:image/jpeg;base64,{encode_image_to_base64(annotated_img)}"
                    except Exception:
                        pass

                self._set_headers(200)
                response = {
                    "success": True,
                    "count": len(results),
                    "detections": results,
                    "annotated_image": annotated_base64,
                    "processing_time_sec": round(elapsed, 4),
                    "camera_id": camera_id,
                }
                self.wfile.write(json.dumps(response).encode("utf-8"))

            except Exception as e:
                logger.exception("Error processing frame in AI pipeline")
                self._set_headers(500)
                self.wfile.write(json.dumps({"error": str(e)}).encode("utf-8"))

        # ----------------------------------------------------
        # 2. Video Detection Route
        # ----------------------------------------------------
        elif self.path == "/detect-video":
            start_time = time.time()
            camera_id = data.get("camera_id", "C-01")
            video_path = data.get("video_path")
            frame_skip = max(1, int(data.get("frame_skip", 5)))
            max_frames = int(data.get("max_frames", 60))

            if not video_path or not os.path.exists(video_path):
                self._set_headers(400)
                self.wfile.write(json.dumps({"error": f"Video file not found: {video_path}"}).encode("utf-8"))
                return

            try:
                pipe = get_pipeline()
                cap = cv2.VideoCapture(video_path)
                if not cap.isOpened():
                    raise RuntimeError(f"Could not open video file: {video_path}")

                video_fps = float(cap.get(cv2.CAP_PROP_FPS) or 25.0)
                total_frames_processed = 0
                all_detections_count = 0
                unique_plates = {}
                best_keyframe_image = None
                max_plates_in_single_frame = 0
                frame_idx = 0

                while True:
                    ret, frame = cap.read()
                    if not ret:
                        break
                    frame_idx += 1
                    if frame_idx % frame_skip != 0:
                        continue

                    total_frames_processed += 1
                    frame_time_sec = frame_idx / video_fps if video_fps > 0 else 0
                    results = pipe.process_frame(frame, camera_id=camera_id)

                    if results:
                        all_detections_count += len(results)
                        if len(results) > max_plates_in_single_frame:
                            max_plates_in_single_frame = len(results)
                            try:
                                best_keyframe_image = pipe.draw_detections(frame, results)
                            except Exception:
                                best_keyframe_image = frame.copy()

                        for r in results:
                            plate_str = (r.plate_text or "").strip().upper()
                            if not plate_str:
                                continue

                            crop_b64 = None
                            if r.plate_crop is not None and r.plate_crop.size > 0:
                                crop_b64 = f"data:image/jpeg;base64,{encode_image_to_base64(r.plate_crop)}"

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

                elapsed = time.time() - start_time
                annotated_keyframe_b64 = None
                if best_keyframe_image is not None:
                    annotated_keyframe_b64 = f"data:image/jpeg;base64,{encode_image_to_base64(best_keyframe_image)}"

                self._set_headers(200)
                response = {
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
                self.wfile.write(json.dumps(response).encode("utf-8"))

            except Exception as e:
                logger.exception("Error processing video in AI pipeline")
                self._set_headers(500)
                self.wfile.write(json.dumps({"error": str(e)}).encode("utf-8"))

        # ----------------------------------------------------
        # 3. Facial Recognition / Embedding Extraction Route
        # ----------------------------------------------------
        elif self.path == "/extract-face-embedding":
            try:
                engine = get_face_engine()
                image_path = data.get("image_path")
                image_b64 = data.get("image_base64")

                img = None
                if image_path and os.path.exists(image_path):
                    img = cv2.imread(image_path)
                elif image_b64:
                    img = decode_image_from_base64(image_b64)

                if img is None:
                    self._set_headers(400)
                    self.wfile.write(json.dumps({"error": "Invalid image input"}).encode("utf-8"))
                    return

                crop = engine.crop_face_or_person(img)
                embedding = engine.compute_embedding(crop)
                crop_b64 = f"data:image/jpeg;base64,{encode_image_to_base64(crop)}" if crop is not None and crop.size > 0 else None

                self._set_headers(200)
                response = {
                    "success": True,
                    "embedding": embedding,
                    "face_crop": crop_b64,
                    "vector_dimensions": len(embedding),
                }
                self.wfile.write(json.dumps(response).encode("utf-8"))

            except Exception as e:
                logger.exception("Error extracting face embedding")
                self._set_headers(500)
                self.wfile.write(json.dumps({"error": str(e)}).encode("utf-8"))

        # ----------------------------------------------------
        # 4. Match Faces CCTV Route
        # ----------------------------------------------------
        elif self.path == "/match-faces-cctv":
            try:
                engine = get_face_engine()
                image_path = data.get("image_path")
                image_b64 = data.get("image_base64")
                targets = data.get("targets", [])
                threshold = float(data.get("threshold", 0.65))

                img = None
                if image_path and os.path.exists(image_path):
                    img = cv2.imread(image_path)
                elif image_b64:
                    img = decode_image_from_base64(image_b64)

                if img is None:
                    self._set_headers(400)
                    self.wfile.write(json.dumps({"error": "Invalid frame input"}).encode("utf-8"))
                    return

                targets_dict = [{"id": t.get("id"), "name": t.get("name"), "embedding": t.get("embedding")} for t in targets]
                raw_matches = engine.scan_cctv_frame(img, targets_dict, threshold=threshold)

                formatted_matches = []
                for m in raw_matches:
                    crop_b64 = f"data:image/jpeg;base64,{encode_image_to_base64(m.get('crop'))}" if m.get("crop") is not None and m.get("crop").size > 0 else None
                    formatted_matches.append({
                        "target_id": m.get("target_id"),
                        "target_name": m.get("target_name"),
                        "similarity": m.get("similarity"),
                        "confidence_pct": m.get("confidence_pct"),
                        "bbox": m.get("bbox"),
                        "person_conf": m.get("person_conf"),
                        "crop_base64": crop_b64,
                    })

                self._set_headers(200)
                response = {
                    "success": True,
                    "matches": formatted_matches,
                    "total_matches": len(formatted_matches),
                }
                self.wfile.write(json.dumps(response).encode("utf-8"))

            except Exception as e:
                logger.exception("Error matching faces")
                self._set_headers(500)
                self.wfile.write(json.dumps({"error": str(e)}).encode("utf-8"))

        else:
            self._set_headers(404)
            self.wfile.write(json.dumps({"error": "Not Found"}).encode("utf-8"))


def run_server(port: int = 8000):
    # Pre-warm pipeline on startup
    logger.info("Pre-warming AI pipeline...")
    get_pipeline()
    server_address = ("", port)
    httpd = HTTPServer(server_address, AIServiceHandler)
    logger.info(f"CityTrack AI Python Microservice running on http://localhost:{port}")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        logger.info("Shutting down AI microservice...")
        httpd.server_close()


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8000))
    run_server(port=port)
