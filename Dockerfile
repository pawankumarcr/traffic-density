FROM python:3.11-slim

WORKDIR /app

# System dependencies for OpenCV and FFmpeg video encoding
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    libgl1 \
    libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

COPY api/requirements.txt /app/api/requirements.txt
RUN pip install --no-cache-dir -r /app/api/requirements.txt rapidocr-onnxruntime

COPY api /app/api
COPY dataset/runs/detect/train_corrected/weights/best.onnx /app/dataset/runs/detect/train_corrected/weights/best.onnx

WORKDIR /app/api

EXPOSE 7860

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "7860"]
