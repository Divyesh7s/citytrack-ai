"""
CityTrack AI — ANPR Pipeline Orchestrator

Main entry point for the AI pipeline. The backend developer imports
and calls this class to process camera frames and video files.

Usage:
    from citytrack_ai import ANPRPipeline

    pipeline = ANPRPipeline()
    results = pipeline.process_frame(image, camera_id="C-01")
"""

import logging
import os
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Generator, Optional

import cv2
import numpy as np

# Force FFmpeg to use TCP for RTSP streams (prevents UDP packet drop/corruption over NAT/firewalls)
os.environ["OPENCV_FFMPEG_CAPTURE_OPTIONS"] = "rtsp_transport;tcp"

from .detector import VehiclePlateDetector
from .models import DetectionResult, VehicleDetection, PlateDetection
from .ocr_engine import PlateOCR

logger = logging.getLogger(__name__)


class ANPRPipeline:
    """
    Complete ANPR (Automatic Number Plate Recognition) pipeline.

    Orchestrates: Vehicle Detection → Plate Detection → OCR → Results

    This is the primary interface for the backend developer.
    Initialize once at application startup, then call process_frame()
    for each camera frame.
    """

    def __init__(self, config: Optional[dict] = None):
        """
        Initialize the entire AI pipeline.

        This loads YOLO models and EasyOCR — may take 10-30 seconds
        on first run (downloads models). Subsequent runs use cached models.

        Args:
            config: Optional configuration dictionary with keys:
                - vehicle_confidence (float): Min vehicle detection threshold (default: 0.4)
                - plate_confidence (float): Min plate detection threshold (default: 0.3)
                - ocr_gpu (bool): Use GPU for OCR (default: False)
                - device (str): Inference device 'cpu' or 'cuda' (default: 'cpu')
                - vehicle_model (str): Path to vehicle YOLO model
                - plate_model (str): Path to plate YOLO model
                - min_plate_confidence (float): Discard results below this OCR confidence (default: 0.15)
        """
        config = config or {}

        logger.info("Initializing CityTrack AI ANPR Pipeline...")
        start_time = time.time()

        # Initialize detector (YOLO models)
        self.detector = VehiclePlateDetector(
            vehicle_model_path=config.get("vehicle_model"),
            plate_model_path=config.get("plate_model"),
            vehicle_conf=config.get("vehicle_confidence", 0.4),
            plate_conf=config.get("plate_confidence", 0.3),
            device=config.get("device", "cpu"),
        )

        # Initialize OCR engine
        self.ocr = PlateOCR(gpu=config.get("ocr_gpu", False))

        # Minimum OCR confidence to keep a result
        self.min_plate_confidence = config.get("min_plate_confidence", 0.15)

        elapsed = time.time() - start_time
        logger.info(f"Pipeline initialized in {elapsed:.1f}s")

    def process_frame(
        self,
        image: np.ndarray,
        camera_id: str = "",
        timestamp: Optional[str] = None,
    ) -> list[DetectionResult]:
        """
        Process a single camera frame through the full ANPR pipeline.

        Pipeline: Frame → Vehicle Detection → Plate Detection → OCR → Results

        Args:
            image: BGR image (numpy array) from camera feed.
            camera_id: Camera identifier for metadata (e.g., 'C-01').
            timestamp: ISO 8601 timestamp. Auto-generated if not provided.

        Returns:
            List of DetectionResult, one per successfully recognized plate.
            Empty list if no plates detected/recognized.
        """
        if image is None or image.size == 0:
            logger.warning("Empty image provided to process_frame")
            return []

        if timestamp is None:
            timestamp = datetime.now(timezone.utc).isoformat()

        results = []

        # Stage 1: Detect vehicles
        vehicles = self.detector.detect_vehicles(image)
        logger.debug(f"Detected {len(vehicles)} vehicles in frame")

        # Fallback 1: If no vehicles detected, treat the entire image as a pseudo-vehicle
        # so we still look for plates in the frame.
        if not vehicles:
            h, w = image.shape[:2]
            vehicles = [
                VehicleDetection(
                    vehicle_type="unknown",
                    confidence=1.0,
                    bbox=(0, 0, w, h),
                    crop=image.copy(),
                )
            ]

        for vehicle in vehicles:
            # Stage 2: Detect license plate candidates in vehicle crop
            plates = self.detector.detect_plate(vehicle.crop, vehicle.bbox)

            if not plates:
                logger.debug(
                    f"No plate detected in {vehicle.vehicle_type} "
                    f"at {vehicle.bbox}"
                )
                continue

            # Try candidates in order of score/confidence
            for plate in plates:
                # Stage 3: Run OCR on plate crop
                plate_text, plate_conf = self.ocr.read_plate(plate.crop)

                if not plate_text or plate_conf < self.min_plate_confidence:
                    logger.debug(
                        f"OCR failed or low confidence for candidate: "
                        f"text='{plate_text}', conf={plate_conf:.2f}"
                    )
                    continue

                # Build complete detection result
                result = DetectionResult(
                    plate_text=plate_text,
                    plate_confidence=plate_conf,
                    vehicle_type=vehicle.vehicle_type,
                    vehicle_confidence=vehicle.confidence,
                    vehicle_bbox=vehicle.bbox,
                    plate_bbox=plate.bbox,
                    vehicle_crop=vehicle.crop,
                    plate_crop=plate.crop,
                    timestamp=timestamp,
                    camera_id=camera_id,
                )

                results.append(result)
                logger.info(
                    f"Detection: plate={plate_text}, conf={plate_conf:.2f}, "
                    f"vehicle={vehicle.vehicle_type}, camera={camera_id}"
                )
                break  # Stop searching candidates once we get a valid plate for this vehicle

        # Fallback 2: If no plates were detected, OR all detected plates have low confidence (< 0.5),
        # try to detect plates directly on the full image before running full-image OCR.
        has_high_conf_plate = any(r.plate_confidence >= 0.5 for r in results)
        if not has_high_conf_plate:
            h, w = image.shape[:2]
            direct_plates = self.detector.detect_plate(image, (0, 0, w, h))
            
            # If the YOLO plate detector found a plate directly, try it first!
            if direct_plates:
                for plate in direct_plates:
                    plate_text, plate_conf = self.ocr.read_plate(plate.crop)
                    if plate_text and plate_conf >= self.min_plate_confidence:
                        # Avoid duplicates
                        duplicate = False
                        for r in results:
                            if r.plate_text == plate_text:
                                duplicate = True
                                if plate_conf > r.plate_confidence:
                                    r.plate_confidence = plate_conf
                                break
                        
                        if not duplicate:
                            result = DetectionResult(
                                plate_text=plate_text,
                                plate_confidence=plate_conf,
                                vehicle_type="unknown",
                                vehicle_confidence=1.0,
                                vehicle_bbox=(0, 0, w, h),
                                plate_bbox=plate.bbox,
                                vehicle_crop=image.copy(),
                                plate_crop=plate.crop,
                                timestamp=timestamp,
                                camera_id=camera_id,
                            )
                            results.append(result)
                            logger.info(
                                f"Direct Plate YOLO Fallback: plate={plate_text}, conf={plate_conf:.2f}, camera={camera_id}"
                            )
                            break  # Found a valid plate, stop trying candidates
            
            # Final Fallback: If still no high-confidence plate, run OCR on the full image directly
            has_high_conf_plate_now = any(r.plate_confidence >= 0.5 for r in results)
            if not has_high_conf_plate_now:
                plate_text, plate_conf = self.ocr.read_plate(image)
                if plate_text and plate_conf >= self.min_plate_confidence:
                    duplicate = False
                    for r in results:
                        if r.plate_text == plate_text:
                            duplicate = True
                            if plate_conf > r.plate_confidence:
                                r.plate_confidence = plate_conf
                            break
                    
                    if not duplicate:
                        result = DetectionResult(
                            plate_text=plate_text,
                            plate_confidence=plate_conf,
                            vehicle_type="unknown",
                            vehicle_confidence=1.0,
                            vehicle_bbox=(0, 0, w, h),
                            plate_bbox=(0, 0, w, h),
                            vehicle_crop=image.copy(),
                            plate_crop=image.copy(),
                            timestamp=timestamp,
                            camera_id=camera_id,
                        )
                        results.append(result)
                        logger.info(
                            f"Direct OCR Fallback: plate={plate_text}, conf={plate_conf:.2f}, camera={camera_id}"
                        )

        return results

    def process_video(
        self,
        video_path: str,
        camera_id: str = "",
        frame_skip: int = 5,
        max_frames: Optional[int] = None,
    ) -> Generator[list[DetectionResult], None, None]:
        """
        Process a video file frame by frame, yielding detection results.

        Args:
            video_path: Path to the video file.
            camera_id: Camera identifier for metadata.
            frame_skip: Process every Nth frame (default: 5).
                        Higher = faster but may miss vehicles.
            max_frames: Maximum number of frames to process (None = all).

        Yields:
            List of DetectionResult per processed frame.
        """
        is_stream = str(video_path).startswith(('rtsp://', 'http://', 'https://'))
        if not is_stream and not os.path.exists(video_path):
            raise FileNotFoundError(f"Video file not found: {video_path}")

        logger.info(
            f"Initiating {'live stream' if is_stream else 'video file'} capture: {video_path} "
            f"(TCP forced, skip={frame_skip})"
        )

        frame_count = 0
        processed_count = 0
        last_pts_msec = None
        backoff_sec = 2.0
        max_backoff_sec = 30.0

        while True:
            # Open capture with TCP transport for RTSP
            cap = cv2.VideoCapture(video_path, cv2.CAP_FFMPEG if is_stream else cv2.CAP_ANY)
            if not cap.isOpened():
                if is_stream:
                    logger.warning(
                        f"Stream connection failed ({video_path}). Reconnecting with backoff in {backoff_sec:.1f}s..."
                    )
                    time.sleep(backoff_sec)
                    backoff_sec = min(backoff_sec * 1.5, max_backoff_sec)
                    continue
                else:
                    raise RuntimeError(f"Failed to open video: {video_path}")

            # Connection established - reset backoff
            backoff_sec = 2.0
            consecutive_read_failures = 0

            try:
                while True:
                    ret, frame = cap.read()
                    if not ret:
                        if is_stream:
                            consecutive_read_failures += 1
                            # Tolerate initial decode warnings / GoP sync delays
                            if consecutive_read_failures <= 15:
                                time.sleep(0.04)
                                continue
                            logger.warning(f"Live feed interrupted for {camera_id}. Initiating backoff reconnect...")
                            break
                        else:
                            # End of local video file reached
                            break

                    consecutive_read_failures = 0
                    frame_count += 1

                    # Skip frames
                    if frame_count % frame_skip != 0:
                        continue

                    # Drive all timing from Presentation Time Stamp (PTS), never arrival wall-clock
                    pts_msec = cap.get(cv2.CAP_PROP_POS_MSEC)
                    if pts_msec and pts_msec > 0:
                        # Detect scene discontinuity / stream loop point (e.g. PTS rewinds)
                        if last_pts_msec is not None and pts_msec < (last_pts_msec - 1000.0):
                            logger.info(
                                f"Scene discontinuity / loop cut detected on {camera_id} "
                                f"(PTS jumped from {last_pts_msec/1000.0:.2f}s to {pts_msec/1000.0:.2f}s)"
                            )
                        last_pts_msec = pts_msec
                        timestamp = f"PTS+{pts_msec/1000.0:.3f}s"
                    else:
                        timestamp = datetime.now(timezone.utc).isoformat()

                    # Process the frame
                    results = self.process_frame(frame, camera_id, timestamp)

                    processed_count += 1
                    if results:
                        logger.info(
                            f"Frame {frame_count} ({timestamp}): "
                            f"{len(results)} plates detected"
                        )

                    yield results

                    # Check max frames limit
                    if max_frames and processed_count >= max_frames:
                        logger.info(f"Reached max_frames limit ({max_frames})")
                        return

            finally:
                cap.release()

            # For static file, exit loop once file read completes
            if not is_stream:
                break

            # For live streams, apply backoff before reconnecting
            logger.info(f"Reconnecting to {video_path} in {backoff_sec:.1f}s...")
            time.sleep(backoff_sec)
            backoff_sec = min(backoff_sec * 1.5, max_backoff_sec)

        logger.info(
            f"Video processing complete: "
            f"{processed_count}/{frame_count} frames processed"
        )

    def process_image_file(
        self,
        image_path: str,
        camera_id: str = "",
    ) -> list[DetectionResult]:
        """
        Convenience method to process an image file.

        Args:
            image_path: Path to the image file.
            camera_id: Camera identifier for metadata.

        Returns:
            List of DetectionResult.
        """
        if not os.path.exists(image_path):
            raise FileNotFoundError(f"Image file not found: {image_path}")

        image = cv2.imread(image_path)
        if image is None:
            raise RuntimeError(f"Failed to read image: {image_path}")

        return self.process_frame(image, camera_id)

    def draw_detections(
        self,
        image: np.ndarray,
        results: list[DetectionResult],
    ) -> np.ndarray:
        """
        Draw bounding boxes and labels on an image for visualization.

        Draws:
        - Green boxes around vehicles
        - Blue boxes around license plates
        - Plate text labels above plate boxes

        Args:
            image: Original BGR image.
            results: Detection results from process_frame().

        Returns:
            Annotated image copy (original is not modified).
        """
        annotated = image.copy()

        for result in results:
            # Draw vehicle bounding box (green)
            vx1, vy1, vx2, vy2 = result.vehicle_bbox
            cv2.rectangle(annotated, (vx1, vy1), (vx2, vy2), (0, 255, 0), 2)

            # Vehicle type label
            v_label = f"{result.vehicle_type} {result.vehicle_confidence:.2f}"
            cv2.putText(
                annotated,
                v_label,
                (vx1, vy1 - 8),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.5,
                (0, 255, 0),
                1,
            )

            # Draw plate bounding box (blue)
            px1, py1, px2, py2 = result.plate_bbox
            cv2.rectangle(annotated, (px1, py1), (px2, py2), (255, 165, 0), 2)

            # Plate text label (with background)
            plate_label = f"{result.plate_text} ({result.plate_confidence:.2f})"
            label_size = cv2.getTextSize(
                plate_label, cv2.FONT_HERSHEY_SIMPLEX, 0.6, 2
            )[0]

            # Background rectangle for text
            cv2.rectangle(
                annotated,
                (px1, py1 - label_size[1] - 12),
                (px1 + label_size[0] + 4, py1),
                (255, 165, 0),
                -1,
            )
            cv2.putText(
                annotated,
                plate_label,
                (px1 + 2, py1 - 6),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.6,
                (0, 0, 0),
                2,
            )

        return annotated

    def save_crops(
        self,
        results: list[DetectionResult],
        output_dir: str = "output/crops",
    ) -> list[dict]:
        """
        Save vehicle and plate crops to disk.

        Args:
            results: Detection results from process_frame().
            output_dir: Directory to save crops.

        Returns:
            List of dicts with saved file paths.
        """
        os.makedirs(output_dir, exist_ok=True)
        saved = []

        for i, result in enumerate(results):
            timestamp_str = result.timestamp.replace(":", "-").replace(".", "-")
            base_name = f"{result.camera_id}_{result.plate_text}_{timestamp_str}"

            # Save vehicle crop
            vehicle_path = os.path.join(output_dir, f"{base_name}_vehicle.jpg")
            cv2.imwrite(vehicle_path, result.vehicle_crop)

            # Save plate crop
            plate_path = os.path.join(output_dir, f"{base_name}_plate.jpg")
            cv2.imwrite(plate_path, result.plate_crop)

            saved.append(
                {
                    "plate_text": result.plate_text,
                    "vehicle_crop": vehicle_path,
                    "plate_crop": plate_path,
                }
            )

        return saved
