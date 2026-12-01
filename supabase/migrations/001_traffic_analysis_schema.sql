-- Safe, idempotent Supabase PostgreSQL migration for Traffic Density Analysis
-- Preserves existing records and enforces Row Level Security (RLS)

-- 1. Videos table linked to Supabase auth.users
CREATE TABLE IF NOT EXISTS public.videos (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    job_id TEXT UNIQUE NOT NULL,
    filename TEXT NOT NULL,
    file_path TEXT,
    result_path TEXT,
    status TEXT NOT NULL DEFAULT 'queued',
    duration DOUBLE PRECISION,
    upload_date TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. User-specific analysis history (vehicle counts + traffic density)
CREATE TABLE IF NOT EXISTS public.traffic_analyses (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    video_id BIGINT REFERENCES public.videos(id) ON DELETE SET NULL,
    job_id TEXT UNIQUE NOT NULL,
    video_name TEXT NOT NULL,
    vehicle_counts JSONB NOT NULL DEFAULT '{}'::jsonb,
    total_vehicles INTEGER NOT NULL DEFAULT 0,
    traffic_density TEXT,
    average_occupancy DOUBLE PRECISION,
    graph_data JSONB NOT NULL DEFAULT '[]'::jsonb,
    footage_start_time TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_videos_user_id ON public.videos(user_id);
CREATE INDEX IF NOT EXISTS idx_traffic_analyses_user_id ON public.traffic_analyses(user_id);
CREATE INDEX IF NOT EXISTS idx_traffic_analyses_created_at ON public.traffic_analyses(created_at DESC);

-- 3. Enable Row Level Security (never disable RLS)
ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.traffic_analyses ENABLE ROW LEVEL SECURITY;

-- 4. User-scoped RLS policies for public.videos
DROP POLICY IF EXISTS "Users can view own videos" ON public.videos;
CREATE POLICY "Users can view own videos"
    ON public.videos FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own videos" ON public.videos;
CREATE POLICY "Users can insert own videos"
    ON public.videos FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own videos" ON public.videos;
CREATE POLICY "Users can update own videos"
    ON public.videos FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own videos" ON public.videos;
CREATE POLICY "Users can delete own videos"
    ON public.videos FOR DELETE
    USING (auth.uid() = user_id);

-- 5. User-scoped RLS policies for public.traffic_analyses
DROP POLICY IF EXISTS "Users can view own analyses" ON public.traffic_analyses;
CREATE POLICY "Users can view own analyses"
    ON public.traffic_analyses FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own analyses" ON public.traffic_analyses;
CREATE POLICY "Users can insert own analyses"
    ON public.traffic_analyses FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own analyses" ON public.traffic_analyses;
CREATE POLICY "Users can update own analyses"
    ON public.traffic_analyses FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own analyses" ON public.traffic_analyses;
CREATE POLICY "Users can delete own analyses"
    ON public.traffic_analyses FOR DELETE
    USING (auth.uid() = user_id);
