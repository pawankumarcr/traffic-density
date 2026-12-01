import React, { useState, useRef } from 'react';
import {
  UploadCloud,
  FileVideo,
  CheckCircle2,
  AlertCircle,
  Play,
  RotateCcw,
  Sliders,
  Trash2,
  RefreshCw,
  Clock,
  Film,
  HardDrive,
  Activity,
  Gauge,
  BarChart3,
  TrendingUp,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Cell,
  AreaChart,
  Area,
} from 'recharts';
import { useTraffic } from '../context/TrafficContext';

const SUPPORTED_EXTENSIONS = ['.mp4', '.avi', '.mov', '.mkv', '.webm', '.m4v'];

export const VideoProcessingView = () => {
  const {
    videoFile,
    videoMetadata,
    handleSetVideo,
    removeVideo,
    categoryFilters,
    setCategoryFilters,
    densityConfig,
    setDensityConfig,
    processingState,
    startProcessing,
    pauseProcessing,
    resumeProcessing,
    cancelProcessing,
    stats,
    timeSeriesData,
    speedHistogram,
    volumeHistogram,
    setActiveTab,
  } = useTraffic();

  const [isDragging, setIsDragging] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const fileInputRef = useRef(null);

  const processUploadedFile = (file) => {
    setErrorMessage('');
    if (!file) return;

    const ext = '.' + file.name.split('.').pop().toLowerCase();
    if (!SUPPORTED_EXTENSIONS.includes(ext) && !file.type.startsWith('video/')) {
      setErrorMessage(
        `Unsupported video format (${ext}). Supported formats: MP4, AVI, MOV, MKV, WEBM.`
      );
      return;
    }

    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.src = url;

    video.onloadedmetadata = () => {
      const minutes = Math.floor(video.duration / 60);
      const seconds = Math.floor(video.duration % 60);
      const durationFormatted = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
      const fileSizeMB = (file.size / (1024 * 1024)).toFixed(2) + ' MB';

      const metadata = {
        name: file.name,
        size: fileSizeMB,
        rawBytes: file.size,
        duration: durationFormatted,
        rawDuration: video.duration,
        resolution: `${video.videoWidth || 1920}x${video.videoHeight || 1080}`,
        fps: 30,
      };

      handleSetVideo(file, metadata, url);
    };

    video.onerror = () => {
      setErrorMessage('Failed to decode video file. Please check if file is corrupted.');
    };
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) processUploadedFile(droppedFile);
  };

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) processUploadedFile(selectedFile);
  };

  const toggleCategory = (key) => {
    if (key === 'all') {
      const nextAll = !categoryFilters.all;
      setCategoryFilters({
        all: nextAll,
        twoWheelers: nextAll,
        threeWheelers: nextAll,
        carsVansJeeps: nextAll,
        buses: nextAll,
        otherVehicles: nextAll,
      });
    } else {
      setCategoryFilters((prev) => {
        const next = { ...prev, [key]: !prev[key] };
        const allSelected =
          next.twoWheelers &&
          next.threeWheelers &&
          next.carsVansJeeps &&
          next.buses &&
          next.otherVehicles;
        return { ...next, all: allSelected };
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight">
            Video Processing & Model Analysis
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Upload traffic footage to run multi-class vehicle detection, velocity histograms, and density estimation.
          </p>
        </div>

        {videoMetadata && (
          <div className="flex items-center gap-3">
            {processingState.status === 'Processing' && (
              <button
                onClick={pauseProcessing}
                className="px-4 py-2 rounded-xl bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 border border-amber-500/30 font-medium text-xs flex items-center gap-2"
              >
                Pause Processing
              </button>
            )}
            {processingState.status === 'Paused' && (
              <button
                onClick={resumeProcessing}
                className="px-4 py-2 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/30 font-medium text-xs flex items-center gap-2"
              >
                Resume Processing
              </button>
            )}
            {(processingState.status === 'Processing' || processingState.status === 'Paused') && (
              <button
                onClick={cancelProcessing}
                className="px-4 py-2 rounded-xl bg-red-600/20 hover:bg-red-600/30 text-red-300 border border-red-500/30 font-medium text-xs flex items-center gap-2"
              >
                Cancel
              </button>
            )}
            {processingState.status === 'Idle' && (
              <button
                onClick={startProcessing}
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm shadow-lg shadow-blue-500/25 flex items-center gap-2 transition-all"
              >
                <Play className="w-4 h-4 fill-white" />
                Start Processing
              </button>
            )}
          </div>
        )}
      </div>

      {/* Upload Box */}
      {!videoMetadata ? (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`p-10 rounded-2xl border-2 border-dashed transition-all text-center flex flex-col items-center justify-center min-h-[280px] ${
            isDragging
              ? 'border-blue-500 bg-blue-500/10'
              : 'border-slate-800 bg-slate-900/40 hover:border-slate-700'
          }`}
        >
          <div className="w-16 h-16 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mb-4 shadow-inner">
            <UploadCloud className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-semibold text-white">
            Drag and drop traffic surveillance video here
          </h3>
          <p className="text-xs text-slate-400 max-w-md mt-1 mb-6">
            Supported formats: MP4, AVI, MOV, MKV, WEBM. The video will be processed through the YOLO11 model pipeline.
          </p>

          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".mp4,.avi,.mov,.mkv,.webm,.m4v,video/*"
            className="hidden"
          />

          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium shadow-md shadow-blue-500/20 transition-all"
          >
            Browse Video Files
          </button>

          {errorMessage && (
            <div className="mt-4 p-3 rounded-xl bg-red-950/40 border border-red-900/60 text-red-300 text-xs flex items-center gap-2 max-w-md text-left">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
              <span>{errorMessage}</span>
            </div>
          )}
        </div>
      ) : (
        /* Video Metadata Bar */
        <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
              <FileVideo className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-white">{videoMetadata.name}</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  Ready
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 mt-1">
                <span className="flex items-center gap-1">
                  <HardDrive className="w-3.5 h-3.5 text-slate-500" /> {videoMetadata.size}
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-slate-500" /> {videoMetadata.duration}
                </span>
                <span className="flex items-center gap-1">
                  <Film className="w-3.5 h-3.5 text-slate-500" /> {videoMetadata.resolution}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Replace Video
            </button>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".mp4,.avi,.mov,.mkv,.webm,video/*"
              className="hidden"
            />
            <button
              onClick={removeVideo}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-red-950/40 hover:bg-red-900/60 text-red-300 border border-red-900/50 flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" /> Remove
            </button>
          </div>
        </div>
      )}

      {/* Live Processing Telemetry & Progress Card */}
      <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-500 animate-pulse"></span>
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">
              Inference Telemetry & Progress
            </h3>
          </div>
          <span className="text-xs font-mono text-slate-400">
            Status: <span className="text-blue-400 font-bold">{processingState.status}</span>
          </span>
        </div>

        {/* Progress bar */}
        <div>
          <div className="flex justify-between text-xs text-slate-400 mb-1.5">
            <span>YOLO11 Model Processing: {processingState.progress}%</span>
            <span>
              Frame {processingState.currentFrame} / {processingState.totalFrames}
            </span>
          </div>
          <div className="w-full bg-slate-800 rounded-full h-2.5 overflow-hidden">
            <div
              className="bg-gradient-to-r from-blue-500 via-indigo-500 to-emerald-500 h-2.5 rounded-full transition-all duration-300"
              style={{ width: `${processingState.progress}%` }}
            />
          </div>
        </div>

        {/* Telemetry Metric Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center pt-2">
          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
            <span className="text-[10px] uppercase text-slate-500 block">Processing Speed</span>
            <span className="text-lg font-bold text-white">{processingState.fps.toFixed(1)} FPS</span>
          </div>
          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
            <span className="text-[10px] uppercase text-slate-500 block">Elapsed Time</span>
            <span className="text-lg font-bold text-white">{stats.elapsedTime}</span>
          </div>
          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
            <span className="text-[10px] uppercase text-slate-500 block">Total Detected</span>
            <span className="text-lg font-bold text-blue-400">{stats.totalVehicles}</span>
          </div>
          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
            <span className="text-[10px] uppercase text-slate-500 block">Current Density</span>
            <span
              className={`text-lg font-bold ${
                stats.currentDensity === 'High'
                  ? 'text-red-400'
                  : stats.currentDensity === 'Moderate'
                  ? 'text-amber-400'
                  : 'text-emerald-400'
              }`}
            >
              {stats.currentDensity} ({stats.densityOccupancyPercent}%)
            </span>
          </div>
        </div>
      </div>

      {/* Histograms & Graphs Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Graph 1: Vehicle Inflow Volume Histogram by Interval */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-white">
                Vehicle Inflow Volume Histogram
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Distribution of vehicle entries detected per time segment
              </p>
            </div>
            <BarChart3 className="w-5 h-5 text-blue-400" />
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={volumeHistogram} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="interval" stroke="#64748b" fontSize={11} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="total" fill="#3b82f6" radius={[6, 6, 0, 0]} name="Vehicles Detected" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Graph 2: Speed / Velocity Histogram Distribution */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-white">
                Vehicle Velocity Distribution Histogram
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Histogram of estimated traffic speeds across all lanes
              </p>
            </div>
            <Gauge className="w-5 h-5 text-emerald-400" />
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={speedHistogram} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="bin" stroke="#64748b" fontSize={10} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]} name="Vehicle Count">
                  {speedHistogram.map((entry, idx) => (
                    <Cell
                      key={`cell-${idx}`}
                      fill={
                        entry.densityLevel === 'High'
                          ? '#ef4444'
                          : entry.densityLevel === 'Moderate'
                          ? '#f59e0b'
                          : '#10b981'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Configuration Cards Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Vehicle Category Filter */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">
              Vehicle Counting Categories
            </h3>
            <span className="text-[11px] text-slate-400">YOLO11 Classes</span>
          </div>

          <div className="space-y-2">
            <label
              onClick={() => toggleCategory('all')}
              className="flex items-center justify-between p-2.5 rounded-xl bg-slate-800/40 hover:bg-slate-800/70 border border-slate-700/60 cursor-pointer text-xs"
            >
              <span className="text-white font-medium">Count All Vehicles</span>
              <input
                type="checkbox"
                checked={categoryFilters.all}
                readOnly
                className="w-4 h-4 rounded text-blue-600 bg-slate-700 border-slate-600"
              />
            </label>

            <label
              onClick={() => toggleCategory('twoWheelers')}
              className="flex items-center justify-between p-2.5 rounded-xl bg-slate-800/40 hover:bg-slate-800/70 border border-slate-700/60 cursor-pointer text-xs"
            >
              <span className="text-slate-300">2-Wheelers (Bikes/Scooters)</span>
              <input
                type="checkbox"
                checked={categoryFilters.twoWheelers}
                readOnly
                className="w-4 h-4 rounded text-blue-600 bg-slate-700 border-slate-600"
              />
            </label>

            <label
              onClick={() => toggleCategory('threeWheelers')}
              className="flex items-center justify-between p-2.5 rounded-xl bg-slate-800/40 hover:bg-slate-800/70 border border-slate-700/60 cursor-pointer text-xs"
            >
              <span className="text-slate-300">3-Wheelers (Auto-rickshaws)</span>
              <input
                type="checkbox"
                checked={categoryFilters.threeWheelers}
                readOnly
                className="w-4 h-4 rounded text-blue-600 bg-slate-700 border-slate-600"
              />
            </label>

            <label
              onClick={() => toggleCategory('carsVansJeeps')}
              className="flex items-center justify-between p-2.5 rounded-xl bg-slate-800/40 hover:bg-slate-800/70 border border-slate-700/60 cursor-pointer text-xs"
            >
              <span className="text-slate-300">Cars / Vans / Jeeps</span>
              <input
                type="checkbox"
                checked={categoryFilters.carsVansJeeps}
                readOnly
                className="w-4 h-4 rounded text-blue-600 bg-slate-700 border-slate-600"
              />
            </label>

            <label
              onClick={() => toggleCategory('buses')}
              className="flex items-center justify-between p-2.5 rounded-xl bg-slate-800/40 hover:bg-slate-800/70 border border-slate-700/60 cursor-pointer text-xs"
            >
              <span className="text-slate-300">Buses</span>
              <input
                type="checkbox"
                checked={categoryFilters.buses}
                readOnly
                className="w-4 h-4 rounded text-blue-600 bg-slate-700 border-slate-600"
              />
            </label>

            <label
              onClick={() => toggleCategory('otherVehicles')}
              className="flex items-center justify-between p-2.5 rounded-xl bg-slate-800/40 hover:bg-slate-800/70 border border-slate-700/60 cursor-pointer text-xs"
            >
              <span className="text-slate-300">Other Vehicles (Trucks/Heavy)</span>
              <input
                type="checkbox"
                checked={categoryFilters.otherVehicles}
                readOnly
                className="w-4 h-4 rounded text-blue-600 bg-slate-700 border-slate-600"
              />
            </label>
          </div>
        </div>

        {/* Traffic Density Thresholds */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">
              Traffic Density Thresholds
            </h3>
            <span className="text-xs text-blue-400 font-medium">Automatic Assessment</span>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="text-slate-400 block mb-1">
                Analysis Interval: {densityConfig.intervalSeconds}s
              </label>
              <input
                type="range"
                min="1"
                max="30"
                value={densityConfig.intervalSeconds}
                onChange={(e) =>
                  setDensityConfig({
                    ...densityConfig,
                    intervalSeconds: Number(e.target.value),
                  })
                }
                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500"
              />
            </div>

            <div className="pt-2 border-t border-slate-800/80 space-y-2">
              <span className="text-[11px] font-semibold uppercase text-slate-400 block">
                Density Classification Bands
              </span>
              <div className="flex items-center justify-between p-2 rounded-lg bg-slate-950 border border-slate-800">
                <span className="flex items-center gap-1.5 text-emerald-400 font-medium">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Low Density
                </span>
                <span className="text-slate-300">&lt; {densityConfig.thresholds.low}% Occupancy</span>
              </div>
              <div className="flex items-center justify-between p-2 rounded-lg bg-slate-950 border border-slate-800">
                <span className="flex items-center gap-1.5 text-amber-400 font-medium">
                  <span className="w-2 h-2 rounded-full bg-amber-500"></span> Moderate Density
                </span>
                <span className="text-slate-300">
                  {densityConfig.thresholds.low}% - {densityConfig.thresholds.moderate}% Occupancy
                </span>
              </div>
              <div className="flex items-center justify-between p-2 rounded-lg bg-slate-950 border border-slate-800">
                <span className="flex items-center gap-1.5 text-red-400 font-medium">
                  <span className="w-2 h-2 rounded-full bg-red-500"></span> High Density
                </span>
                <span className="text-slate-300">&gt; {densityConfig.thresholds.moderate}% Occupancy</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
