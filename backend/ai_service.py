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

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(name)-20s | %(levelname)-5s | %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger("CityTrackAI-Service")

# Initialize global pipeline instance (loads YOLO & OCR models)
pipeline: Optional[ANPRPipeline] = None


def get_pipeline() -> ANPRPipeline:
    global pipeline
    if pipeline is None:
        logger.info("Loading ANPR Pipeline models into memory...")
        # Check if local weights exist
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
                "status": "ok",
                "service": "citytrack-ai-python-pipeline",
                "models_ready": pipeline is not None,
                "timestamp": time.time(),
            }
            self.wfile.write(json.dumps(response).encode("utf-8"))
        else:
            self._set_headers(404)
            self.wfile.write(json.dumps({"error": "Not Found"}).encode("utf-8"))

    def do_POST(self):
        if self.path == "/detect":
            start_time = time.time()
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
                self.wfile.write(
                    json.dumps({"error": "Could not read image from image_path or image_base64"}).encode("utf-8")
                )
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

                self._set_headers(200)
                response = {
                    "success": True,
                    "count": len(results),
                    "detections": results,
                    "processing_time_sec": round(elapsed, 4),
                    "camera_id": camera_id,
                }
                self.wfile.write(json.dumps(response).encode("utf-8"))

            except Exception as e:
                logger.exception("Error processing frame in AI pipeline")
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
