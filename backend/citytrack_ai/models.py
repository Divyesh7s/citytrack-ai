"""
CityTrack AI — Data Models

Pure Python dataclasses representing detection results.
These are the interface contract between the AI pipeline and the backend.
No database or framework dependencies.
"""

from dataclasses import dataclass, field
from typing import Optional

import numpy as np


@dataclass
class VehicleDetection:
    """A single vehicle detected in a frame."""

    vehicle_type: str
    """Vehicle class: 'car', 'motorcycle', 'bus', or 'truck'."""

    confidence: float
    """YOLO detection confidence (0.0 - 1.0)."""

    bbox: tuple[int, int, int, int]
    """Bounding box in original image coordinates (x1, y1, x2, y2)."""

    crop: np.ndarray
    """Cropped vehicle image (BGR numpy array)."""


@dataclass
class PlateDetection:
    """A license plate region detected within a vehicle crop."""

    bbox: tuple[int, int, int, int]
    """Bounding box relative to the original image (x1, y1, x2, y2)."""

    crop: np.ndarray
    """Cropped plate image (BGR numpy array)."""

    confidence: float
    """YOLO detection confidence for the plate region (0.0 - 1.0)."""


@dataclass
class DetectionResult:
    """
    Complete detection result for one vehicle+plate pair.
    This is the primary output of ANPRPipeline.process_frame().

    The backend developer receives a list of these and stores them
    in the database, checks blacklists, generates alerts, etc.
    """

    plate_text: str
    """Recognized license plate text, e.g. 'GJ01AB1234'."""

    plate_confidence: float
    """OCR confidence score (0.0 - 1.0)."""

    vehicle_type: str
    """Vehicle class: 'car', 'motorcycle', 'bus', or 'truck'."""

    vehicle_confidence: float
    """YOLO vehicle detection confidence (0.0 - 1.0)."""

    vehicle_bbox: tuple[int, int, int, int]
    """Vehicle bounding box in original image (x1, y1, x2, y2)."""

    plate_bbox: tuple[int, int, int, int]
    """Plate bounding box in original image (x1, y1, x2, y2)."""

    vehicle_crop: np.ndarray
    """Cropped vehicle image (BGR numpy array)."""

    plate_crop: np.ndarray
    """Cropped plate image (BGR numpy array)."""

    timestamp: str
    """ISO 8601 timestamp of when the detection was made."""

    camera_id: str = ""
    """Camera identifier passed through from the caller."""

    def to_dict(self) -> dict:
        """
        Serialize to a JSON-safe dictionary.
        Numpy arrays are excluded — use save_crops() for image data.
        """
        return {
            "plate_text": self.plate_text,
            "plate_confidence": round(self.plate_confidence, 4),
            "vehicle_type": self.vehicle_type,
            "vehicle_confidence": round(self.vehicle_confidence, 4),
            "vehicle_bbox": list(self.vehicle_bbox),
            "plate_bbox": list(self.plate_bbox),
            "timestamp": self.timestamp,
            "camera_id": self.camera_id,
        }

    def __repr__(self) -> str:
        return (
            f"DetectionResult(plate='{self.plate_text}', "
            f"conf={self.plate_confidence:.2f}, "
            f"vehicle='{self.vehicle_type}', "
            f"camera='{self.camera_id}')"
        )
