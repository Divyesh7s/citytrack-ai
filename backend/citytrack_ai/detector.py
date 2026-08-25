"""
CityTrack AI — Vehicle & License Plate Detector

Two-stage YOLO detection pipeline:
  Stage 1: Detect vehicles in frame (YOLOv8n, COCO pretrained)
  Stage 2: Detect license plate region within each vehicle crop
"""

import os
import logging
from pathlib import Path
from typing import Optional

import cv2
import numpy as np

from .models import VehicleDetection, PlateDetection

logger = logging.getLogger(__name__)

# COCO class IDs for vehicles
VEHICLE_CLASSES = {
    2: "car",
    3: "motorcycle",
    5: "bus",
    7: "truck",
}

# Directory to store downloaded model weights
WEIGHTS_DIR = Path(__file__).parent / "weights"


class VehiclePlateDetector:
    """
    Two-stage YOLO-based detector for vehicles and license plates.

    Stage 1: Uses YOLOv8n (pretrained on COCO) to detect vehicles.
    Stage 2: Uses a plate detection model to find plate regions within
             each vehicle crop. Falls back to OpenCV contour detection
             if the plate model is unavailable.
    """

    def __init__(
        self,
        vehicle_model_path: Optional[str] = None,
        plate_model_path: Optional[str] = None,
        vehicle_conf: float = 0.4,
        plate_conf: float = 0.3,
        device: str = "cpu",
    ):
        """
        Initialize the detector with YOLO models.

        Args:
            vehicle_model_path: Path to vehicle detection model.
                                Defaults to 'yolov8n.pt' (auto-downloaded).
            plate_model_path: Path to plate detection model.
                              If None, tries to auto-download, falls back to OpenCV.
            vehicle_conf: Minimum confidence threshold for vehicle detection.
            plate_conf: Minimum confidence threshold for plate detection.
            device: Inference device ('cpu' or 'cuda').
        """
        from ultralytics import YOLO

        self.vehicle_conf = vehicle_conf
        self.plate_conf = plate_conf
        self.device = device

        # Ensure weights directory exists
        WEIGHTS_DIR.mkdir(parents=True, exist_ok=True)

        # Stage 1: Vehicle detection model (YOLOv8n COCO)
        vehicle_path = vehicle_model_path or "yolov8n.pt"
        logger.info(f"Loading vehicle detection model: {vehicle_path}")
        self.vehicle_model = YOLO(vehicle_path)

        # Stage 2: Plate detection model
        self.plate_model = None
        self._use_opencv_fallback = False

        plate_path = plate_model_path or self._find_plate_model()
        if plate_path:
            logger.info(f"Loading plate detection model: {plate_path}")
            self.plate_model = YOLO(plate_path)
        else:
            logger.warning(
                "No plate detection model found. Using OpenCV fallback. "
                "For better accuracy, download a plate detection model to: "
                f"{WEIGHTS_DIR / 'plate_detect.pt'}"
            )
            self._use_opencv_fallback = True

    def _find_plate_model(self) -> Optional[str]:
        """
        Look for a plate detection model in the weights directory.
        Checks for common naming patterns.
        """
        candidates = [
            WEIGHTS_DIR / "plate_detect.pt",
            WEIGHTS_DIR / "license_plate_detector.pt",
            WEIGHTS_DIR / "plate_yolov8.pt",
            WEIGHTS_DIR / "best.pt",
        ]
        for path in candidates:
            if path.exists():
                return str(path)
        return None

    def detect_vehicles(self, frame: np.ndarray) -> list[VehicleDetection]:
        """
        Detect all vehicles in a frame.

        Args:
            frame: BGR image (numpy array) from camera/video.

        Returns:
            List of VehicleDetection objects, one per detected vehicle.
        """
        results = self.vehicle_model(
            frame,
            conf=self.vehicle_conf,
            device=self.device,
            verbose=False,
        )

        detections = []
        for result in results:
            boxes = result.boxes
            if boxes is None:
                continue

            for box in boxes:
                cls_id = int(box.cls[0])
                if cls_id not in VEHICLE_CLASSES:
                    continue

                conf = float(box.conf[0])
                x1, y1, x2, y2 = map(int, box.xyxy[0].tolist())

                # Clamp to frame boundaries
                h, w = frame.shape[:2]
                x1 = max(0, x1)
                y1 = max(0, y1)
                x2 = min(w, x2)
                y2 = min(h, y2)

                # Skip tiny detections
                if (x2 - x1) < 20 or (y2 - y1) < 20:
                    continue

                crop = frame[y1:y2, x1:x2].copy()

                detections.append(
                    VehicleDetection(
                        vehicle_type=VEHICLE_CLASSES[cls_id],
                        confidence=conf,
                        bbox=(x1, y1, x2, y2),
                        crop=crop,
                    )
                )

        return detections

    def detect_plate(
        self, vehicle_crop: np.ndarray, vehicle_bbox: tuple[int, int, int, int]
    ) -> list[PlateDetection]:
        """
        Detect license plate candidates within a vehicle crop.

        Args:
            vehicle_crop: Cropped vehicle image (BGR numpy array).
            vehicle_bbox: Vehicle bounding box in original image (x1, y1, x2, y2).
                          Used to convert plate bbox to original image coordinates.

        Returns:
            List of PlateDetection sorted by confidence/score descending.
        """
        if self._use_opencv_fallback:
            return self._detect_plate_opencv(vehicle_crop, vehicle_bbox)
        else:
            return self._detect_plate_yolo(vehicle_crop, vehicle_bbox)

    def _detect_plate_yolo(
        self, vehicle_crop: np.ndarray, vehicle_bbox: tuple[int, int, int, int]
    ) -> list[PlateDetection]:
        """Detect plate candidates using YOLO model."""
        results = self.plate_model(
            vehicle_crop,
            conf=self.plate_conf,
            device=self.device,
            verbose=False,
        )

        detections = []

        for result in results:
            boxes = result.boxes
            if boxes is None:
                continue

            for box in boxes:
                conf = float(box.conf[0])

                # Plate bbox in vehicle crop coordinates
                px1, py1, px2, py2 = map(int, box.xyxy[0].tolist())

                # Clamp to crop boundaries
                ch, cw = vehicle_crop.shape[:2]
                px1 = max(0, px1)
                py1 = max(0, py1)
                px2 = min(cw, px2)
                py2 = min(ch, py2)

                if (px2 - px1) < 10 or (py2 - py1) < 5:
                    continue

                plate_crop = vehicle_crop[py1:py2, px1:px2].copy()

                # Convert to original image coordinates
                vx1, vy1 = vehicle_bbox[0], vehicle_bbox[1]
                abs_px1 = vx1 + px1
                abs_py1 = vy1 + py1
                abs_px2 = vx1 + px2
                abs_py2 = vy1 + py2

                detections.append(
                    PlateDetection(
                        bbox=(abs_px1, abs_py1, abs_px2, abs_py2),
                        crop=plate_crop,
                        confidence=conf,
                    )
                )

        # Sort by confidence descending
        detections.sort(key=lambda x: x.confidence, reverse=True)
        return detections

    def _detect_plate_opencv(
        self, vehicle_crop: np.ndarray, vehicle_bbox: tuple[int, int, int, int]
    ) -> list[PlateDetection]:
        """
        Fallback plate detection using OpenCV image processing.
        Uses contour detection with aspect ratio and area filtering
        to find rectangular plate-like regions.
        """
        h, w = vehicle_crop.shape[:2]

        # Focus on the lower half of the vehicle (plates are usually there)
        search_region_top = int(h * 0.3)
        search_region = vehicle_crop[search_region_top:, :]

        # Convert to grayscale
        gray = cv2.cvtColor(search_region, cv2.COLOR_BGR2GRAY)

        # Apply bilateral filter for noise reduction
        filtered = cv2.bilateralFilter(gray, 11, 17, 17)

        # Edge detection
        edges = cv2.Canny(filtered, 30, 200)

        # Dilate to connect edge fragments
        kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (3, 3))
        dilated = cv2.dilate(edges, kernel, iterations=1)

        # Find contours
        contours, _ = cv2.findContours(
            dilated, cv2.RETR_TREE, cv2.CHAIN_APPROX_SIMPLE
        )

        candidates = []

        for contour in contours:
            area = cv2.contourArea(contour)

            # Filter by area (plate should be a reasonable size)
            min_area = (w * h) * 0.001  # At least 0.1% of vehicle area
            max_area = (w * h) * 0.25   # At most 25% of vehicle area

            if area < min_area or area > max_area:
                continue

            # Approximate contour to polygon
            peri = cv2.arcLength(contour, True)
            approx = cv2.approxPolyDP(contour, 0.02 * peri, True)

            # License plates are roughly rectangular (4+ corners)
            if len(approx) < 4:
                continue

            # Get bounding rectangle
            rx, ry, rw, rh = cv2.boundingRect(approx)

            # Check aspect ratio (Indian plates are typically 2:1 to 5:1)
            if rh == 0:
                continue
            aspect_ratio = rw / rh

            if aspect_ratio < 1.5 or aspect_ratio > 6.0:
                continue

            # Score based on how plate-like this region is
            # Ideal aspect ratio for Indian plates is ~3.5:1
            aspect_score = 1.0 - abs(aspect_ratio - 3.5) / 3.5
            area_score = min(area / (w * h * 0.05), 1.0)
            score = aspect_score * 0.6 + area_score * 0.4

            # Convert coordinates back to vehicle crop space
            plate_y1 = search_region_top + ry
            plate_y2 = search_region_top + ry + rh
            plate_x1 = rx
            plate_x2 = rx + rw

            plate_crop = vehicle_crop[plate_y1:plate_y2, plate_x1:plate_x2].copy()

            if plate_crop.size == 0:
                continue

            # Convert to original image coordinates
            vx1, vy1 = vehicle_bbox[0], vehicle_bbox[1]
            abs_x1 = vx1 + plate_x1
            abs_y1 = vy1 + plate_y1
            abs_x2 = vx1 + plate_x2
            abs_y2 = vy1 + plate_y2

            candidates.append(
                (
                    PlateDetection(
                        bbox=(abs_x1, abs_y1, abs_x2, abs_y2),
                        crop=plate_crop,
                        confidence=score * 0.7,  # Lower confidence for OpenCV fallback
                    ),
                    score,
                )
            )

        # Sort candidates by score descending
        candidates.sort(key=lambda x: x[1], reverse=True)
        return [c[0] for c in candidates]

    def draw_vehicle_boxes(
        self, frame: np.ndarray, detections: list[VehicleDetection]
    ) -> np.ndarray:
        """
        Draw vehicle bounding boxes on the frame (for visualization).

        Args:
            frame: Original BGR image.
            detections: List of vehicle detections.

        Returns:
            Annotated image copy.
        """
        annotated = frame.copy()
        for det in detections:
            x1, y1, x2, y2 = det.bbox
            color = (0, 255, 0)  # Green for vehicles
            cv2.rectangle(annotated, (x1, y1), (x2, y2), color, 2)

            label = f"{det.vehicle_type} {det.confidence:.2f}"
            label_size = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.5, 1)[0]
            cv2.rectangle(
                annotated,
                (x1, y1 - label_size[1] - 10),
                (x1 + label_size[0], y1),
                color,
                -1,
            )
            cv2.putText(
                annotated,
                label,
                (x1, y1 - 5),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.5,
                (0, 0, 0),
                1,
            )

        return annotated
