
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


# 1. LOAD CUSTOM FIVE-CLASS VEHICLE MODEL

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

# Input video
video_path = resolve_path(
    "/mnt/c/vandalurv/vandalur LCV test 10min.mp4",
    "C:/vandalurv/vandalur LCV test 10min.mp4"
)

cap = cv2.VideoCapture(video_path)

if not cap.isOpened():
    raise RuntimeError(f"Error: Could not open input video at {video_path}")

width  = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
fps    = cap.get(cv2.CAP_PROP_FPS)
total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

if fps <= 0 or width <= 0 or height <= 0:
    cap.release()
    raise RuntimeError("Error: Invalid video properties.")

print("Video FPS:", fps)
print("Total frames:", total_frames)
print("Video duration:", round(total_frames / fps, 2), "seconds")


# 2. OUTPUT VIDEO

output_path = resolve_path(
    "/mnt/c/vandalurv/vandalur_final_dashboard.mp4",
    "C:/vandalurv/vandalur_final_dashboard.mp4"
)

fourcc = cv2.VideoWriter_fourcc(*"mp4v")

out = cv2.VideoWriter(
    output_path,
    fourcc,
    fps,
    (width, height)
)

if not out.isOpened():
    cap.release()
    raise RuntimeError("Error: Could not create output video.")

# Colors (BGR)
green  = (0, 255, 0)
white  = (255, 255, 255)
yellow = (0, 255, 255)
amber  = (0, 220, 255)
cyan   = (255, 190, 0)


# 3. TRAFFIC ZONE POLYGONS (ROAD + ROADSIDE, PEDESTRIANS EXCLUDED)

zone1_norm = np.array([
    [0.42, 0.45],  # Horizon top-left
    [0.56, 0.45],  # Horizon median
    [0.62, 1.00],  # Bottom median
    [0.08, 1.00],  # Bottom-left: covers roadside
    [0.22, 0.80],  # Mid-left: covers shoulder
    [0.41, 0.60],  # Top-mid: keeps pedestrian path strictly outside
], dtype=np.float32)

zone2_norm = np.array([
    [0.57, 0.45],  # Horizon median
    [0.86, 0.45],  # Horizon right road edge
    [0.98, 1.00],  # Bottom-right roadside
    [0.62, 1.00],  # Bottom median
], dtype=np.float32)

zone1_poly = (zone1_norm * [width, height]).astype(np.int32)
zone2_poly = (zone2_norm * [width, height]).astype(np.int32)


# 4. INITIALIZE COUNTS & TRACKING

frame_count = 0

class_counts = {
    "2-Wheeler": 0,
    "3-Wheeler (Auto)": 0,
    "Car/Van/Jeep": 0,
    "Buses 2-Axle": 0,
    "Other vehicles": 0
}

# Per-track temporal stabilization
track_votes = defaultdict(lambda: defaultdict(float))
track_history_len = defaultdict(int)
track_counted_class = {}


def get_density_label(count):
    if count <= 3:
        return "LOW (FREE-FLOW)", (0, 255, 0)
    elif count <= 7:
        return "MODERATE", (0, 220, 255)
    else:
        return "HIGH (CONGESTED)", (0, 0, 255)


# 5. START VIDEO PROCESSING

try:

    while cap.isOpened():

        ret, frame = cap.read()

        if not ret:
            break

        # 5A. DRAW ZONE POLYGONS (semi-transparent tint + borders)
        poly_overlay = frame.copy()
        cv2.fillPoly(poly_overlay, [zone1_poly], (0, 160, 230))   # Amber tint
        cv2.fillPoly(poly_overlay, [zone2_poly], (230, 140, 0))   # Cyan tint
        cv2.addWeighted(poly_overlay, 0.14, frame, 0.86, 0, frame)

        cv2.polylines(frame, [zone1_poly], True, amber, 4)
        cv2.polylines(frame, [zone2_poly], True, cyan,  4)

        # Zone labels near horizon
        cv2.putText(
            frame, "ZONE 1 (Left)",
            (zone1_poly[0][0] - 100, zone1_poly[0][1] - 20),
            cv2.FONT_HERSHEY_DUPLEX, 1.3, amber, 3, cv2.LINE_AA
        )
        cv2.putText(
            frame, "ZONE 2 (Right)",
            (zone2_poly[0][0] + 50, zone2_poly[0][1] - 20),
            cv2.FONT_HERSHEY_DUPLEX, 1.3, cyan, 3, cv2.LINE_AA
        )

        # 5B. YOLO DETECTION + BYTETRACK TRACKING
        results = model.track(
            frame,
            conf=0.40,
            imgsz=640,
            device=device,
            tracker="bytetrack.yaml",
            persist=True,
            verbose=False
        )

        active_zone1 = 0
        active_zone2 = 0

        for result in results:

            boxes = result.boxes
            if boxes is None or len(boxes) == 0:
                continue

            for i in range(len(boxes)):

                box = boxes[i]

                x1, y1, x2, y2 = map(int, box.xyxy[0].tolist())

                class_id   = int(box.cls[0])
                confidence = float(box.conf[0])
                raw_class  = model.names[class_id]

                bw = max(1, x2 - x1)
                bh = max(1, y2 - y1)
                aspect_ratio = bh / bw

                # Bottom-center contact point on ground
                center_x = (x1 + x2) / 2.0
                bottom_y = float(y2)
                point    = (center_x, bottom_y)

                # Check if vehicle is inside either zone
                in_zone1 = cv2.pointPolygonTest(zone1_poly, point, False) >= 0
                in_zone2 = cv2.pointPolygonTest(zone2_poly, point, False) >= 0

                # Discard detections outside road regions (pedestrians on dirt/sidewalk)
                if not (in_zone1 or in_zone2):
                    continue

                # Filter pedestrians walking upright falsely detected as 2-Wheelers
                if raw_class == "2-Wheeler":
                    if confidence < 0.58 or aspect_ratio > 2.05:
                        continue

                # Count active vehicles in each zone for real-time density
                if in_zone1:
                    active_zone1 += 1
                else:
                    active_zone2 += 1

                # 5C. TEMPORAL STABILIZATION VIA TRACK VOTING
                display_class = raw_class

                if box.id is not None:
                    track_id = int(box.id[0])
                    track_history_len[track_id] += 1
                    
                    # Accumulate model votes across time for this vehicle
                    track_votes[track_id][raw_class] += confidence
                    
                    # Stable class is the genuine consensus across track history
                    stable_class = max(track_votes[track_id].items(), key=lambda item: item[1])[0]
                    display_class = stable_class

                    # Cumulative vehicle counting: register once confirmed for >= 3 frames
                    prev_counted = track_counted_class.get(track_id)
                    if prev_counted is None:
                        if track_history_len[track_id] >= 3:
                            if stable_class in class_counts:
                                class_counts[stable_class] += 1
                                track_counted_class[track_id] = stable_class
                    elif prev_counted != stable_class:
                        # Seamlessly correct tally if consensus solidifies
                        if stable_class in class_counts and prev_counted in class_counts:
                            class_counts[prev_counted] -= 1
                            class_counts[stable_class] += 1
                            track_counted_class[track_id] = stable_class

                # Draw bounding box
                cv2.rectangle(frame, (x1, y1), (x2, y2), green, 3)

                label = f"{display_class} {confidence:.2f}"
                if box.id is not None:
                    track_id = int(box.id[0])
                    label = f"ID:{track_id} {label}"

                cv2.putText(
                    frame, label,
                    (x1, max(y1 - 5, 15)),
                    cv2.FONT_HERSHEY_DUPLEX, 0.95, white, 3, cv2.LINE_AA
                )

        # 5D. HORIZONTAL LINE
        line_y = int(height * 0.72)
        cv2.line(frame, (0, line_y), (width, line_y), yellow, 5)

        # 5E. DASHBOARD (VEHICLE COUNT + TRAFFIC DENSITY)
        panel_x      = 60
        panel_y      = 60
        panel_width  = 1150
        panel_height = 1080

        overlay = frame.copy()
        cv2.rectangle(
            overlay,
            (panel_x, panel_y),
            (panel_x + panel_width, panel_y + panel_height),
            (10, 10, 10), -1
        )
        cv2.addWeighted(overlay, 0.85, frame, 0.15, 0, frame)
        cv2.rectangle(
            frame,
            (panel_x, panel_y),
            (panel_x + panel_width, panel_y + panel_height),
            green, 7
        )

        # Section A: Cumulative Vehicle Count
        cv2.putText(
            frame, "VEHICLE COUNT",
            (panel_x + 40, panel_y + 80),
            cv2.FONT_HERSHEY_DUPLEX, 2.3, green, 5, cv2.LINE_AA
        )
        cv2.line(
            frame,
            (panel_x + 35, panel_y + 118),
            (panel_x + panel_width - 35, panel_y + 118),
            green, 4
        )

        y_pos = panel_y + 195
        for name, count in class_counts.items():
            cv2.putText(
                frame, f"{name}: {count}",
                (panel_x + 40, y_pos),
                cv2.FONT_HERSHEY_DUPLEX, 1.75, white, 3, cv2.LINE_AA
            )
            y_pos += 78

        total_vehicles = sum(class_counts.values())
        cv2.putText(
            frame, f"TOTAL VEHICLES: {total_vehicles}",
            (panel_x + 40, y_pos + 8),
            cv2.FONT_HERSHEY_DUPLEX, 1.9, green, 4, cv2.LINE_AA
        )

        # Divider
        divider_y = y_pos + 60
        cv2.line(
            frame,
            (panel_x + 35, divider_y),
            (panel_x + panel_width - 35, divider_y),
            yellow, 3
        )

        # Section B: Traffic Density (Real-Time Zone Counts & Status)
        cv2.putText(
            frame, "TRAFFIC DENSITY",
            (panel_x + 40, divider_y + 62),
            cv2.FONT_HERSHEY_DUPLEX, 2.0, yellow, 4, cv2.LINE_AA
        )

        z1_label, z1_color = get_density_label(active_zone1)
        z2_label, z2_color = get_density_label(active_zone2)

        cv2.putText(
            frame, f"Zone 1 (Left):  {active_zone1} vehicles",
            (panel_x + 40, divider_y + 135),
            cv2.FONT_HERSHEY_DUPLEX, 1.5, white, 3, cv2.LINE_AA
        )
        cv2.putText(
            frame, f"Density: {z1_label}",
            (panel_x + 40, divider_y + 192),
            cv2.FONT_HERSHEY_DUPLEX, 1.4, z1_color, 3, cv2.LINE_AA
        )

        cv2.putText(
            frame, f"Zone 2 (Right): {active_zone2} vehicles",
            (panel_x + 40, divider_y + 262),
            cv2.FONT_HERSHEY_DUPLEX, 1.5, white, 3, cv2.LINE_AA
        )
        cv2.putText(
            frame, f"Density: {z2_label}",
            (panel_x + 40, divider_y + 319),
            cv2.FONT_HERSHEY_DUPLEX, 1.4, z2_color, 3, cv2.LINE_AA
        )

        # 5F. SAVE FRAME
        out.write(frame)

        frame_count += 1

        if frame_count % 50 == 0:
            progress = (
                frame_count / total_frames * 100
                if total_frames > 0 else 0
            )
            print(
                f"Processed: {frame_count}/{total_frames} "
                f"frames ({progress:.1f}%)"
            )

finally:

    cap.release()
    out.release()


# 6. FINAL RESULTS

print("\nVideo processing completed!")
print("Total frames processed:", frame_count)
print("\nFinal vehicle counts:")
for name, count in class_counts.items():
    print(f"  {name}: {count}")
print("Total vehicles:", sum(class_counts.values()))
print("\nSaved as:", output_path)
