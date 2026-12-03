
import os
import cv2
import numpy as np
import torch
import subprocess

from collections import defaultdict
from ultralytics import YOLO




MODEL_PATH = os.environ.get(
    "MODEL_PATH",
    os.path.join(
        os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
        "dataset",
        "runs",
        "detect",
        "train_corrected",
        "weights",
        "best.onnx",
    ),
)

DEVICE = 0 if torch.cuda.is_available() else "cpu"

CLASS_NAMES = [
    "2-Wheeler",
    "3-Wheeler (Auto)",
    "Car/Van/Jeep",
    "Buses 2-Axle",
    "Other vehicles",
]

model = None


def load_model():
    global model

    if model is None:
        if not os.path.exists(MODEL_PATH):
            raise FileNotFoundError(
                f"Model not found: {MODEL_PATH}"
            )

        model = YOLO(MODEL_PATH)

    return model


def get_density_label(count):

    if count <= 8:
        return "LOW (FREE-FLOW)", (0, 255, 0)

    elif count <= 20:
        return "MODERATE", (0, 220, 255)

    else:
        return "HIGH (CONGESTED)", (0, 0, 255)

def extract_video_clock_time(video_path):
    """Read burned-in CCTV clock time (HH:MM:SS) from the first frame using RapidOCR."""
    try:
        import re
        from rapidocr_onnxruntime import RapidOCR

        cap = cv2.VideoCapture(video_path)
        ok, frame = cap.read()
        cap.release()
        if not ok or frame is None:
            return None

        h, w = frame.shape[:2]
        top_strip = frame[: max(1, int(h * 0.2)), :]
        ocr = RapidOCR()
        result, _ = ocr(top_strip)
        if not result:
            return None

        text = " ".join(item[1] for item in result if len(item) > 1)
        match = re.search(r"([01]?\d|2[0-3]):([0-5]\d):([0-5]\d)", text)
        if match:
            return f"{int(match.group(1)):02d}:{match.group(2)}:{match.group(3)}"
        match_hm = re.search(r"([01]?\d|2[0-3]):([0-5]\d)", text)
        if match_hm:
            return f"{int(match_hm.group(1)):02d}:{match_hm.group(2)}:00"
    except Exception as e:
        print("OCR clock time extraction failed:", e)
    return None


def process_video(input_path, output_path, progress_callback=None):

    footage_start_time = extract_video_clock_time(input_path)
    yolo = load_model()

    cap = cv2.VideoCapture(input_path)

    if not cap.isOpened():
        raise RuntimeError("Could not open uploaded video.")

    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    fps = cap.get(cv2.CAP_PROP_FPS)
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

    if fps <= 0 or width <= 0 or height <= 0:
        cap.release()
        raise RuntimeError("Invalid video properties.")

    output_directory = os.path.dirname(output_path)

    if output_directory:
        os.makedirs(output_directory, exist_ok=True)

    # OpenCV intermediate video
    fourcc = cv2.VideoWriter_fourcc(*"mp4v")

    raw_output_path = (
        os.path.splitext(output_path)[0] + "_opencv.mp4"
    )

    out = cv2.VideoWriter(
        raw_output_path,
        fourcc,
        fps,
        (width, height),
    )

    if not out.isOpened():
        cap.release()
        raise RuntimeError("Could not create output video.")
    zone1_norm = np.array(
        [
            [0.42, 0.45],
            [0.56, 0.45],
            [0.62, 1.00],
            [0.08, 1.00],
            [0.22, 0.80],
            [0.41, 0.60],
        ],
        dtype=np.float32,
    )

    zone2_norm = np.array(
        [
            [0.57, 0.45],
            [0.86, 0.45],
            [0.98, 1.00],
            [0.62, 1.00],
        ],
        dtype=np.float32,
    )

    zone1 = (zone1_norm * [width, height]).astype(np.int32)
    zone2 = (zone2_norm * [width, height]).astype(np.int32)

    class_counts = {
        name: 0 for name in CLASS_NAMES
    }

    track_votes = defaultdict(lambda: defaultdict(float))
    track_history = defaultdict(int)
    track_counted = {}

    frame_count = 0

    # Graph time-series data
    graph_data = []

    # Sample once per second of video
    sample_interval_frames = max(1, int(round(fps)))

    green = (0, 255, 0)
    white = (255, 255, 255)
    yellow = (0, 255, 255)
    amber = (0, 220, 255)
    cyan = (255, 190, 0)

    try:

        while True:

            ret, frame = cap.read()

            if not ret:
                break

      
            poly_overlay = frame.copy()

            cv2.fillPoly(
                poly_overlay,
                [zone1],
                (0, 160, 230),
            )

            cv2.fillPoly(
                poly_overlay,
                [zone2],
                (230, 140, 0),
            )

            cv2.addWeighted(
                poly_overlay,
                0.14,
                frame,
                0.86,
                0,
                frame,
            )

            cv2.polylines(
                frame,
                [zone1],
                True,
                amber,
                4,
            )

            cv2.polylines(
                frame,
                [zone2],
                True,
                cyan,
                4,
            )

            cv2.putText(
                frame,
                "ZONE 1 (Left)",
                (zone1[0][0] - 100, zone1[0][1] - 20),
                cv2.FONT_HERSHEY_DUPLEX,
                1.3,
                amber,
                3,
            )

            cv2.putText(
                frame,
                "ZONE 2 (Right)",
                (zone2[0][0] + 50, zone2[0][1] - 20),
                cv2.FONT_HERSHEY_DUPLEX,
                1.3,
                cyan,
                3,
            )


            results = yolo.track(
                frame,
                conf=0.40,
                imgsz=640,
                device=DEVICE,
                tracker="bytetrack.yaml",
                persist=True,
                verbose=False,
            )

            active_zone1 = 0
            active_zone2 = 0

            for result in results:

                boxes = result.boxes

                if boxes is None or len(boxes) == 0:
                    continue

                for box in boxes:

                    x1, y1, x2, y2 = map(
                        int,
                        box.xyxy[0].tolist(),
                    )

                    class_id = int(box.cls[0])
                    confidence = float(box.conf[0])
                    raw_class = yolo.names[class_id]

                    if raw_class not in CLASS_NAMES:
                        continue

                    bw = max(1, x2 - x1)
                    bh = max(1, y2 - y1)

                    aspect_ratio = bh / bw

                    # Bottom-centre point
                    center_x = (x1 + x2) / 2
                    bottom_y = float(y2)

                    point = (center_x, bottom_y)

                    in_zone1 = (
                        cv2.pointPolygonTest(
                            zone1,
                            point,
                            False,
                        ) >= 0
                    )

                    in_zone2 = (
                        cv2.pointPolygonTest(
                            zone2,
                            point,
                            False,
                        ) >= 0
                    )

                    if not (in_zone1 or in_zone2):
                        continue

                    # Reduce false 2-wheeler detections
                    if raw_class == "2-Wheeler":

                        if (
                            confidence < 0.58
                            or aspect_ratio > 2.05
                        ):
                            continue

                    # Current zone occupancy
                    if in_zone1:
                        active_zone1 += 1
                    else:
                        active_zone2 += 1

                    display_class = raw_class

                    if box.id is not None:

                        track_id = int(box.id[0])

                        track_history[track_id] += 1

                        track_votes[track_id][raw_class] += (
                            confidence
                        )

                        stable_class = max(
                            track_votes[track_id].items(),
                            key=lambda item: item[1],
                        )[0]

                        display_class = stable_class

                        previous = track_counted.get(track_id)

                        if previous is None:

                            if track_history[track_id] >= 3:

                                class_counts[stable_class] += 1

                                track_counted[track_id] = (
                                    stable_class
                                )

                        elif previous != stable_class:

                            class_counts[previous] -= 1

                            class_counts[stable_class] += 1

                            track_counted[track_id] = (
                                stable_class
                            )



                    cv2.rectangle(
                        frame,
                        (x1, y1),
                        (x2, y2),
                        green,
                        3,
                    )

                    label = (
                        f"{display_class} {confidence:.2f}"
                    )

                    if box.id is not None:

                        label = (
                            f"ID:{int(box.id[0])} "
                            f"{label}"
                        )

                    cv2.putText(
                        frame,
                        label,
                        (x1, max(y1 - 5, 15)),
                        cv2.FONT_HERSHEY_DUPLEX,
                        0.95,
                        white,
                        3,
                    )


            line_y = int(height * 0.72)

            cv2.line(
                frame,
                (0, line_y),
                (width, line_y),
                yellow,
                5,
            )

            panel_x = 60
            panel_y = 60
            panel_width = 1150
            panel_height = 1080

            overlay = frame.copy()

            cv2.rectangle(
                overlay,
                (panel_x, panel_y),
                (
                    panel_x + panel_width,
                    panel_y + panel_height,
                ),
                (10, 10, 10),
                -1,
            )

            cv2.addWeighted(
                overlay,
                0.85,
                frame,
                0.15,
                0,
                frame,
            )

            cv2.rectangle(
                frame,
                (panel_x, panel_y),
                (
                    panel_x + panel_width,
                    panel_y + panel_height,
                ),
                green,
                7,
            )

            cv2.putText(
                frame,
                "VEHICLE COUNT",
                (panel_x + 40, panel_y + 80),
                cv2.FONT_HERSHEY_DUPLEX,
                2.3,
                green,
                5,
            )

            cv2.line(
                frame,
                (panel_x + 35, panel_y + 118),
                (panel_x + panel_width - 35, panel_y + 118),
                green,
                4,
            )

            y_pos = panel_y + 195

            for name, count in class_counts.items():

                cv2.putText(
                    frame,
                    f"{name}: {count}",
                    (panel_x + 40, y_pos),
                    cv2.FONT_HERSHEY_DUPLEX,
                    1.75,
                    white,
                    3,
                )

                y_pos += 78

            total = sum(class_counts.values())

            cv2.putText(
                frame,
                f"TOTAL VEHICLES: {total}",
                (panel_x + 40, y_pos + 8),
                cv2.FONT_HERSHEY_DUPLEX,
                1.9,
                green,
                4,
            )

            divider_y = y_pos + 60

            cv2.line(
                frame,
                (panel_x + 35, divider_y),
                (panel_x + panel_width - 35, divider_y),
                yellow,
                3,
            )

            cv2.putText(
                frame,
                "TRAFFIC DENSITY",
                (panel_x + 40, divider_y + 62),
                cv2.FONT_HERSHEY_DUPLEX,
                2.0,
                yellow,
                4,
            )

            z1_label, z1_color = get_density_label(
                active_zone1
            )

            z2_label, z2_color = get_density_label(
                active_zone2
            )

            cv2.putText(
                frame,
                f"Zone 1 (Left): {active_zone1} vehicles",
                (panel_x + 40, divider_y + 135),
                cv2.FONT_HERSHEY_DUPLEX,
                1.5,
                white,
                3,
            )

            cv2.putText(
                frame,
                f"Density: {z1_label}",
                (panel_x + 40, divider_y + 192),
                cv2.FONT_HERSHEY_DUPLEX,
                1.4,
                z1_color,
                3,
            )

            cv2.putText(
                frame,
                f"Zone 2 (Right): {active_zone2} vehicles",
                (panel_x + 40, divider_y + 262),
                cv2.FONT_HERSHEY_DUPLEX,
                1.5,
                white,
                3,
            )

            cv2.putText(
                frame,
                f"Density: {z2_label}",
                (panel_x + 40, divider_y + 319),
                cv2.FONT_HERSHEY_DUPLEX,
                1.4,
                z2_color,
                3,
            )


            if (
                (frame_count + 1)
                % sample_interval_frames
                == 0
            ):

                video_seconds = round(
                    (frame_count + 1) / fps,
                    2,
                )

                z1_label, _ = get_density_label(
                    active_zone1
                )

                z2_label, _ = get_density_label(
                    active_zone2
                )

                graph_data.append(
                    {
                        "time": video_seconds,
                        "zone1_count": active_zone1,
                        "zone2_count": active_zone2,
                        "zone1_density": z1_label,
                        "zone2_density": z2_label,
                    }
                )

    
            out.write(frame)

            frame_count += 1



            if (
                progress_callback
                and frame_count % 5 == 0
            ):

                progress = (
                    frame_count / total_frames * 100
                    if total_frames > 0
                    else 0
                )

                progress_callback(
                    {
                        "progress": round(progress, 1),
                        "processed_frames": frame_count,
                        "total_frames": total_frames,
                        "graph_data": graph_data.copy(),
                        "footage_start_time": footage_start_time,
                    }
                )



        if progress_callback:

            progress_callback(
                {
                    "progress": 100,
                    "processed_frames": frame_count,
                    "total_frames": total_frames,
                    "graph_data": graph_data.copy(),
                    "footage_start_time": footage_start_time,
                }
            )

    finally:

        cap.release()
        out.release()


    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-i",
            raw_output_path,
            "-vf",
            "scale='min(1920,iw)':-2",
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-preset",
            "veryfast",
            "-crf",
            "23",
            "-an",
            "-movflags",
            "+faststart",
            output_path,
        ],
        check=True,
    )

    os.remove(raw_output_path)



    return {
        "total_frames": frame_count,
        "vehicle_counts": class_counts,
        "total_vehicles": sum(class_counts.values()),
        "output_path": output_path,
        "graph_data": graph_data,
        "footage_start_time": footage_start_time,
    }
