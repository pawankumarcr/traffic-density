
from ultralytics import YOLO
import cv2
import numpy as np
from collections import defaultdict
import os

try:
    import torch
    device = 0 if torch.cuda.is_available() else "cpu"
except Exception:
    device = 0


def resolve_path(wsl_path, win_path):
    if os.path.exists(wsl_path):
        return wsl_path
    if os.path.exists(win_path):
        return win_path
    return wsl_path

model_path = resolve_path(
    "/mnt/c/vandalurv/dataset/runs/detect/train/weights/best.pt",
    "C:/vandalurv/dataset/runs/detect/train/weights/best.pt"
)

model = YOLO(model_path)

video_path = resolve_path(
    "/mnt/c/vandalurv/vandalur LCV test 10min.mp4",
    "C:/vandalurv/vandalur LCV test 10min.mp4"
)

cap = cv2.VideoCapture(video_path)
if not cap.isOpened():
    raise RuntimeError(f"Error: Could not open input video at {video_path}")

width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
fps = cap.get(cv2.CAP_PROP_FPS)

# Segment: 00:09:20 to 00:09:35 (560s to 575s)
START_SEC = 560
DURATION_SEC = 15
start_frame = int(START_SEC * fps)
total_sample_frames = int(DURATION_SEC * fps)

cap.set(cv2.CAP_PROP_POS_FRAMES, start_frame)

output_path = resolve_path(
    "/mnt/c/vandalurv/vandalur_test_0920_0935.mp4",
    "C:/vandalurv/vandalur_test_0920_0935.mp4"
)

fourcc = cv2.VideoWriter_fourcc(*"mp4v")
out = cv2.VideoWriter(output_path, fourcc, fps, (width, height))
if not out.isOpened():
    cap.release()
    raise RuntimeError("Error: Could not create output video.")

green = (0, 255, 0)
white = (255, 255, 255)
yellow = (0, 255, 255)


# Tightened Road Regions of Interest (ROI)
# Left road top-left moved to 0.42 to strictly exclude dirt shoulder where pedestrians walk
left_road_norm = np.array([
    [0.42, 0.45],  # Top-left road edge
    [0.56, 0.45],  # Top-right road edge (median)
    [0.59, 1.00],  # Bottom-right road edge (median)
    [0.22, 1.00]   # Bottom-left road edge
], dtype=np.float32)

right_road_norm = np.array([
    [0.57, 0.45],  # Top-left road edge (median)
    [0.95, 0.45],  # Top-right road edge
    [1.00, 1.00],  # Bottom-right road edge
    [0.60, 1.00]   # Bottom-left road edge (median)
], dtype=np.float32)

left_road = (left_road_norm * [width, height]).astype(np.int32)
right_road = (right_road_norm * [width, height]).astype(np.int32)


# Tracking & Counting initialization
frame_count = 0

class_counts = {
    "2-Wheeler": 0,
    "3-Wheeler (Auto)": 0,
    "Car/Van/Jeep": 0,
    "Buses 2-Axle": 0,
    "Other vehicles": 0
}

track_class_votes = defaultdict(lambda: defaultdict(float))
track_class_max_conf = defaultdict(lambda: defaultdict(float))
track_history_len = defaultdict(int)
track_counted_class = {}

print(f"Processing snippet from 00:09:20 ({START_SEC}s, frame {start_frame}) to 00:09:35 ({START_SEC+DURATION_SEC}s, {total_sample_frames} frames)...")

try:
    while cap.isOpened() and frame_count < total_sample_frames:
        ret, frame = cap.read()
        if not ret:
            break

        results = model.track(
            frame,
            conf=0.38,
            iou=0.35,
            imgsz=640,
            device=device,
            tracker="bytetrack.yaml",
            persist=True,
            agnostic_nms=False,
            verbose=False
        )

        for result in results:
            boxes = result.boxes
            if boxes is None or len(boxes) == 0:
                continue

            # Candidate boxes filtered by Road ROI & Pedestrian criteria
            candidate_boxes = []
            for i in range(len(boxes)):
                box = boxes[i]
                x1, y1, x2, y2 = map(int, box.xyxy[0].tolist())
                class_id = int(box.cls[0])
                confidence = float(box.conf[0])
                class_name = model.names[class_id]

                bw = max(1, x2 - x1)
                bh = max(1, y2 - y1)
                aspect_ratio = bh / bw

                center_x = (x1 + x2) / 2.0
                bottom_y = float(y2)
                point = (center_x, bottom_y)

                # Road ROI check: discard detections outside active road surface
                inside_left = cv2.pointPolygonTest(left_road, point, False) >= 0
                inside_right = cv2.pointPolygonTest(right_road, point, False) >= 0
                if not (inside_left or inside_right):
                    continue

                # Pedestrian rejection for 2-Wheeler:
                # - False pedestrian detections consistently score confidence <= 0.54
                #   whereas real motorbikes/scooters score >= 0.64 (typically 0.70 - 0.85).
                # - Pedestrians walking upright have very tall/narrow aspect ratio (> 2.05).
                if class_name == "2-Wheeler":
                    if confidence < 0.58:
                        continue
                    if aspect_ratio > 2.05:
                        continue

                candidate_boxes.append({
                    "box": box,
                    "x1": x1, "y1": y1, "x2": x2, "y2": y2,
                    "bw": bw, "bh": bh,
                    "area": bw * bh,
                    "class_id": class_id,
                    "class_name": class_name,
                    "confidence": confidence
                })

            if not candidate_boxes:
                continue

            # Duplicate box suppression:
            # If two boxes overlap heavily on the same vehicle, prioritize Other vehicles over 3-Wheeler
            suppressed = set()
            keep_list = []
            for i in range(len(candidate_boxes)):
                if i in suppressed:
                    continue
                cb_i = candidate_boxes[i]

                for j in range(i + 1, len(candidate_boxes)):
                    if j in suppressed:
                        continue
                    cb_j = candidate_boxes[j]

                    ix1 = max(cb_i["x1"], cb_j["x1"])
                    iy1 = max(cb_i["y1"], cb_j["y1"])
                    ix2 = min(cb_i["x2"], cb_j["x2"])
                    iy2 = min(cb_i["y2"], cb_j["y2"])

                    intersection = max(0, ix2 - ix1) * max(0, iy2 - iy1)
                    smaller_area = min(cb_i["area"], cb_j["area"])
                    if smaller_area == 0:
                        continue

                    containment = intersection / smaller_area
                    if containment > 0.75:
                        if cb_i["class_name"] == "Other vehicles" and cb_j["class_name"] == "3-Wheeler (Auto)":
                            suppressed.add(j)
                        elif cb_j["class_name"] == "Other vehicles" and cb_i["class_name"] == "3-Wheeler (Auto)":
                            suppressed.add(i)
                            break
                        elif cb_i["confidence"] >= cb_j["confidence"]:
                            suppressed.add(j)
                        else:
                            suppressed.add(i)
                            break

                if i not in suppressed:
                    keep_list.append(cb_i)

            # Tracking & Counting
            for cb in keep_list:
                box = cb["box"]
                x1, y1, x2, y2 = cb["x1"], cb["y1"], cb["x2"], cb["y2"]
                confidence = cb["confidence"]
                class_name = cb["class_name"]
                display_class = class_name

                if box.id is not None:
                    track_id = int(box.id[0])
                    track_history_len[track_id] += 1

                    track_class_max_conf[track_id][class_name] = max(
                        track_class_max_conf[track_id][class_name], confidence
                    )

                    # Confidence-weighted vote
                    track_class_votes[track_id][class_name] += confidence

                    # CLASS RESOLUTION RULE:
                    # 1. If this vehicle was ever observed with strong confidence as "Other vehicles" (>= 0.70)
                    #    when close to the camera, it is an LCV (Tata Ace / Jeeto / mini-truck) and must NEVER
                    #    be downgraded or flipped to "3-Wheeler (Auto)" as it drives into the distance!
                    # 2. Otherwise, use the highest weighted vote.
                    if track_class_max_conf[track_id].get("Other vehicles", 0.0) >= 0.70:
                        stable_class = "Other vehicles"
                    else:
                        votes = track_class_votes[track_id]
                        stable_class = max(votes.items(), key=lambda item: item[1])[0]

                    display_class = stable_class
                    previous_class = track_counted_class.get(track_id)

                    if previous_class is None:
                        if track_history_len[track_id] >= 3:
                            if stable_class in class_counts:
                                class_counts[stable_class] += 1
                                track_counted_class[track_id] = stable_class
                    elif stable_class != previous_class:
                        if stable_class in class_counts:
                            class_counts[previous_class] -= 1
                            class_counts[stable_class] += 1
                            track_counted_class[track_id] = stable_class

                cv2.rectangle(frame, (x1, y1), (x2, y2), green, 3)
                label = f"{display_class} {confidence:.2f}"
                if box.id is not None:
                    track_id = int(box.id[0])
                    label = f"ID:{track_id} {label}"

                cv2.putText(
                    frame,
                    label,
                    (x1, max(y1 - 5, 15)),
                    cv2.FONT_HERSHEY_DUPLEX,
                    0.95,
                    white,
                    3,
                    cv2.LINE_AA
                )

        # Visual line
        line_y = int(height * 0.72)
        cv2.line(frame, (0, line_y), (width, line_y), yellow, 5)

        # Dashboard panel
        panel_x = 60
        panel_y = 60
        panel_width = 1100
        panel_height = 800

        overlay = frame.copy()
        cv2.rectangle(
            overlay,
            (panel_x, panel_y),
            (panel_x + panel_width, panel_y + panel_height),
            (10, 10, 10),
            -1
        )
        cv2.addWeighted(overlay, 0.85, frame, 0.15, 0, frame)
        cv2.rectangle(
            frame,
            (panel_x, panel_y),
            (panel_x + panel_width, panel_y + panel_height),
            green,
            7
        )

        cv2.putText(
            frame,
            "VEHICLE COUNT",
            (panel_x + 40, panel_y + 90),
            cv2.FONT_HERSHEY_DUPLEX,
            2.5,
            green,
            5,
            cv2.LINE_AA
        )
        cv2.line(
            frame,
            (panel_x + 35, panel_y + 150),
            (panel_x + panel_width - 35, panel_y + 150),
            green,
            4
        )

        y_pos = panel_y + 250
        for name, count in class_counts.items():
            text = f"{name}: {count}"
            cv2.putText(
                frame,
                text,
                (panel_x + 40, y_pos),
                cv2.FONT_HERSHEY_DUPLEX,
                2.0,
                white,
                4,
                cv2.LINE_AA
            )
            y_pos += 95

        total_vehicles = sum(class_counts.values())
        cv2.putText(
            frame,
            f"TOTAL VEHICLES: {total_vehicles}",
            (panel_x + 40, panel_y + 755),
            cv2.FONT_HERSHEY_DUPLEX,
            2.2,
            green,
            5,
            cv2.LINE_AA
        )

        out.write(frame)
        frame_count += 1
        if frame_count % 50 == 0:
            pct = (frame_count / total_sample_frames) * 100
            print(f"Progress: {frame_count}/{total_sample_frames} frames ({pct:.1f}%)")

finally:
    cap.release()
    out.release()

print("\nProcessing completed for 00:09:20 - 00:09:35!")
print("Frames processed:", frame_count)
print("\nVehicle Counts in this snippet:")
for name, count in class_counts.items():
    print(f"  {name}: {count}")
print("Saved to:", output_path)
