
import os
import uuid
import shutil
import subprocess

from fastapi import FastAPI, UploadFile, File, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from processor import process_video


app = FastAPI(title="Traffic Density API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:5174",
        "http://localhost:5175",
        "http://localhost:5176",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
UPLOAD_DIR = os.path.join(BASE_DIR, "uploads")
OUTPUT_DIR = os.path.join(BASE_DIR, "outputs")

os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(OUTPUT_DIR, exist_ok=True)

ALLOWED_EXTENSIONS = {".mp4", ".avi", ".mov", ".mkv", ".webm"}

jobs = {}


@app.get("/")
def home():
    return {"message": "Traffic Density API is running"}


@app.get("/health")
def health():
    return {"status": "online"}


def run_processing(job_id, input_path, output_path):
    try:
        jobs[job_id]["status"] = "processing"

        def update_progress(progress_data):
            jobs[job_id].update(progress_data)

        result = process_video(
            input_path,
            output_path,
            progress_callback=update_progress
        )

        jobs[job_id].update({
            "status": "completed",
            "progress": 100,
            "result": result
        })

    except Exception as error:
        jobs[job_id].update({
            "status": "failed",
            "error": str(error)
        })


@app.post("/upload")
async def upload_video(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...)
):
    extension = os.path.splitext(file.filename or "")[1].lower()

    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported video format."
        )

    job_id = str(uuid.uuid4())

    input_path = os.path.join(
        UPLOAD_DIR,
        f"{job_id}{extension}"
    )

    output_path = os.path.join(
        OUTPUT_DIR,
        f"{job_id}_processed.mp4"
    )
    original_preview_path = os.path.join(
        UPLOAD_DIR,
        f"{job_id}_preview.mp4"
    )

    try:
        with open(input_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    finally:
        await file.close()

    try:
        subprocess.run(
            [
                "ffmpeg", "-y", "-i", input_path,
                "-map", "0:v:0", "-map", "0:a?",
                "-vf", "scale='min(1920,iw)':-2",
                "-c:v", "libx264", "-profile:v", "main", "-level:v", "4.1",
                "-pix_fmt", "yuv420p", "-preset", "veryfast", "-crf", "23",
                "-c:a", "aac", "-b:a", "128k",
                "-movflags", "+faststart",
                original_preview_path,
            ],
            check=True,
            capture_output=True,
            text=True,
        )
    except subprocess.CalledProcessError as error:
        raise HTTPException(
            status_code=400,
            detail=f"Could not prepare browser video preview: {error.stderr[-1000:]}",
        ) from error

    jobs[job_id] = {
        "status": "queued",
        "progress": 0,
        "processed_frames": 0,
        "total_frames": 0,
        "original_preview_path": original_preview_path
    }

    background_tasks.add_task(
        run_processing,
        job_id,
        input_path,
        output_path
    )

    return {
        "message": "Video uploaded successfully.",
        "job_id": job_id,
        "status": "queued"
    }



@app.get("/original/{job_id}")
def get_original_preview(job_id: str):
    if job_id not in jobs:
        raise HTTPException(status_code=404, detail="Job not found.")

    preview_path = jobs[job_id].get("original_preview_path")
    if not preview_path or not os.path.exists(preview_path):
        raise HTTPException(status_code=404, detail="Original video preview not found.")

    # No filename parameter: serve inline so the browser can play it.
    return FileResponse(preview_path, media_type="video/mp4")

@app.get("/status/{job_id}")
def get_status(job_id: str):
    if job_id not in jobs:
        raise HTTPException(
            status_code=404,
            detail="Job not found."
        )

    return jobs[job_id]


@app.get("/result/{job_id}")
def get_result(job_id: str):
    if job_id not in jobs:
        raise HTTPException(
            status_code=404,
            detail="Job not found."
        )

    if jobs[job_id]["status"] != "completed":
        raise HTTPException(
            status_code=409,
            detail="Video processing is not completed yet."
        )

    output_path = jobs[job_id]["result"]["output_path"]

    if not os.path.exists(output_path):
        raise HTTPException(
            status_code=404,
            detail="Processed video file not found."
        )

    return FileResponse(
        output_path,
        media_type="video/mp4",
        filename="traffic_processed.mp4"
    )


@app.get("/saved-video")
def saved_video():
    video_path = os.path.join(
        OUTPUT_DIR,
        "d4b8cc78-17fb-4f54-9d7c-7b15ceb32edc_processed.mp4"
    )

    if not os.path.exists(video_path):
        raise HTTPException(
            status_code=404,
            detail="Saved video not found."
        )

    return FileResponse(
        video_path,
        media_type="video/mp4",
        filename="processed_traffic.mp4"
    )


