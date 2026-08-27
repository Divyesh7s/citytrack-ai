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
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from citytrack_ai import ANPRPipeline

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


if __name__ == "__main__":
    # Start on port 8000 (standard for the Python microservice)
    uvicorn.run(app, host="127.0.0.1", port=8000)
