"""
CityTrack AI — Pipeline Unit Tests

Tests for each component of the ANPR pipeline.
Run: python -m pytest test_pipeline.py -v
"""

import sys
import types

# Polyfill imghdr and numpy.sctypes for Python 3.13 and NumPy 2.x compatibility with PaddleOCR
if 'imghdr' not in sys.modules:
    imghdr = types.ModuleType('imghdr')
    def what(file, h=None):
        if h is not None:
            data = h[:32]
        elif isinstance(file, (str, bytes)):
            try:
                with open(file, 'rb') as f:
                    data = f.read(32)
            except Exception:
                return None
        else:
            return None
        if data.startswith(b'\xff\xd8\xff'): return 'jpeg'
        if data.startswith(b'\x89PNG\r\n\x1a\n'): return 'png'
        if data.startswith(b'GIF87a') or data.startswith(b'GIF89a'): return 'gif'
        if data.startswith(b'RIFF') and data[8:12] == b'WEBP': return 'webp'
        return None
    imghdr.what = what
    sys.modules['imghdr'] = imghdr

import numpy as np
if not hasattr(np, 'sctypes'):
    np.sctypes = {
        'int': [np.int8, np.int16, np.int32, np.int64],
        'uint': [np.uint8, np.uint16, np.uint32, np.uint64],
        'float': [np.float16, np.float32, np.float64],
        'complex': [np.complex64, np.complex128],
        'others': [bool, object, str, bytes, getattr(np, 'void', None)]
    }

import os
import re
import tempfile
from unittest.mock import patch, MagicMock

import cv2
import numpy as np
import pytest


# ============================================================
# Test: Data Models
# ============================================================

class TestDetectionResult:
    """Tests for the DetectionResult dataclass."""

    def test_creation(self):
        """Test creating a DetectionResult with all fields."""
        from citytrack_ai.models import DetectionResult

        result = DetectionResult(
            plate_text="GJ01AB1234",
            plate_confidence=0.95,
            vehicle_type="car",
            vehicle_confidence=0.87,
            vehicle_bbox=(100, 200, 400, 500),
            plate_bbox=(150, 400, 350, 450),
            vehicle_crop=np.zeros((300, 300, 3), dtype=np.uint8),
            plate_crop=np.zeros((50, 200, 3), dtype=np.uint8),
            timestamp="2025-05-10T08:15:00Z",
            camera_id="C-01",
        )

        assert result.plate_text == "GJ01AB1234"
        assert result.plate_confidence == 0.95
        assert result.vehicle_type == "car"
        assert result.camera_id == "C-01"

    def test_to_dict(self):
        """Test serialization to dict (without numpy arrays)."""
        from citytrack_ai.models import DetectionResult

        result = DetectionResult(
            plate_text="GJ01AB1234",
            plate_confidence=0.9567,
            vehicle_type="car",
            vehicle_confidence=0.8712,
            vehicle_bbox=(100, 200, 400, 500),
            plate_bbox=(150, 400, 350, 450),
            vehicle_crop=np.zeros((300, 300, 3), dtype=np.uint8),
            plate_crop=np.zeros((50, 200, 3), dtype=np.uint8),
            timestamp="2025-05-10T08:15:00Z",
            camera_id="C-01",
        )

        d = result.to_dict()
        assert isinstance(d, dict)
        assert d["plate_text"] == "GJ01AB1234"
        assert d["plate_confidence"] == 0.9567
        assert "vehicle_crop" not in d  # Numpy arrays excluded
        assert "plate_crop" not in d
        assert isinstance(d["vehicle_bbox"], list)

    def test_repr(self):
        """Test string representation."""
        from citytrack_ai.models import DetectionResult

        result = DetectionResult(
            plate_text="MH12DE5678",
            plate_confidence=0.88,
            vehicle_type="truck",
            vehicle_confidence=0.92,
            vehicle_bbox=(0, 0, 100, 100),
            plate_bbox=(10, 80, 90, 100),
            vehicle_crop=np.zeros((100, 100, 3), dtype=np.uint8),
            plate_crop=np.zeros((20, 80, 3), dtype=np.uint8),
            timestamp="2025-05-10T08:15:00Z",
            camera_id="C-42",
        )

        repr_str = repr(result)
        assert "MH12DE5678" in repr_str
        assert "truck" in repr_str
        assert "C-42" in repr_str


# ============================================================
# Test: Preprocessing
# ============================================================

class TestPlatePreprocessor:
    """Tests for the image preprocessing pipeline."""

    def test_preprocess_returns_valid_image(self):
        """Test that preprocessing produces a valid output image."""
        from citytrack_ai.preprocessing import PlatePreprocessor

        preprocessor = PlatePreprocessor()
        # Create a synthetic plate-like image
        plate = np.random.randint(0, 255, (40, 160, 3), dtype=np.uint8)

        result = preprocessor.preprocess(plate)
        assert result is not None
        assert result.size > 0
        assert len(result.shape) == 2  # Should be grayscale

    def test_preprocess_for_easyocr(self):
        """Test the lighter EasyOCR preprocessing."""
        from citytrack_ai.preprocessing import PlatePreprocessor

        preprocessor = PlatePreprocessor()
        plate = np.random.randint(0, 255, (40, 160, 3), dtype=np.uint8)

        result = preprocessor.preprocess_for_easyocr(plate)
        assert result is not None
        assert result.size > 0

    def test_preprocess_handles_small_images(self):
        """Test preprocessing with very small input."""
        from citytrack_ai.preprocessing import PlatePreprocessor

        preprocessor = PlatePreprocessor()
        small = np.random.randint(0, 255, (5, 20, 3), dtype=np.uint8)

        result = preprocessor.preprocess(small)
        assert result is not None
        assert result.size > 0

    def test_preprocess_empty_image_raises(self):
        """Test that empty image raises ValueError."""
        from citytrack_ai.preprocessing import PlatePreprocessor

        preprocessor = PlatePreprocessor()

        with pytest.raises(ValueError):
            preprocessor.preprocess(np.array([]))

    def test_resize_maintains_aspect_ratio(self):
        """Test that resize preserves aspect ratio."""
        from citytrack_ai.preprocessing import PlatePreprocessor

        preprocessor = PlatePreprocessor(target_height=64)
        plate = np.zeros((40, 160, 3), dtype=np.uint8)  # 4:1 ratio

        resized = preprocessor._resize_to_height(plate)
        h, w = resized.shape[:2]
        assert h == 64
        # Width should scale proportionally (160 * 64/40 = 256)
        assert abs(w - 256) <= 1

    def test_resize_upscales_further_for_very_small_crops(self):
        """Regression test: a very small source crop (e.g. a distant
        motorcycle plate in a low-res photo) should be upscaled beyond
        the normal target_height, not just up to it, so the recognition
        model gets more pixels to work with instead of losing detail."""
        from citytrack_ai.preprocessing import PlatePreprocessor

        preprocessor = PlatePreprocessor(target_height=64)
        tiny_plate = np.zeros((25, 48, 3), dtype=np.uint8)  # ~ real-world tiny crop

        resized = preprocessor._resize_to_height(tiny_plate)
        h, w = resized.shape[:2]
        assert h > 64, "small crops should be upscaled beyond the normal target height"
        assert abs(w / h - 48 / 25) < 0.05, "aspect ratio must still be preserved"

    def test_grayscale_conversion(self):
        """Test BGR to grayscale conversion."""
        from citytrack_ai.preprocessing import PlatePreprocessor

        preprocessor = PlatePreprocessor()

        # BGR input
        bgr = np.zeros((40, 160, 3), dtype=np.uint8)
        gray = preprocessor._to_grayscale(bgr)
        assert len(gray.shape) == 2

        # Already grayscale
        gray_input = np.zeros((40, 160), dtype=np.uint8)
        result = preprocessor._to_grayscale(gray_input)
        assert len(result.shape) == 2

    def test_padding_adds_border(self):
        """Test that padding increases image dimensions."""
        from citytrack_ai.preprocessing import PlatePreprocessor

        padding = 10
        preprocessor = PlatePreprocessor(padding=padding)
        image = np.zeros((40, 160), dtype=np.uint8)

        padded = preprocessor._add_padding(image)
        assert padded.shape[0] == 40 + 2 * padding
        assert padded.shape[1] == 160 + 2 * padding


# ============================================================
# Test: OCR Engine (Indian Plate Correction)
# ============================================================

class TestPlateOCRCorrection:
    """Tests for Indian plate format correction logic (no EasyOCR needed)."""

    def _get_ocr_instance(self):
        """Create a PlateOCR instance with mocked PaddleOCR reader."""
        with patch("paddleocr.PaddleOCR"):
            from citytrack_ai.ocr_engine import PlateOCR
            ocr = PlateOCR.__new__(PlateOCR)
            ocr.INDIAN_PLATE_PATTERN = PlateOCR.INDIAN_PLATE_PATTERN
            ocr.INDIAN_PLATE_RELAXED = PlateOCR.INDIAN_PLATE_RELAXED
            ocr.CHAR_CORRECTIONS = PlateOCR.CHAR_CORRECTIONS
            return ocr

    def test_clean_raw_text(self):
        """Test cleaning OCR output."""
        ocr = self._get_ocr_instance()

        assert ocr._clean_raw_text("GJ 01 AB 1234") == "GJ01AB1234"
        assert ocr._clean_raw_text("gj-01-ab-1234") == "GJ01AB1234"
        assert ocr._clean_raw_text("GJ.01.AB.1234") == "GJ01AB1234"
        assert ocr._clean_raw_text("  GJ01AB1234  ") == "GJ01AB1234"
        
        # Test HSRP prefix stripping
        assert ocr._clean_raw_text("INDDL7CQ1939") == "DL7CQ1939"
        assert ocr._clean_raw_text("JNDDL7CQ1939") == "DL7CQ1939"
        assert ocr._clean_raw_text("1NDDL7CQ1939") == "DL7CQ1939"
        assert ocr._clean_raw_text("NDDL7CQ1939") == "DL7CQ1939"
        assert ocr._clean_raw_text("IINDDL7CQ1939") == "DL7CQ1939"
        assert ocr._clean_raw_text("ICDLZCQ1939") == "DLZCQ1939"
        assert ocr._clean_raw_text("JCDLZCQ1939") == "DLZCQ1939"

    def test_correct_indian_plate_digit_letter_swap(self):
        """Test correction of common character misreads."""
        ocr = self._get_ocr_instance()

        # I should become 1 in the number section (unambiguous — number
        # section is always the last 4 chars regardless of district length)
        assert ocr._correct_indian_plate("GJ01AB12B4") == "GJ01AB1284"

        # Text that already parses as a valid plate (e.g. single-digit
        # district) must be trusted as-is, not force-mangled into a
        # 2-digit-district reading.
        assert ocr._correct_indian_plate("DL1ZC5678") == "DL1ZC5678"

        # 0 should become O in letter positions
        assert ocr._correct_indian_plate("GJ01A81234") == "GJ01AB1234"

    def test_validate_plate_valid(self):
        """Test validation of correct Indian plate formats."""
        ocr = self._get_ocr_instance()

        assert ocr._validate_plate("GJ01AB1234") is True
        assert ocr._validate_plate("MH12DE5678") is True
        assert ocr._validate_plate("DL4CAF1234") is True
        assert ocr._validate_plate("KA01A1234") is True

    def test_validate_plate_invalid(self):
        """Test rejection of invalid plate formats."""
        ocr = self._get_ocr_instance()

        assert ocr._validate_plate("") is False
        assert ocr._validate_plate("ABC") is False
        assert ocr._validate_plate("1234567890") is False
        assert ocr._validate_plate("GJAB011234") is False

    def test_validate_plate_bh_series(self):
        """BH-series plates (YY BH #### X) are a different format from
        the standard state-code plates and must validate separately."""
        ocr = self._get_ocr_instance()

        assert ocr._validate_plate("22BH1234A") is True
        assert ocr._validate_plate("05BH9999Z") is True

    def test_correct_indian_plate_does_not_corrupt_single_digit_district(self):
        """Regression test: real Indian plates can have a 1-digit district
        code (e.g. Delhi's "DL1CAB1234"). The corrector must not blindly
        force positions 2-3 into digits and mangle a valid letter there."""
        ocr = self._get_ocr_instance()

        assert ocr._correct_indian_plate("DL1ZC5678") == "DL1ZC5678"
        assert ocr._correct_indian_plate("DL1CAB1234") == "DL1CAB1234"

    def test_extract_plate_info(self):
        """Test parsing plate into components."""
        ocr = self._get_ocr_instance()

        info = ocr.extract_plate_info("GJ01AB1234")
        assert info["state_code"] == "GJ"
        assert info["district_code"] == "01"
        assert info["series"] == "AB"
        assert info["number"] == "1234"

    def test_extract_plate_info_invalid(self):
        """Test parsing invalid plate returns empty dict."""
        ocr = self._get_ocr_instance()
        assert ocr.extract_plate_info("INVALID") == {}

    def test_extract_plate_info_single_digit_district(self):
        """Regression test: fixed-position slicing used to mis-split a
        1-digit-district plate, e.g. district_code='1C' instead of '1'
        for 'DL1CAB1234'. Must use the actual regex match, not slicing."""
        ocr = self._get_ocr_instance()

        info = ocr.extract_plate_info("DL1CAB1234")
        assert info["state_code"] == "DL"
        assert info["district_code"] == "1"
        assert info["series"] == "CAB"
        assert info["number"] == "1234"

    def test_extract_plate_info_bh_series(self):
        """BH-series plates parse into a distinct shape (no state/district)."""
        ocr = self._get_ocr_instance()

        info = ocr.extract_plate_info("22BH1234A")
        assert info["format"] == "bh_series"
        assert info["year_code"] == "22"
        assert info["number"] == "1234"
        assert info["suffix"] == "A"

    def test_order_lines_two_line_plate(self):
        """Regression test: Indian two-wheeler plates are almost always
        printed as two stacked rows (e.g. 'OD33' / 'N9333'). The detector
        returns these as two separate boxes, possibly out of order; a
        plain x-coordinate sort scrambles them into garbage. Rows must
        be read top-to-bottom, then left-to-right within each row."""
        ocr = self._get_ocr_instance()

        top_row_box = [[10, 5], [90, 5], [90, 30], [10, 30]]
        bottom_row_box = [[10, 35], [100, 35], [100, 60], [10, 60]]

        # Detector returns them out of order (bottom row first)
        lines = [
            [bottom_row_box, ("N9333", 0.9)],
            [top_row_box, ("OD33", 0.95)],
        ]

        ordered = ocr._order_lines_reading_order(lines)
        result = "".join(text for _, (text, _) in ordered)
        assert result == "OD33N9333"

    def test_order_lines_single_line_plate_unaffected(self):
        """Single-line plates (e.g. cars) must still read purely left-to-right."""
        ocr = self._get_ocr_instance()

        left_frag = [[10, 10], [50, 10], [50, 30], [10, 30]]
        right_frag = [[55, 10], [120, 10], [120, 30], [55, 30]]

        lines = [
            [right_frag, ("CZ2905", 0.95)],
            [left_frag, ("OD02", 0.95)],
        ]

        ordered = ocr._order_lines_reading_order(lines)
        result = "".join(text for _, (text, _) in ordered)
        assert result == "OD02CZ2905"


# ============================================================
# Test: Detector (unit tests with mocked YOLO)
# ============================================================

class TestVehiclePlateDetector:
    """Tests for vehicle detection logic with mocked YOLO models."""

    def test_opencv_fallback_plate_detection(self):
        """Test that OpenCV fallback produces plate-like regions."""
        from citytrack_ai.detector import VehiclePlateDetector

        # Create a synthetic image with a bright rectangle (plate-like)
        vehicle_crop = np.zeros((200, 300, 3), dtype=np.uint8)
        # Draw a white rectangle in the lower portion (simulating a plate)
        cv2.rectangle(vehicle_crop, (80, 140), (220, 170), (255, 255, 255), -1)
        # Add some text-like patterns
        cv2.putText(
            vehicle_crop, "GJ01AB1234", (85, 165),
            cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 0, 0), 1,
        )

        # Create detector instance with mocked YOLO
        detector = VehiclePlateDetector.__new__(VehiclePlateDetector)
        detector._use_opencv_fallback = True

        result = detector._detect_plate_opencv(
            vehicle_crop, vehicle_bbox=(100, 100, 400, 300)
        )

        assert isinstance(result, list)
        if result:
            assert hasattr(result[0], "crop")


# ============================================================
# Test: Pipeline Integration (with mocked models)
# ============================================================

class TestANPRPipelineIntegration:
    """Integration tests for the full pipeline with mocked AI models."""

    def test_process_frame_empty_image(self):
        """Test that empty image returns empty results."""
        from citytrack_ai.pipeline import ANPRPipeline

        # Mock the pipeline internals
        pipeline = ANPRPipeline.__new__(ANPRPipeline)
        pipeline.detector = MagicMock()
        pipeline.ocr = MagicMock()
        pipeline.min_plate_confidence = 0.15

        result = pipeline.process_frame(np.array([]))
        assert result == []

    def test_process_frame_no_vehicles(self):
        """Test frame with no vehicle detections."""
        from citytrack_ai.pipeline import ANPRPipeline

        pipeline = ANPRPipeline.__new__(ANPRPipeline)
        pipeline.detector = MagicMock()
        pipeline.detector.detect_vehicles.return_value = []
        pipeline.detector.detect_plate.return_value = None
        pipeline.ocr = MagicMock()
        pipeline.ocr.read_plate.return_value = ("", 0.0)
        pipeline.min_plate_confidence = 0.15

        frame = np.zeros((480, 640, 3), dtype=np.uint8)
        results = pipeline.process_frame(frame, camera_id="C-01")
        assert results == []

    def test_process_frame_with_detections(self):
        """Test frame with mocked vehicle and plate detections."""
        from citytrack_ai.pipeline import ANPRPipeline
        from citytrack_ai.models import VehicleDetection, PlateDetection

        pipeline = ANPRPipeline.__new__(ANPRPipeline)
        pipeline.min_plate_confidence = 0.15

        # Mock vehicle detection
        mock_vehicle = VehicleDetection(
            vehicle_type="car",
            confidence=0.85,
            bbox=(100, 100, 400, 400),
            crop=np.zeros((300, 300, 3), dtype=np.uint8),
        )

        # Mock plate detection
        mock_plate = PlateDetection(
            bbox=(150, 350, 350, 400),
            crop=np.zeros((50, 200, 3), dtype=np.uint8),
            confidence=0.78,
        )

        pipeline.detector = MagicMock()
        pipeline.detector.detect_vehicles.return_value = [mock_vehicle]
        pipeline.detector.detect_plate.return_value = [mock_plate]

        pipeline.ocr = MagicMock()
        pipeline.ocr.read_plate.return_value = ("GJ01AB1234", 0.92)

        frame = np.zeros((480, 640, 3), dtype=np.uint8)
        results = pipeline.process_frame(frame, camera_id="C-42")

        assert len(results) == 1
        assert results[0].plate_text == "GJ01AB1234"
        assert results[0].plate_confidence == 0.92
        assert results[0].vehicle_type == "car"
        assert results[0].camera_id == "C-42"

    def test_process_frame_low_ocr_confidence_filtered(self):
        """Test that low-confidence OCR results are filtered out."""
        from citytrack_ai.pipeline import ANPRPipeline
        from citytrack_ai.models import VehicleDetection, PlateDetection

        pipeline = ANPRPipeline.__new__(ANPRPipeline)
        pipeline.min_plate_confidence = 0.15

        mock_vehicle = VehicleDetection(
            vehicle_type="car",
            confidence=0.85,
            bbox=(100, 100, 400, 400),
            crop=np.zeros((300, 300, 3), dtype=np.uint8),
        )
        mock_plate = PlateDetection(
            bbox=(150, 350, 350, 400),
            crop=np.zeros((50, 200, 3), dtype=np.uint8),
            confidence=0.78,
        )

        pipeline.detector = MagicMock()
        pipeline.detector.detect_vehicles.return_value = [mock_vehicle]
        pipeline.detector.detect_plate.return_value = [mock_plate]

        # Low confidence OCR
        pipeline.ocr = MagicMock()
        pipeline.ocr.read_plate.return_value = ("GJ01AB1234", 0.05)

        frame = np.zeros((480, 640, 3), dtype=np.uint8)
        results = pipeline.process_frame(frame)

        assert len(results) == 0  # Filtered out due to low confidence

    def test_draw_detections(self):
        """Test that draw_detections produces a valid annotated image."""
        from citytrack_ai.pipeline import ANPRPipeline
        from citytrack_ai.models import DetectionResult

        pipeline = ANPRPipeline.__new__(ANPRPipeline)

        frame = np.zeros((480, 640, 3), dtype=np.uint8)
        results = [
            DetectionResult(
                plate_text="GJ01AB1234",
                plate_confidence=0.92,
                vehicle_type="car",
                vehicle_confidence=0.85,
                vehicle_bbox=(100, 100, 400, 400),
                plate_bbox=(150, 350, 350, 400),
                vehicle_crop=np.zeros((300, 300, 3), dtype=np.uint8),
                plate_crop=np.zeros((50, 200, 3), dtype=np.uint8),
                timestamp="2025-05-10T08:15:00Z",
                camera_id="C-01",
            )
        ]

        annotated = pipeline.draw_detections(frame, results)
        assert annotated is not None
        assert annotated.shape == frame.shape
        # Original should not be modified
        assert np.array_equal(frame, np.zeros_like(frame))

    def test_save_crops(self):
        """Test saving vehicle and plate crops to disk."""
        from citytrack_ai.pipeline import ANPRPipeline
        from citytrack_ai.models import DetectionResult

        pipeline = ANPRPipeline.__new__(ANPRPipeline)

        results = [
            DetectionResult(
                plate_text="GJ01AB1234",
                plate_confidence=0.92,
                vehicle_type="car",
                vehicle_confidence=0.85,
                vehicle_bbox=(100, 100, 400, 400),
                plate_bbox=(150, 350, 350, 400),
                vehicle_crop=np.ones((100, 100, 3), dtype=np.uint8) * 128,
                plate_crop=np.ones((30, 100, 3), dtype=np.uint8) * 200,
                timestamp="2025-05-10T08:15:00Z",
                camera_id="C-01",
            )
        ]

        with tempfile.TemporaryDirectory() as tmpdir:
            saved = pipeline.save_crops(results, tmpdir)

            assert len(saved) == 1
            assert os.path.exists(saved[0]["vehicle_crop"])
            assert os.path.exists(saved[0]["plate_crop"])

    def test_process_image_file_not_found(self):
        """Test that missing image file raises FileNotFoundError."""
        from citytrack_ai.pipeline import ANPRPipeline

        pipeline = ANPRPipeline.__new__(ANPRPipeline)
        pipeline.detector = MagicMock()
        pipeline.ocr = MagicMock()

        with pytest.raises(FileNotFoundError):
            pipeline.process_image_file("nonexistent_image.jpg")

    def test_process_video_not_found(self):
        """Test that missing video file raises FileNotFoundError."""
        from citytrack_ai.pipeline import ANPRPipeline

        pipeline = ANPRPipeline.__new__(ANPRPipeline)
        pipeline.detector = MagicMock()
        pipeline.ocr = MagicMock()

        with pytest.raises(FileNotFoundError):
            list(pipeline.process_video("nonexistent_video.mp4"))


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
