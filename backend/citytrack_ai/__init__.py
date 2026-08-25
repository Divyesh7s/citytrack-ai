"""
CityTrack AI — ANPR Detection Pipeline

A standalone AI pipeline for Automatic Number Plate Recognition (ANPR)
using YOLOv8 for vehicle/plate detection and EasyOCR for plate text recognition.

Usage:
    from citytrack_ai import ANPRPipeline, DetectionResult

    pipeline = ANPRPipeline()
    results = pipeline.process_frame(image, camera_id="C-01")

    for r in results:
        print(f"Plate: {r.plate_text} | Confidence: {r.plate_confidence:.2f}")
"""

from .pipeline import ANPRPipeline
from .models import DetectionResult, VehicleDetection, PlateDetection

__version__ = "1.0.0"
__all__ = ["ANPRPipeline", "DetectionResult", "VehicleDetection", "PlateDetection"]
