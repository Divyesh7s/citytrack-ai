"""
CityTrack AI — OCR Accuracy Evaluation

Owner: Sanket (ANPR + OCR)

Measures how well PlateOCR reads license plates against a ground-truth
labels file, so OCR accuracy can be tracked as preprocessing / correction
logic changes, and reported in the SIH demo/PPT.

Usage:
    1. Put cropped plate images in a folder, e.g. backend/sample_images/plates/
    2. Create a labels file (CSV or JSON) mapping filename -> correct plate text:

       labels.csv:
           filename,plate_text
           plate001.jpg,GJ01AB1234
           plate002.jpg,MH12DE5678

       or labels.json:
           {"plate001.jpg": "GJ01AB1234", "plate002.jpg": "MH12DE5678"}

    3. Run:
       python evaluate_ocr_accuracy.py --images sample_images/plates --labels labels.csv

Reports:
    - Plate-level accuracy (exact string match after correction)
    - Character-level accuracy (1 - normalized edit distance)
    - Format-validity rate (how often output matches Indian plate regex)
    - Mean OCR confidence, and a per-image breakdown table
    - Optional: writes a CSV of results for the report/PPT
"""

import argparse
import csv
import json
import os
import sys
import time
from pathlib import Path

import cv2

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from citytrack_ai.ocr_engine import PlateOCR


def levenshtein(a: str, b: str) -> int:
    """Standard edit distance between two strings."""
    if a == b:
        return 0
    if not a:
        return len(b)
    if not b:
        return len(a)

    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        curr = [i] + [0] * len(b)
        for j, cb in enumerate(b, 1):
            cost = 0 if ca == cb else 1
            curr[j] = min(
                prev[j] + 1,      # deletion
                curr[j - 1] + 1,  # insertion
                prev[j - 1] + cost,  # substitution
            )
        prev = curr
    return prev[-1]


def char_accuracy(predicted: str, ground_truth: str) -> float:
    """Character-level accuracy = 1 - (edit distance / max length)."""
    if not ground_truth:
        return 1.0 if not predicted else 0.0
    dist = levenshtein(predicted, ground_truth)
    return max(0.0, 1.0 - dist / max(len(ground_truth), len(predicted)))


def load_labels(labels_path: str) -> dict:
    """Load ground-truth labels from a .csv or .json file."""
    path = Path(labels_path)
    labels = {}

    if path.suffix.lower() == ".json":
        with open(path, "r") as f:
            labels = json.load(f)
    elif path.suffix.lower() == ".csv":
        with open(path, "r", newline="") as f:
            reader = csv.DictReader(f)
            for row in reader:
                labels[row["filename"]] = row["plate_text"].strip().upper()
    else:
        raise ValueError("Labels file must be .csv or .json")

    return {k: v.strip().upper() for k, v in labels.items()}


def run_evaluation(images_dir: str, labels_path: str, gpu: bool, output_csv: str = None):
    labels = load_labels(labels_path)
    if not labels:
        print("No labels found — nothing to evaluate.")
        return

    print("Loading PaddleOCR model (first run downloads weights, ~10-20s)...")
    ocr = PlateOCR(gpu=gpu)

    images_dir = Path(images_dir)
    results = []

    total_time = 0.0
    for filename, gt_text in labels.items():
        img_path = images_dir / filename
        if not img_path.exists():
            print(f"  [skip] {filename} not found in {images_dir}")
            continue

        image = cv2.imread(str(img_path))
        if image is None:
            print(f"  [skip] {filename} could not be read")
            continue

        start = time.time()
        pred_text, conf = ocr.read_plate(image)
        elapsed = time.time() - start
        total_time += elapsed

        exact_match = pred_text == gt_text
        c_acc = char_accuracy(pred_text, gt_text)
        is_valid_format = bool(ocr.INDIAN_PLATE_PATTERN.match(pred_text)) if pred_text else False

        results.append(
            {
                "filename": filename,
                "ground_truth": gt_text,
                "predicted": pred_text,
                "confidence": round(conf, 3),
                "exact_match": exact_match,
                "char_accuracy": round(c_acc, 3),
                "valid_format": is_valid_format,
                "time_sec": round(elapsed, 3),
            }
        )

    if not results:
        print("No images were evaluated — check --images and --labels paths.")
        return

    n = len(results)
    plate_acc = sum(r["exact_match"] for r in results) / n
    mean_char_acc = sum(r["char_accuracy"] for r in results) / n
    valid_rate = sum(r["valid_format"] for r in results) / n
    mean_conf = sum(r["confidence"] for r in results) / n
    mean_time = total_time / n

    print("\n" + "=" * 72)
    print("  OCR Accuracy Report — CityTrack AI (PaddleOCR)")
    print("=" * 72)
    print(f"  {'Filename':<22}{'Ground Truth':<14}{'Predicted':<14}{'Conf':<7}{'Match':<7}{'CharAcc'}")
    print("  " + "-" * 68)
    for r in results:
        match_mark = "✓" if r["exact_match"] else "✗"
        print(
            f"  {r['filename']:<22}{r['ground_truth']:<14}{r['predicted']:<14}"
            f"{r['confidence']:<7}{match_mark:<7}{r['char_accuracy']}"
        )
    print("  " + "-" * 68)
    print(f"  Images evaluated       : {n}")
    print(f"  Plate-level accuracy   : {plate_acc * 100:.1f}%  (exact string match)")
    print(f"  Character-level accuracy: {mean_char_acc * 100:.1f}%")
    print(f"  Valid format rate      : {valid_rate * 100:.1f}%")
    print(f"  Mean OCR confidence    : {mean_conf:.3f}")
    print(f"  Mean time per plate    : {mean_time * 1000:.0f} ms")
    print("=" * 72 + "\n")

    if output_csv:
        with open(output_csv, "w", newline="") as f:
            writer = csv.DictWriter(f, fieldnames=list(results[0].keys()))
            writer.writeheader()
            writer.writerows(results)
        print(f"Detailed results written to {output_csv}")


def main():
    parser = argparse.ArgumentParser(description="Evaluate CityTrack AI OCR accuracy")
    parser.add_argument("--images", required=True, help="Folder of cropped plate images")
    parser.add_argument("--labels", required=True, help="labels.csv or labels.json ground truth file")
    parser.add_argument("--gpu", action="store_true", help="Use GPU for PaddleOCR")
    parser.add_argument("--output", default=None, help="Optional path to write detailed results CSV")
    args = parser.parse_args()

    run_evaluation(args.images, args.labels, args.gpu, args.output)


if __name__ == "__main__":
    main()
