"""
tracking_module/core/kalman_utils.py

Kalman Filter for 2D bounding-box state estimation used by BoT-SORT.

State vector: [cx, cy, aspect_ratio, h, vx, vy, va, vh]
  - (cx, cy)       : centroid of bounding box
  - aspect_ratio   : w/h
  - h              : height
  - (vx, vy, va, vh): velocities of the above

Observation vector: [cx, cy, aspect_ratio, h]
"""

import numpy as np


# --------------------------------------------------------------------- #
#  Kalman Filter matrices (constant velocity model)
# --------------------------------------------------------------------- #

# State-transition matrix (8×8)
_F = np.eye(8, dtype=np.float32)
for i in range(4):
    _F[i, i + 4] = 1.0  # add velocity term

# Observation matrix (4×8): we only observe [cx, cy, ar, h]
_H = np.eye(4, 8, dtype=np.float32)

# Initial state-covariance diagonal weights
_STD_WEIGHT_POSITION = 1.0 / 20
_STD_WEIGHT_VELOCITY = 1.0 / 160


class KalmanBoxTracker:
    """
    Kalman filter tracker for a single bounding box.

    Usage::

        kbt = KalmanBoxTracker(initial_bbox)   # [x1,y1,x2,y2]
        kbt.predict()
        kbt.update(measurement_bbox)
        x1, y1, x2, y2 = kbt.get_state()
    """

    count = 0  # global track counter (resets when module is reloaded)

    def __init__(self, bbox: list[float], frame_rate: int = 30):
        """
        Parameters
        ----------
        bbox      : [x1, y1, x2, y2]
        frame_rate: camera FPS (affects velocity noise scaling)
        """
        KalmanBoxTracker.count += 1

        cx, cy, ar, h = self._bbox_to_z(bbox)
        # State: [cx, cy, ar, h, vx, vy, var, vh]
        self.x = np.array([cx, cy, ar, h, 0, 0, 0, 0], dtype=np.float32)

        # Noise scaling based on frame rate
        dt = 1.0 / frame_rate

        pos_std = _STD_WEIGHT_POSITION * h
        vel_std = _STD_WEIGHT_VELOCITY * h

        # Process noise Q
        self.Q = np.diag(
            np.array(
                [pos_std, pos_std, 1e-2, pos_std,
                 vel_std * dt, vel_std * dt, 1e-5, vel_std * dt],
                dtype=np.float32,
            )
            ** 2
        )

        # Measurement noise R
        self.R = np.diag(
            np.array([pos_std, pos_std, 1e-1, pos_std], dtype=np.float32) ** 2
        )

        # Uncertainty — high initially
        self.P = np.diag(
            np.array(
                [2 * pos_std, 2 * pos_std, 1e-2, 2 * pos_std,
                 10 * vel_std, 10 * vel_std, 1e-5, 10 * vel_std],
                dtype=np.float32,
            )
            ** 2
        )

        self.time_since_update = 0
        self.hits = 1
        self.hit_streak = 1
        self.age = 0

    # ------------------------------------------------------------------ #

    def predict(self, dt: float = 1.0) -> np.ndarray:
        """Advance state one step with elapsed PTS delta dt. Returns predicted bbox [x1,y1,x2,y2]."""
        # Zero-out velocity for aspect ratio if it would flip sign
        if self.x[6] + self.x[2] <= 0:
            self.x[6] = 0

        # Scale state transition by actual PTS delta dt rather than assuming constant arrival time
        if dt != 1.0 and dt > 0:
            F = np.eye(8, dtype=np.float32)
            for i in range(4):
                F[i, i + 4] = float(dt)
        else:
            F = _F

        # State prediction: x = F·x
        self.x = F @ self.x

        # Covariance prediction: P = F·P·Fᵀ + Q
        self.P = F @ self.P @ F.T + self.Q

        self.age += 1
        if self.time_since_update > 0:
            self.hit_streak = 0
        self.time_since_update += 1

        return self.get_state()

    def update(self, bbox: list[float]) -> None:
        """
        Correct state with a new measurement.

        Parameters
        ----------
        bbox : [x1, y1, x2, y2] measured bounding box
        """
        self.time_since_update = 0
        self.hits += 1
        self.hit_streak += 1

        z = np.array(self._bbox_to_z(bbox), dtype=np.float32)

        # Innovation: y = z - H·x
        y = z - _H @ self.x

        # Innovation covariance: S = H·P·Hᵀ + R
        S = _H @ self.P @ _H.T + self.R

        # Kalman gain: K = P·Hᵀ·S⁻¹
        K = self.P @ _H.T @ np.linalg.inv(S)

        # State update: x = x + K·y
        self.x = self.x + K @ y

        # Covariance update: P = (I - K·H)·P
        I_KH = np.eye(8, dtype=np.float32) - K @ _H
        self.P = I_KH @ self.P

    def get_state(self) -> np.ndarray:
        """Return current state as [x1, y1, x2, y2]."""
        return self._z_to_bbox(self.x[:4])

    def get_velocity(self) -> np.ndarray:
        """Return velocity component [vx, vy]."""
        return self.x[4:6].copy()

    # ------------------------------------------------------------------ #
    #  Conversion helpers
    # ------------------------------------------------------------------ #

    @staticmethod
    def _bbox_to_z(bbox: list[float]) -> tuple[float, float, float, float]:
        """[x1,y1,x2,y2] → [cx, cy, aspect_ratio, h]"""
        w = bbox[2] - bbox[0]
        h = bbox[3] - bbox[1]
        cx = bbox[0] + w / 2
        cy = bbox[1] + h / 2
        ar = w / (h + 1e-6)
        return cx, cy, ar, h

    @staticmethod
    def _z_to_bbox(z: np.ndarray) -> np.ndarray:
        """[cx, cy, aspect_ratio, h] → [x1, y1, x2, y2]"""
        cx, cy, ar, h = z
        w = ar * h
        return np.array(
            [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2],
            dtype=np.float32,
        )


# --------------------------------------------------------------------- #
#  Camera Motion Compensation (CMC) — Sparse Optical Flow
# --------------------------------------------------------------------- #

import cv2


class SparseOptFlowCMC:
    """
    Estimates camera motion between frames using Lucas-Kanade sparse
    optical flow on Shi-Tomasi corner features.

    Returns a 2×3 affine warp matrix that maps old track positions
    to their predicted new positions after accounting for camera motion.
    """

    def __init__(
        self,
        downscale: float = 2.0,
        max_features: int = 200,
    ):
        self.downscale = downscale
        self.max_features = max_features
        self._prev_gray: np.ndarray | None = None
        self._prev_keypoints: np.ndarray | None = None

    def apply(self, frame: np.ndarray) -> np.ndarray:
        """
        Parameters
        ----------
        frame : BGR frame (np.ndarray)

        Returns
        -------
        warp_matrix : 2×3 affine matrix (identity if first frame or failure)
        """
        identity = np.eye(2, 3, dtype=np.float32)

        # Downscale for speed
        h, w = frame.shape[:2]
        nh, nw = int(h / self.downscale), int(w / self.downscale)
        gray = cv2.cvtColor(
            cv2.resize(frame, (nw, nh)), cv2.COLOR_BGR2GRAY
        )

        if self._prev_gray is None:
            self._prev_gray = gray
            self._prev_keypoints = cv2.goodFeaturesToTrack(
                gray,
                maxCorners=self.max_features,
                qualityLevel=0.01,
                minDistance=1,
            )
            return identity

        if self._prev_keypoints is None or len(self._prev_keypoints) < 4:
            self._prev_gray = gray
            self._prev_keypoints = cv2.goodFeaturesToTrack(
                gray,
                maxCorners=self.max_features,
                qualityLevel=0.01,
                minDistance=1,
            )
            return identity

        # Track features
        curr_kp, status, _ = cv2.calcOpticalFlowPyrLK(
            self._prev_gray,
            gray,
            self._prev_keypoints,
            None,
        )

        if curr_kp is None or status is None:
            self._prev_gray = gray
            return identity

        prev_good = self._prev_keypoints[status.flatten() == 1]
        curr_good = curr_kp[status.flatten() == 1]

        if len(prev_good) < 4:
            self._prev_gray = gray
            return identity

        # Estimate affine transform (robust to outliers)
        warp, inliers = cv2.estimateAffinePartial2D(
            prev_good, curr_good, method=cv2.RANSAC, ransacReprojThreshold=3
        )

        if warp is None:
            self._prev_gray = gray
            return identity

        # Scale warp back to original resolution
        warp[0, 2] *= self.downscale
        warp[1, 2] *= self.downscale

        # Update state
        self._prev_gray = gray
        self._prev_keypoints = cv2.goodFeaturesToTrack(
            gray,
            maxCorners=self.max_features,
            qualityLevel=0.01,
            minDistance=1,
        )

        return warp.astype(np.float32)

    def reset(self) -> None:
        self._prev_gray = None
        self._prev_keypoints = None


def apply_warp_to_tracks(tracks_bboxes: list[np.ndarray], warp: np.ndarray) -> list[np.ndarray]:
    """
    Warp a list of bounding boxes [x1,y1,x2,y2] by an affine matrix.

    Used after CMC to update predicted track positions.
    """
    if np.allclose(warp, np.eye(2, 3)):
        return tracks_bboxes

    warped = []
    for bbox in tracks_bboxes:
        corners = np.array(
            [[bbox[0], bbox[1]], [bbox[2], bbox[1]],
             [bbox[0], bbox[3]], [bbox[2], bbox[3]]],
            dtype=np.float32,
        ).reshape(-1, 1, 2)
        warped_corners = cv2.transform(corners, warp).reshape(4, 2)
        x1 = warped_corners[:, 0].min()
        y1 = warped_corners[:, 1].min()
        x2 = warped_corners[:, 0].max()
        y2 = warped_corners[:, 1].max()
        warped.append(np.array([x1, y1, x2, y2], dtype=np.float32))
    return warped
