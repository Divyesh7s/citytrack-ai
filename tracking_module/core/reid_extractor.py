"""
tracking_module/core/reid_extractor.py

Vehicle Re-Identification Embedding Extractor using OSNet-x1.0.
Extracts 512-dimensional L2-normalized appearance embeddings from
vehicle bounding box crops.
"""

from __future__ import annotations

import logging
from collections import defaultdict, deque
from typing import Optional

import cv2
import numpy as np
import torch
import torch.nn.functional as F
import torchvision.transforms as T

log = logging.getLogger(__name__)


class ReIDExtractor:
    """
    Wraps a torchreid OSNet model for vehicle crop embedding.
    Falls back to ResNet-50 if torchreid is not installed.
    """

    def __init__(
        self,
        model_name: str = "osnet_x1_0",
        weights: str = "auto",
        device: str = "cuda",
        input_size: tuple = (256, 128),
        embedding_dim: int = 512,
        rolling_mean: int = 5,
    ):
        self.device = torch.device(device if torch.cuda.is_available() else "cpu")
        self.input_size = input_size
        self.embedding_dim = embedding_dim
        self.rolling_mean = rolling_mean

        log.info(f"[ReIDExtractor] Initialising {model_name} on {self.device}")
        self.model = self._load_model(model_name, weights)
        self.model.eval()

        self.transform = T.Compose([
            T.ToPILImage(),
            T.Resize(input_size),
            T.ToTensor(),
            T.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
        ])

        self._emb_buffer: dict = defaultdict(lambda: deque(maxlen=rolling_mean))

    def extract(self, frame, bbox, camera_id: str, track_id: int):
        crop = self._crop_bbox(frame, bbox)
        if crop is None:
            return np.zeros(self.embedding_dim, dtype=np.float32)
        emb = self._forward(crop)
        self._emb_buffer[(camera_id, track_id)].append(emb)
        mean_emb = np.mean(self._emb_buffer[(camera_id, track_id)], axis=0)
        norm = np.linalg.norm(mean_emb)
        if norm > 0:
            mean_emb = mean_emb / norm
        return mean_emb.astype(np.float32)

    def extract_batch(self, frames_and_tracks: list) -> dict:
        if not frames_and_tracks:
            return {}
        crops = []
        keys = []
        for item in frames_and_tracks:
            crop = self._crop_bbox(item["frame"], item["bbox"])
            if crop is not None:
                crops.append(self.transform(cv2.cvtColor(crop, cv2.COLOR_BGR2RGB)))
                keys.append((item["camera_id"], item["track_id"]))
        if not crops:
            return {}
        batch = torch.stack(crops).to(self.device)
        with torch.no_grad():
            embeddings = self.model(batch)
            embeddings = F.normalize(embeddings, p=2, dim=1)
        embeddings = embeddings.cpu().numpy()
        results = {}
        for key, emb in zip(keys, embeddings):
            self._emb_buffer[key].append(emb)
            mean_emb = np.mean(self._emb_buffer[key], axis=0)
            norm = np.linalg.norm(mean_emb)
            if norm > 0:
                mean_emb = mean_emb / norm
            results[key] = mean_emb.astype(np.float32)
        return results

    def clear_buffer(self, camera_id: str, track_id: int) -> None:
        self._emb_buffer.pop((camera_id, track_id), None)

    def get_mean_embedding(self, camera_id: str, track_id: int):
        buf = self._emb_buffer.get((camera_id, track_id))
        if not buf:
            return None
        mean_emb = np.mean(buf, axis=0)
        norm = np.linalg.norm(mean_emb)
        if norm > 0:
            mean_emb = mean_emb / norm
        return mean_emb.astype(np.float32)

    def _load_model(self, model_name: str, weights: str):
        try:
            import torchreid
            model = torchreid.models.build_model(
                name=model_name,
                num_classes=576,
                loss="softmax",
                pretrained=(weights == "auto"),
            )
            if weights != "auto":
                torchreid.utils.load_pretrained_weights(model, weights)
            return model.to(self.device)
        except ImportError:
            log.warning("[ReIDExtractor] torchreid not installed. Falling back to ResNet-50.")
            return self._build_resnet_fallback()

    def _build_resnet_fallback(self):
        import torchvision.models as models

        class ResNetEmbedder(torch.nn.Module):
            def __init__(self):
                super().__init__()
                backbone = models.resnet50(weights=models.ResNet50_Weights.DEFAULT)
                self.features = torch.nn.Sequential(*list(backbone.children())[:-1])
                self.pool = torch.nn.AdaptiveAvgPool1d(512)

            def forward(self, x):
                feat = self.features(x)
                feat = feat.view(feat.size(0), 1, -1)
                feat = self.pool(feat)
                return feat.view(feat.size(0), -1)

        return ResNetEmbedder().to(self.device)

    def _forward(self, crop_bgr):
        crop_rgb = cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2RGB)
        tensor = self.transform(crop_rgb).unsqueeze(0).to(self.device)
        with torch.no_grad():
            emb = self.model(tensor)
            emb = F.normalize(emb, p=2, dim=1)
        return emb.squeeze(0).cpu().numpy()

    @staticmethod
    def _crop_bbox(frame, bbox, pad: float = 0.05):
        h, w = frame.shape[:2]
        x1, y1, x2, y2 = [float(v) for v in bbox]
        bw, bh = x2 - x1, y2 - y1
        x1 = max(0, x1 - pad * bw)
        y1 = max(0, y1 - pad * bh)
        x2 = min(w, x2 + pad * bw)
        y2 = min(h, y2 + pad * bh)
        x1, y1, x2, y2 = int(x1), int(y1), int(x2), int(y2)
        if x2 <= x1 or y2 <= y1:
            return None
        return frame[y1:y2, x1:x2]


def cosine_distance(emb_a, emb_b) -> float:
    if emb_a is None or emb_b is None:
        return 1.0
    return float(1.0 - np.dot(emb_a, emb_b))


def cosine_similarity(emb_a, emb_b) -> float:
    return 1.0 - cosine_distance(emb_a, emb_b)
