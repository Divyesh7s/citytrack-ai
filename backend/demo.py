"""
CityTrack AI — Pipeline Demo Script

Standalone script to test the ANPR pipeline without any backend.
Processes images, videos, or webcam feed and displays results.

Usage:
    python demo.py --image path/to/vehicle.jpg
    python demo.py --video path/to/traffic.mp4
    python demo.py --webcam
    python demo.py --image path/to/vehicle.jpg --save
"""

import argparse
import os
import sys
import time
import logging

import cv2
import numpy as np

# Force FFmpeg to use TCP for RTSP streams (prevents packet loss over NAT/firewalls)
os.environ["OPENCV_FFMPEG_CAPTURE_OPTIONS"] = "rtsp_transport;tcp"


def setup_logging(verbose: bool = False):
    """Configure logging for the demo."""
    level = logging.DEBUG if verbose else logging.INFO
    logging.basicConfig(
        level=level,
        format="%(asctime)s | %(name)-20s | %(levelname)-5s | %(message)s",
        datefmt="%H:%M:%S",
    )


def print_banner():
    """Print the CityTrack AI banner."""
    print("\n" + "=" * 60)
    print("  CityTrack AI — ANPR Detection Pipeline Demo")
    print("=" * 60)
    print()


def print_results_table(results, source_name: str, elapsed: float):
    """Print detection results in a formatted table."""
    print()
    print("─" * 60)
    print(f"  Source: {source_name}")
    print(f"  Processing time: {elapsed:.2f}s")
    print(f"  Detections: {len(results)}")
    print("─" * 60)

    if not results:
        print("  No license plates detected.")
        print("─" * 60)
        return

    # Table header
    print(f"  {'#':<4} {'Plate':<14} {'Conf':<8} {'Vehicle':<12} {'V.Conf':<8}")
    print("  " + "─" * 50)

    for i, r in enumerate(results, 1):
        print(
            f"  {i:<4} {r.plate_text:<14} {r.plate_confidence:<8.2f} "
            f"{r.vehicle_type:<12} {r.vehicle_confidence:<8.2f}"
        )

    print("─" * 60)


def process_image(pipeline, image_path: str, save: bool, output_dir: str):
    """Process a single image file."""
    print(f"\n📷 Processing image: {image_path}")

    start = time.time()
    results = pipeline.process_image_file(image_path, camera_id="demo")
    elapsed = time.time() - start

    print_results_table(results, os.path.basename(image_path), elapsed)

    if save and results:
        # Save annotated image
        image = cv2.imread(image_path)
        annotated = pipeline.draw_detections(image, results)

        base_name = os.path.splitext(os.path.basename(image_path))[0]
        out_path = os.path.join(output_dir, f"{base_name}_detected.jpg")
        cv2.imwrite(out_path, annotated)
        print(f"  💾 Annotated image saved: {out_path}")

        # Save crops
        saved_crops = pipeline.save_crops(results, os.path.join(output_dir, "crops"))
        for crop_info in saved_crops:
            print(f"  💾 Plate crop: {crop_info['plate_crop']}")

    return results


def process_video(pipeline, video_path: str, save: bool, output_dir: str, frame_skip: int):
    """Process a video file or live RTSP stream."""
    is_stream = str(video_path).startswith(('rtsp://', 'http://', 'https://'))
    print(f"\n🎬 Processing {'live stream' if is_stream else 'video file'}: {video_path}")
    print(f"   Transport: RTSP over TCP enforced")
    print(f"   Frame skip: every {frame_skip}th frame")
    print(f"   Timing: Driven by Presentation Time Stamp (PTS)")

    writer = None
    if not is_stream:
        cap = cv2.VideoCapture(video_path)
        fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
        total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        cap.release()

        print(f"   Total frames: {total}, Nominal FPS: {fps:.1f}")
        print(f"   Estimated processing frames: ~{total // frame_skip}")
        print()

        if save and w > 0 and h > 0:
            base_name = os.path.splitext(os.path.basename(video_path))[0]
            out_path = os.path.join(output_dir, f"{base_name}_detected.mp4")
            fourcc = cv2.VideoWriter_fourcc(*"mp4v")
            writer = cv2.VideoWriter(out_path, fourcc, max(1.0, fps / frame_skip), (w, h))
    else:
        print("   Live feed connected. Monitoring frames in real-time (Press Ctrl+C to stop)...")
        print()

    all_results = []
    frame_num = 0
    total_time = 0

    start = time.time()

    for frame_results in pipeline.process_video(video_path, camera_id="demo", frame_skip=frame_skip):
        frame_num += 1

        if frame_results:
            all_results.extend(frame_results)
            plates = ", ".join(r.plate_text for r in frame_results)
            print(f"  Frame {frame_num}: Detected {len(frame_results)} plate(s): {plates}")

        # Progress indicator every 10 processed frames
        if frame_num % 10 == 0:
            elapsed = time.time() - start
            rate = frame_num / elapsed if elapsed > 0 else 0
            print(f"  ... processed {frame_num} frames ({rate:.1f} frames/sec)")

    total_time = time.time() - start

    if writer:
        writer.release()

    # Summary
    print()
    print("═" * 60)
    print(f"  Video Processing Summary")
    print("─" * 60)
    print(f"  Frames processed:  {frame_num}")
    print(f"  Total time:        {total_time:.1f}s")
    print(f"  Processing speed:  {frame_num / total_time:.1f} frames/sec" if total_time > 0 else "")
    print(f"  Total detections:  {len(all_results)}")

    # Unique plates
    unique_plates = set(r.plate_text for r in all_results)
    print(f"  Unique plates:     {len(unique_plates)}")
    if unique_plates:
        for plate in sorted(unique_plates):
            count = sum(1 for r in all_results if r.plate_text == plate)
            print(f"    • {plate} (seen {count} times)")

    print("═" * 60)

    return all_results


def process_webcam(pipeline, save: bool, output_dir: str):
    """Process live webcam feed."""
    print("\n📹 Starting webcam capture (press 'q' to quit)...")

    cap = cv2.VideoCapture(0)
    if not cap.isOpened():
        print("❌ Error: Could not open webcam")
        return []

    all_results = []
    frame_count = 0
    frame_skip = 10  # Process every 10th frame for webcam

    try:
        while True:
            ret, frame = cap.read()
            if not ret:
                break

            frame_count += 1

            # Process every Nth frame
            if frame_count % frame_skip == 0:
                results = pipeline.process_frame(frame, camera_id="webcam")

                if results:
                    all_results.extend(results)
                    for r in results:
                        print(f"  🚗 Detected: {r.plate_text} ({r.plate_confidence:.2f})")

                # Draw detections on display frame
                display = pipeline.draw_detections(frame, results) if results else frame
            else:
                display = frame

            # Show frame (if display is available)
            try:
                cv2.imshow("CityTrack AI - Live ANPR", display)
                if cv2.waitKey(1) & 0xFF == ord("q"):
                    break
            except cv2.error:
                # No display available (headless mode)
                if frame_count % 100 == 0:
                    print(f"  ... processed {frame_count} frames")

    except KeyboardInterrupt:
        print("\n  Stopped by user.")
    finally:
        cap.release()
        try:
            cv2.destroyAllWindows()
        except cv2.error:
            pass

    print(f"\n  Total detections: {len(all_results)}")
    return all_results


def main():
    parser = argparse.ArgumentParser(
        description="CityTrack AI — ANPR Pipeline Demo",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  python demo.py --image photo.jpg
  python demo.py --image photo.jpg --save
  python demo.py --video traffic.mp4 --frame-skip 10
  python demo.py --webcam
  python demo.py --image photo.jpg --verbose
        """,
    )

    # Input source (mutually exclusive)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--image", type=str, help="Path to an image file")
    source.add_argument("--video", type=str, help="Path to a video file")
    source.add_argument("--webcam", action="store_true", help="Use webcam")

    # Options
    parser.add_argument(
        "--save", action="store_true", help="Save annotated output and crops"
    )
    parser.add_argument(
        "--output-dir", type=str, default="output", help="Output directory (default: output/)"
    )
    parser.add_argument(
        "--frame-skip",
        type=int,
        default=5,
        help="Process every Nth frame for video (default: 5)",
    )
    parser.add_argument(
        "--vehicle-conf",
        type=float,
        default=0.4,
        help="Vehicle detection confidence threshold (default: 0.4)",
    )
    parser.add_argument(
        "--plate-conf",
        type=float,
        default=0.3,
        help="Plate detection confidence threshold (default: 0.3)",
    )
    parser.add_argument(
        "--verbose", "-v", action="store_true", help="Enable debug logging"
    )

    args = parser.parse_args()

    # Setup
    setup_logging(args.verbose)
    print_banner()

    # Create output directory
    os.makedirs(args.output_dir, exist_ok=True)

    # Initialize pipeline
    print("⚙️  Initializing AI pipeline (first run downloads models)...")
    start = time.time()

    from citytrack_ai import ANPRPipeline

    pipeline = ANPRPipeline(
        config={
            "vehicle_confidence": args.vehicle_conf,
            "plate_confidence": args.plate_conf,
        }
    )
    print(f"✅ Pipeline ready in {time.time() - start:.1f}s\n")

    # Process based on input type
    if args.image:
        if not os.path.exists(args.image):
            print(f"❌ Error: Image file not found: {args.image}")
            sys.exit(1)
        process_image(pipeline, args.image, args.save, args.output_dir)

    elif args.video:
        if not os.path.exists(args.video):
            print(f"❌ Error: Video file not found: {args.video}")
            sys.exit(1)
        process_video(pipeline, args.video, args.save, args.output_dir, args.frame_skip)

    elif args.webcam:
        process_webcam(pipeline, args.save, args.output_dir)

    print("\n✅ Done!\n")


if __name__ == "__main__":
    main()
