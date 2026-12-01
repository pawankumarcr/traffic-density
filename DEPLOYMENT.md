# Deployment Guide — Traffic Density Analysis

## Architecture Overview
- **Frontend (React + Vite):** Static SPA (`C:\Users\pawan\vandalur-dashboard`)
- **Backend (FastAPI + YOLO ONNX + OpenCV + RapidOCR + FFmpeg):** Long-running Python service (`C:\vandalurv\api`)
- **Database:** PostgreSQL / Supabase PostgreSQL

> [!IMPORTANT]
> **Why the backend cannot run on serverless platforms (e.g. Vercel Functions / AWS Lambda):**
> Video processing with YOLO (`best.onnx`), OpenCV, RapidOCR, and FFmpeg requires persistent disk storage for uploaded/processed videos, several GB of RAM, and long-running background tasks (often > 60s). Deploy the backend on a **container/VM host** such as **RunPod, AWS EC2 (g4dn/t3.large+), DigitalOcean, or Railway (Docker)**.

---

## 1. Database Setup (Supabase)
1. Create a Supabase project and open the **SQL Editor**.
2. Run [001_traffic_analysis_schema.sql](file:///C:/vandalurv/supabase/migrations/001_traffic_analysis_schema.sql) to create `public.videos` and `public.traffic_analyses` with `auth.users` foreign keys and Row Level Security (RLS) enabled.
3. Copy your **Project URL** and **Publishable (anon) key** into the frontend `.env` (never expose the `service_role` key in the frontend).

---

## 2. Backend Deployment (`C:\vandalurv\api`)
1. Copy `.env.example` to `.env` and fill in `DB_HOST`, `DB_PASSWORD`, `TRAFFIC_AUTH_SECRET`, and `CORS_ORIGINS` (include your deployed frontend URL).
2. Ensure `ffmpeg` is installed on the host (`apt-get install -y ffmpeg`).
3. Install Python dependencies:
   ```bash
   pip install -r requirements.txt rapidocr-onnxruntime
   ```
4. Start the FastAPI server:
   ```bash
   uvicorn main:app --host 0.0.0.0 --port 8002
   ```

---

## 3. Frontend Deployment (`C:\Users\pawan\vandalur-dashboard`)
Recommended hosts: **Vercel** or **Netlify**.
1. Set environment variables in your hosting dashboard (see `.env.example`):
   - `VITE_API_URL=https://your-backend-domain.com`
   - `VITE_SUPABASE_URL=https://your-project-ref.supabase.co`
   - `VITE_SUPABASE_ANON_KEY=your_supabase_publishable_anon_key`
2. Build command:
   ```bash
   npm install && npm run build
   ```
3. Output directory: `dist`
