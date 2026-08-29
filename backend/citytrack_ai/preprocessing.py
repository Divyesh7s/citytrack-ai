"""
CityTrack AI — Image Preprocessing Pipeline

Enhances license plate crop images before OCR to maximize accuracy
across challenging real-world conditions (night, rain, angles, dirt).
"""

import cv2
import numpy as np


class PlatePreprocessor:
    """
    Multi-step image preprocessing pipeline for license plate crops.
    Each step targets a specific real-world challenge.
    """

    def __init__(
        self,
        target_height: int = 64,
        clahe_clip: float = 3.0,
        clahe_grid: int = 8,
        bilateral_d: int = 11,
        bilateral_sigma_color: float = 17.0,
        bilateral_sigma_space: float = 17.0,
        adaptive_block_size: int = 11,
        adaptive_c: int = 2,
        padding: int = 5,
    ):
        self.target_height = target_height
        self.clahe_clip = clahe_clip
        self.clahe_grid = clahe_grid
        self.bilateral_d = bilateral_d
        self.bilateral_sigma_color = bilateral_sigma_color
        self.bilateral_sigma_space = bilateral_sigma_space
        self.adaptive_block_size = adaptive_block_size
        self.adaptive_c = adaptive_c
        self.padding = padding

    def preprocess(self, plate_crop: np.ndarray) -> np.ndarray:
        """
        Full preprocessing pipeline.

        Args:
            plate_crop: BGR image of the cropped license plate.

        Returns:
            Preprocessed grayscale image optimized for OCR.
        """
        if plate_crop is None or plate_crop.size == 0:
            raise ValueError("Empty plate crop provided")

        image = plate_crop.copy()

        # Step 1: Resize to standard height (maintains aspect ratio)
        image = self._resize_to_height(image)

        # Step 2: Convert to grayscale
        gray = self._to_grayscale(image)

        # Step 3: CLAHE contrast enhancement
        # Handles: shadows, night shots, uneven lighting
        enhanced = self._apply_clahe(gray)

        # Step 4: Bilateral filter (denoise while preserving edges)
        # Handles: noise from rain, dirt on plates, compression artifacts
        denoised = self._bilateral_filter(enhanced)

        # Step 5: Adaptive thresholding
        # Handles: varied backgrounds, partial occlusion, different plate colors
        binary = self._adaptive_threshold(denoised)

        # Step 6: Deskew correction
        # Handles: angled camera shots, tilted plates
        deskewed = self._deskew(binary)

        # Step 7: Border padding
        # Handles: helps OCR recognize characters at edges
        padded = self._add_padding(deskewed)

        return padded

    def preprocess_light(self, plate_crop: np.ndarray) -> np.ndarray:
        """
        Lighter preprocessing pipeline for deep-learning OCR engines
        (PaddleOCR / EasyOCR), which have their own internal normalization
        and generally do better on lightly-enhanced images than on hard
        binarized ones.

        Args:
            plate_crop: BGR image of the cropped license plate.

        Returns:
            Enhanced BGR image ready for OCR.
        """
        if plate_crop is None or plate_crop.size == 0:
            raise ValueError("Empty plate crop provided")

        image = plate_crop.copy()

        # Resize to standard height
        image = self._resize_to_height(image)

        # Convert to grayscale for enhancement, then back to BGR
        gray = self._to_grayscale(image)

        # CLAHE enhancement
        enhanced = self._apply_clahe(gray)

        # Light denoising
        denoised = cv2.bilateralFilter(enhanced, 5, 10, 10)

        # Add padding
        padded = self._add_padding(denoised)

        return padded

    def preprocess_for_easyocr(self, plate_crop: np.ndarray) -> np.ndarray:
        """Deprecated alias for :meth:`preprocess_light`, kept for backward
        compatibility with older callers/tests."""
        return self.preprocess_light(plate_crop)

    def _resize_to_height(self, image: np.ndarray) -> np.ndarray:
        """
        Resize image to target height while maintaining aspect ratio.

        For very small source crops (e.g. distant/low-res traffic footage,
        where a plate might only be 20-30px tall), scaling straight to the
        normal target_height under-upscales relative to how much detail
        the recognition model needs. In that case we scale up further —
        the extra resolution doesn't create new information, but it does
        give PaddleOCR's internal resizing more pixels to work with
        without repeated lossy resampling, which measurably helps on tiny
        crops.
        """
        h, w = image.shape[:2]
        if h == 0:
            return image

        effective_target = self.target_height
        if h < self.target_height // 2:
            # Crop is much smaller than our usual target — upscale further
            # (up to 2x the normal target height) rather than just hitting
            # the standard target and leaving detail on the table.
            effective_target = min(self.target_height * 2, self.target_height + (self.target_height - h))

        scale = effective_target / h
        new_w = int(w * scale)
        if new_w == 0:
            new_w = 1

        resized = cv2.resize(image, (new_w, effective_target), interpolation=cv2.INTER_CUBIC)

        # Cubic upscaling softens edges; a light unsharp mask counteracts
        # that so character strokes stay crisp instead of blurring
        # together — matters most on small, heavily-upscaled crops.
        if h < self.target_height:
            blurred = cv2.GaussianBlur(resized, (0, 0), sigmaX=1.0)
            resized = cv2.addWeighted(resized, 1.5, blurred, -0.5, 0)

        return resized

    def _to_grayscale(self, image: np.ndarray) -> np.ndarray:
        """Convert to grayscale if needed."""
        if len(image.shape) == 3:
            return cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        return image

    def _apply_clahe(self, gray: np.ndarray) -> np.ndarray:
        """
        Apply Contrast Limited Adaptive Histogram Equalization.
        Dramatically improves contrast in poorly lit or shadowed plates.
        """
        clahe = cv2.createCLAHE(
            clipLimit=self.clahe_clip,
            tileGridSize=(self.clahe_grid, self.clahe_grid),
        )
        return clahe.apply(gray)

    def _bilateral_filter(self, image: np.ndarray) -> np.ndarray:
        """
        Apply bilateral filter for edge-preserving denoising.
        Removes noise (rain, dirt) while keeping character edges sharp.
        """
        return cv2.bilateralFilter(
            image,
            self.bilateral_d,
            self.bilateral_sigma_color,
            self.bilateral_sigma_space,
        )

    def _adaptive_threshold(self, image: np.ndarray) -> np.ndarray:
        """
        Apply adaptive Gaussian thresholding.
        Works across varied lighting conditions and plate background colors.
        """
        return cv2.adaptiveThreshold(
            image,
            255,
            cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
            cv2.THRESH_BINARY,
            self.adaptive_block_size,
            self.adaptive_c,
        )

    def _deskew(self, binary: np.ndarray) -> np.ndarray:
        """
        Correct rotation/skew in the plate image.
        Uses minimum area rectangle to find the text angle.
        """
        coords = np.column_stack(np.where(binary > 0))
        if len(coords) < 10:
            return binary

        # Find minimum area bounding rectangle
        angle = cv2.minAreaRect(coords)[-1]

        # Correct the angle
        if angle < -45:
            angle = -(90 + angle)
        else:
            angle = -angle

        # Only deskew if angle is small (avoid flipping)
        if abs(angle) > 15:
            return binary

        # Apply rotation
        h, w = binary.shape[:2]
        center = (w // 2, h // 2)
        rotation_matrix = cv2.getRotationMatrix2D(center, angle, 1.0)
        rotated = cv2.warpAffine(
            binary,
            rotation_matrix,
            (w, h),
            flags=cv2.INTER_CUBIC,
            borderMode=cv2.BORDER_REPLICATE,
        )
        return rotated

    def _add_padding(self, image: np.ndarray) -> np.ndarray:
        """Add white border padding around the image to help OCR at edges."""
        return cv2.copyMakeBorder(
            image,
            self.padding,
            self.padding,
            self.padding,
            self.padding,
            cv2.BORDER_CONSTANT,
            value=255 if len(image.shape) == 2 else (255, 255, 255),
        )
