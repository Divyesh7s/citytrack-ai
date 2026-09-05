"""
CityTrack AI - Facial Recognition & Person Embedding Engine
Extracts 128-dimensional deep feature embeddings and matches persons using Cosine Similarity.
"""

import os
import cv2
import numpy as np
import torch
import torchvision.models as models
from torchvision import transforms
from ultralytics import YOLO

class FaceEngine:
    def __init__(self, yolo_model_path: str = None):
        # 1. Initialize PyTorch Neural Feature Extractor
        self.device = torch.device("cpu")
        self.model = models.mobilenet_v2(weights=models.MobileNet_V2_Weights.DEFAULT)
        # 128-dimensional projection head for compact, fast vector search
        self.model.classifier = torch.nn.Sequential(
            torch.nn.Linear(self.model.last_channel, 128)
        )
        self.model.to(self.device)
        self.model.eval()

        # Image preprocessing pipeline (standard 112x112 / 224x224 RGB normalization)
        self.preprocess = transforms.Compose([
            transforms.ToPILImage(),
            transforms.Resize((112, 112)),
            transforms.ToTensor(),
            transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
        ])

        # 2. YOLOv8 for Person Detection in CCTV feeds
        if yolo_model_path is None:
            base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
            yolo_model_path = os.path.join(base_dir, "yolov8n.pt")

        if os.path.exists(yolo_model_path):
            self.yolo = YOLO(yolo_model_path)
        else:
            self.yolo = YOLO("yolov8n.pt")

    def crop_face_or_person(self, image: np.ndarray) -> np.ndarray:
        """
        Locates the face / head region of the primary subject in an uploaded reference photo.
        Falls back to center-weighted upper crop if detection has lower confidence.
        """
        h, w = image.shape[:2]
        results = self.yolo(image, classes=[0], verbose=False) # class 0 is 'person'

        best_crop = None
        max_area = 0

        for r in results:
            for box in r.boxes:
                coords = box.xyxy[0].cpu().numpy().astype(int)
                x1, y1, x2, y2 = coords
                area = (x2 - x1) * (y2 - y1)
                if area > max_area:
                    max_area = area
                    # Extract head/face region (upper 35-40% of the person's bounding box)
                    head_y2 = y1 + int((y2 - y1) * 0.40)
                    head_y2 = min(h, max(head_y2, y1 + 30))
                    best_crop = image[max(0, y1):head_y2, max(0, x1):min(w, x2)]

        if best_crop is not None and best_crop.size > 0:
            return best_crop

        # Fallback: central crop for tight face portraits
        margin_y = int(h * 0.15)
        margin_x = int(w * 0.15)
        return image[margin_y:h - margin_y, margin_x:w - margin_x]

    def compute_embedding(self, face_crop: np.ndarray) -> list[float]:
        """
        Extracts a normalized 128-dimensional feature embedding from a face crop.
        """
        if face_crop is None or face_crop.size == 0:
            return [0.0] * 128

        # Ensure 3-channel RGB
        if face_crop.ndim == 2:
            face_crop = cv2.cvtColor(face_crop, cv2.COLOR_GRAY2RGB)
        elif face_crop.shape[2] == 4:
            face_crop = cv2.cvtColor(face_crop, cv2.COLOR_BGRA2RGB)
        else:
            face_crop = cv2.cvtColor(face_crop, cv2.COLOR_BGR2RGB)

        tensor = self.preprocess(face_crop).unsqueeze(0).to(self.device)

        with torch.no_grad():
            feat = self.model(tensor)
            # L2 Unit normalization for exact cosine similarity via dot product
            norm_feat = torch.nn.functional.normalize(feat, p=2, dim=1)
            vector = norm_feat.squeeze().cpu().numpy().tolist()

        return vector

    @staticmethod
    def cosine_similarity(v1: list[float], v2: list[float]) -> float:
        """
        Computes cosine similarity between two unit-normalized vectors.
        """
        u = np.array(v1, dtype=np.float32)
        v = np.array(v2, dtype=np.float32)
        norm_u = np.linalg.norm(u)
        norm_v = np.linalg.norm(v)
        if norm_u == 0 or norm_v == 0:
            return 0.0
        return float(np.dot(u, v) / (norm_u * norm_v))

    def scan_cctv_frame(self, frame: np.ndarray, targets: list[dict], threshold: float = 0.65) -> list[dict]:
        """
        Scans a CCTV frame for all persons, extracts embeddings, and compares against targets.
        targets format: [ { 'id': '...', 'name': '...', 'embedding': [...] } ]
        """
        h, w = frame.shape[:2]
        matches = []
        results = self.yolo(frame, classes=[0], conf=0.35, verbose=False)

        for r in results:
            for box in r.boxes:
                conf = float(box.conf[0])
                coords = box.xyxy[0].cpu().numpy().astype(int)
                x1, y1, x2, y2 = coords

                # Head/face crop of candidate in CCTV feed
                head_y2 = y1 + int((y2 - y1) * 0.38)
                head_y2 = min(h, max(head_y2, y1 + 25))
                candidate_crop = frame[max(0, y1):head_y2, max(0, x1):min(w, x2)]

                if candidate_crop.size == 0:
                    continue

                candidate_embedding = self.compute_embedding(candidate_crop)

                for target in targets:
                    target_emb = target.get("embedding")
                    if not target_emb:
                        continue

                    similarity = self.cosine_similarity(target_emb, candidate_embedding)
                    if similarity >= threshold:
                        matches.append({
                            "target_id": target.get("id"),
                            "target_name": target.get("name"),
                            "similarity": round(similarity, 3),
                            "confidence_pct": int(similarity * 100),
                            "bbox": [int(x1), int(y1), int(x2 - x1), int(y2 - y1)],
                            "person_conf": round(conf, 2),
                            "crop": candidate_crop
                        })

        return matches
