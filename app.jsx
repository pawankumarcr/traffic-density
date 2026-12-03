
import { useState, useEffect } from "react";
import "./index.css";
import {
  Bike,
  Car,
  Bus,
  Truck,
  CarTaxiFront,
  Activity,
  BarChart3,
  TrendingUp,
  Layers,
  Sparkles,
} from "lucide-react";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

const API_URL = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8002").replace(/\/+$/, "");

function authHeaders() {
  const token = localStorage.getItem("traffic_access_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

const VEHICLE_CLASSES = [
  "2-Wheeler",
  "3-Wheeler (Auto)",
  "Car/Van/Jeep",
  "Buses 2-Axle",
  "Other vehicles",
];

const VEHICLE_CONFIGS = {
  "2-Wheeler": {
    label: "2-Wheeler",
    subtext: "Motorcycles & Scooters",
    icon: Bike,
    color: "#38bdf8",
    glow: "rgba(56, 189, 248, 0.25)",
    iconBg: "rgba(56, 189, 248, 0.12)",
    iconBorder: "rgba(56, 189, 248, 0.28)",
  },
  "3-Wheeler (Auto)": {
    label: "3-Wheeler (Auto)",
    subtext: "Auto Rickshaws",
    icon: CarTaxiFront,
    color: "#facc15",
    glow: "rgba(250, 204, 21, 0.25)",
    iconBg: "rgba(250, 204, 21, 0.12)",
    iconBorder: "rgba(250, 204, 21, 0.28)",
  },
  "Car/Van/Jeep": {
    label: "Car / Van / Jeep",
    subtext: "Light Motor Vehicles",
    icon: Car,
    color: "#34d399",
    glow: "rgba(52, 211, 153, 0.25)",
    iconBg: "rgba(52, 211, 153, 0.12)",
    iconBorder: "rgba(52, 211, 153, 0.28)",
  },
  "Buses 2-Axle": {
    label: "Buses 2-Axle",
    subtext: "Public & Private Buses",
    icon: Bus,
    color: "#fb923c",
    glow: "rgba(251, 146, 60, 0.25)",
    iconBg: "rgba(251, 146, 60, 0.12)",
    iconBorder: "rgba(251, 146, 60, 0.28)",
  },
  "Other vehicles": {
    label: "Other Vehicles",
    subtext: "LCVs, Trucks & Multi-Axle",
    icon: Truck,
    color: "#a78bfa",
    glow: "rgba(167, 139, 250, 0.25)",
    iconBg: "rgba(167, 139, 250, 0.12)",
    iconBorder: "rgba(167, 139, 250, 0.28)",
  },
};

const NAV_ITEMS = [
  "Dashboard",
  "Video Processing",
  "Vehicle Analysis",
  "Traffic Density",
  "Settings",
];

function formatBytes(bytes) {
  if (!bytes) return "0 Bytes";

  const units = ["Bytes", "KB", "MB", "GB"];
  const i = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );

  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${units[i]}`;
}

function normalizeDensity(value) {
  if (typeof value !== "string") return null;

  const normalized = value.trim().toLowerCase();

  return {
    low: "Low",
    moderate: "Moderate",
    medium: "Moderate",
    high: "High",
  }[normalized] || null;
}

function getDensityFromCount(count) {
  return count <= 8 ? "Low" : count <= 20 ? "Moderate" : "High";
}

function detectFootageStartTime(file) {
  if (!file) return "00:00";
  const name = file.name || "";
  // Match HHMMSS or HHMM in filename (e.g. roi_test_0920.mp4 -> 09:20, 14_30.mp4 -> 14:30)
  const sepMatch = name.match(/(?:^|[^0-9])([01]?\d|2[0-3])[:_-]([0-5]\d)(?:[:_-]([0-5]\d))?(?:[^0-9]|$)/);
  if (sepMatch) {
    return `${String(sepMatch[1]).padStart(2, "0")}:${sepMatch[2]}`;
  }
  const compactMatch = name.match(/(?:^|[^0-9])([01]\d|2[0-3])([0-5]\d)(?:[0-5]\d)?(?:[^0-9]|$)/);
  if (compactMatch) {
    return `${compactMatch[1]}:${compactMatch[2]}`;
  }
  if (file.lastModified) {
    const d = new Date(file.lastModified);
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }
  return "00:00";
}

function formatFootageClockTime(secondsOffset, startTime = "00:00:00") {
  const [hStr, mStr, sStr] = (startTime || "00:00:00").split(":");
  const baseSeconds =
    (Number(hStr) || 0) * 3600 +
    (Number(mStr) || 0) * 60 +
    (Number(sStr) || 0);
  const totalSeconds = baseSeconds + Math.max(0, Math.round(Number(secondsOffset) || 0));
  const hours24 = Math.floor(totalSeconds / 3600) % 24;
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const period = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")} ${period}`;
}

function App() {
  const [activePage, setActivePage] = useState("Dashboard");

  // Scroll to top of the page whenever user changes sections
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [activePage]);

  const [authMode, setAuthMode] = useState("login");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authConfirmPassword, setAuthConfirmPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [isAdminSession, setIsAdminSession] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [isExportingUsers, setIsExportingUsers] = useState(false);
  const [adminExportError, setAdminExportError] = useState("");
  const [adminReport, setAdminReport] = useState(null);
  const [isLoadingAdminReport, setIsLoadingAdminReport] = useState(false);
  const [adminReportError, setAdminReportError] = useState("");

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);

  const [status, setStatus] = useState("Waiting for video upload");
  const [progress, setProgress] = useState(0);
  const [processedFrames, setProcessedFrames] = useState(0);
  const [totalFrames, setTotalFrames] = useState(0);

  const [jobId, setJobId] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState("");

  const [vehicleCounts, setVehicleCounts] = useState(null);
  const [totalVehicles, setTotalVehicles] = useState(0);

  const [footageDensity, setFootageDensity] = useState(null);
  const [densityOccupancy, setDensityOccupancy] = useState(null);

  const [currentDensity, setCurrentDensity] = useState(null);
  const [currentOccupancy, setCurrentOccupancy] = useState(null);
  const [currentVehicleCount, setCurrentVehicleCount] = useState(null);

  // LIVE GRAPH DATA
  const [graphData, setGraphData] = useState([]);
  const [footageStartTime, setFootageStartTime] = useState("14:00");

  const [processedVideoUrl, setProcessedVideoUrl] = useState(null);
  const [processedPreviewUrl, setProcessedPreviewUrl] = useState(null);
  const [originalVideoUrl, setOriginalVideoUrl] = useState(null);
  const [originalPreviewUrl, setOriginalPreviewUrl] = useState(null);

  const [processedPreviewFailed, setProcessedPreviewFailed] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const [isDownloading, setIsDownloading] = useState(false);

  const [countingEnabled, setCountingEnabled] = useState(true);
  const [densityEnabled, setDensityEnabled] = useState(true);

  const [selectedCategories, setSelectedCategories] = useState([
    ...VEHICLE_CLASSES,
  ]);

  const [timeInterval, setTimeInterval] = useState("1 minute");

  useEffect(() => {
    const token = localStorage.getItem("traffic_access_token");
    if (!token) {
      setIsCheckingSession(false);
      return undefined;
    }

    let active = true;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    fetch(`${API_URL}/auth/me`, { headers: authHeaders(), signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          const failure = new Error(payload.detail || "Session expired.");
          failure.status = response.status;
          throw failure;
        }
        return payload.user;
      })
      .then((user) => {
        if (active && user) {
          localStorage.setItem("traffic_user", JSON.stringify(user));
          setCurrentUser(user);
        }
      })
      .catch((failure) => {
        if (!active) return;
        if (failure.status === 401) {
          localStorage.removeItem("traffic_access_token");
          localStorage.removeItem("traffic_user");
          setAuthError("Your session expired. Please sign in again.");
        } else {
          setAuthError("FastAPI at 127.0.0.1:8002 did not respond. Start the backend, then sign in again.");
        }
      })
      .finally(() => {
        window.clearTimeout(timeout);
        if (active) setIsCheckingSession(false);
      });

    return () => {
      active = false;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, []);

  async function handleAuthSubmit(event) {
    event.preventDefault();
    setAuthError("");

    if (authMode === "register" && authPassword !== authConfirmPassword) {
      setAuthError("The passwords do not match.");
      return;
    }

    setIsAuthenticating(true);
    try {
      const endpoint = authMode === "admin" ? "login" : authMode;
      const response = await fetch(`${API_URL}/auth/${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: authName.trim(),
          email: authEmail.trim(),
          password: authPassword,
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.detail || "Authentication failed. Please try again.");
      }
      if (!payload.access_token || !payload.user) {
        throw new Error("The server returned an incomplete login response.");
      }
      if (authMode === "admin" && !payload.user.is_admin) {
        throw new Error("This account does not have admin access.");
      }

      const adminLogin = authMode === "admin";
      localStorage.setItem("traffic_access_token", payload.access_token);
      localStorage.setItem("traffic_user", JSON.stringify(payload.user));
      setCurrentUser(payload.user);
      setIsAdminSession(adminLogin);
      setActivePage(adminLogin ? "Admin" : "Dashboard");
      setAuthPassword("");
      setAuthConfirmPassword("");
    } catch (authFailure) {
      setAuthError(authFailure.message || "Could not connect to the login service.");
    } finally {
      setIsAuthenticating(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem("traffic_access_token");
    localStorage.removeItem("traffic_user");
    resetAnalysisResults();
    setSelectedFile(null);
    setPreviewUrl(null);
    setCurrentUser(null);
    setIsAdminSession(false);
    setActivePage("Dashboard");
    setAuthMode("login");
    setAuthPassword("");
    setAuthConfirmPassword("");
  }

  async function downloadUsersExcel() {
    setAdminExportError("");
    setIsExportingUsers(true);
    try {
      const response = await fetch(`${API_URL}/admin/report.xlsx`, {
        headers: authHeaders(),
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.detail || "Could not export admin report.");
      }
      const fileUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = fileUrl;
      link.download = "traffic-admin-report.xlsx";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(fileUrl), 1000);
    } catch (exportError) {
      setAdminExportError(exportError.message || "Could not export admin report.");
    } finally {
      setIsExportingUsers(false);
    }
  }

  async function fetchAdminReport() {
    setAdminReportError("");
    setIsLoadingAdminReport(true);
    try {
      const response = await fetch(`${API_URL}/admin/users-report`, {
        headers: authHeaders(),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.detail || "Could not load admin report.");
      }
      setAdminReport(payload);
    } catch (err) {
      setAdminReportError(err.message || "Could not load admin report.");
    } finally {
      setIsLoadingAdminReport(false);
    }
  }

  useEffect(() => {
    if (activePage === "Admin" && currentUser?.is_admin) {
      fetchAdminReport();
    }
  }, [activePage, currentUser]);

  // Revoke uploaded video preview when changed or unmounted
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  // Load processed video for preview
  useEffect(() => {
    if (!processedVideoUrl) {
      setProcessedPreviewUrl(null);
      setProcessedPreviewFailed(false);
      setPreviewError("");
      return undefined;
    }

    let active = true;
    let objectUrl;

    setProcessedPreviewUrl(null);
    setProcessedPreviewFailed(false);
    setPreviewError("");

    fetch(processedVideoUrl, { headers: authHeaders() })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(
            `Processed video request failed (${response.status}).`
          );
        }

        const blob = await response.blob();

        if (!blob.size) {
          throw new Error("The processed video file is empty.");
        }

        if (
          ["text/html", "application/json"].some((type) =>
            blob.type.includes(type)
          )
        ) {
          throw new Error(
            "The server returned an error page instead of a video file."
          );
        }

        return blob;
      })
      .then((blob) => {
        if (!active) return;

        objectUrl = URL.createObjectURL(blob);
        setProcessedPreviewUrl(objectUrl);
      })
      .catch((loadError) => {
        if (!active) return;

        setPreviewError(
          loadError.message ||
            "The processed video could not be loaded for preview."
        );
      });

    return () => {
      active = false;

      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [processedVideoUrl]);

  useEffect(() => {
    if (!originalVideoUrl) {
      setOriginalPreviewUrl(null);
      return undefined;
    }

    let active = true;
    let objectUrl;
    setOriginalPreviewUrl(null);
    fetch(originalVideoUrl, { headers: authHeaders() })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load the original video preview.");
        const blob = await response.blob();
        if (!blob.size) throw new Error("The original video preview is empty.");
        return blob;
      })
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setOriginalPreviewUrl(objectUrl);
      })
      .catch((loadError) => {
        if (active) setPreviewError(loadError.message || "Original preview failed to load.");
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [originalVideoUrl]);

  function resetAnalysisResults() {
    setProgress(0);
    setProcessedFrames(0);
    setTotalFrames(0);

    setJobId(null);

    setVehicleCounts(null);
    setTotalVehicles(0);

    setFootageDensity(null);
    setDensityOccupancy(null);

    setCurrentDensity(null);
    setCurrentOccupancy(null);
    setCurrentVehicleCount(null);

    setGraphData([]);

    setProcessedVideoUrl(null);
    setOriginalVideoUrl(null);

    setProcessedPreviewUrl(null);
    setProcessedPreviewFailed(false);
    setPreviewError("");
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    const allowed = [".mp4", ".avi", ".mov", ".mkv", ".webm"];

    const ext = file.name
      .substring(file.name.lastIndexOf("."))
      .toLowerCase();

    if (!allowed.includes(ext)) {
      setError(
        "Unsupported file format. Upload MP4, AVI, MOV, MKV or WEBM."
      );
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    const url = URL.createObjectURL(file);

    setSelectedFile(file);
    setPreviewUrl(url);
    setFootageStartTime(detectFootageStartTime(file));

    setError("");
    setStatus("Video selected. Ready for processing.");

    resetAnalysisResults();
  }

  function toggleCategory(category) {
    setSelectedCategories((previous) =>
      previous.includes(category)
        ? previous.filter((item) => item !== category)
        : [...previous, category]
    );
  }

  // VIDEO PROCESSING + LIVE GRAPH
  async function runAnalysis() {
    if (!selectedFile) {
      setError("Please upload a video first.");
      return;
    }

    if (isProcessing) return;

    setIsProcessing(true);
    setError("");

    resetAnalysisResults();

    try {
      setStatus("Uploading video to backend...");

      const fd = new FormData();
      fd.append("file", selectedFile);

      const upload = await fetch(`${API_URL}/upload`, {
        method: "POST",
        headers: authHeaders(),
        body: fd,
      });

      if (!upload.ok) {
        throw new Error(
          (await upload.text()) || "Video upload failed."
        );
      }

      const data = await upload.json();
      const id = data.job_id;

      if (!id) {
        throw new Error("Backend did not return a job ID.");
      }

      setJobId(id);
      setOriginalVideoUrl(`${API_URL}/original/${id}`);

      setStatus("Video uploaded. Waiting for processing...");

      let polls = 0;

      while (true) {
        if (++polls > 18000) {
          throw new Error("Polling timed out. Check backend status.");
        }

        await new Promise((resolve) => setTimeout(resolve, 1500));

        const response = await fetch(`${API_URL}/status/${id}`, {
          headers: authHeaders(),
        });

        if (!response.ok) {
          throw new Error("Could not retrieve processing status.");
        }

        const sd = await response.json();

        // UPDATE PROGRESS
        setProgress(Number(sd.progress || 0));
        setProcessedFrames(Number(sd.processed_frames || 0));
        setTotalFrames(Number(sd.total_frames || 0));

        // LIVE GRAPH UPDATE
        if (sd.footage_start_time) {
          setFootageStartTime(sd.footage_start_time);
        }
        if (Array.isArray(sd.graph_data)) {
          setGraphData(sd.graph_data);
        }

        // LIVE OCCUPANCY
        const liveOccupancy =
          sd.occupancy ??
          sd.current_occupancy ??
          sd.average_occupancy;

        if (
          liveOccupancy !== undefined &&
          Number.isFinite(Number(liveOccupancy))
        ) {
          const occupancy = Number(liveOccupancy);

          setCurrentOccupancy(occupancy);

          setCurrentDensity(
            occupancy < 35
              ? "Low"
              : occupancy <= 70
                ? "Moderate"
                : "High"
          );
        } else {
          // LIVE VEHICLE COUNT FALLBACK
          const liveDetections =
            sd.detections || sd.active_tracks || sd.tracks;

          if (Array.isArray(liveDetections)) {
            setCurrentVehicleCount(liveDetections.length);

            setCurrentDensity(
              getDensityFromCount(liveDetections.length)
            );
          }
        }

        // LIVE DENSITY LABEL
        const liveLevel =
          sd.density_level ||
          sd.current_density ||
          sd.density;

        const normalizedLiveDensity = normalizeDensity(liveLevel);

        if (normalizedLiveDensity) {
          setCurrentDensity(normalizedLiveDensity);
        }

        if (sd.status === "queued") {
          setStatus("Waiting in processing queue...");
        }

        if (sd.status === "processing") {
          setStatus("YOLO is processing your video...");
        }

        if (sd.status === "failed") {
          throw new Error(sd.error || "Video processing failed.");
        }

        // PROCESSING COMPLETED
        if (sd.status === "completed") {
          const result = sd.result || {};

          setProgress(100);

          setProcessedFrames(result.total_frames || 0);
          setTotalFrames(result.total_frames || 0);

          setVehicleCounts(result.vehicle_counts || {});
          setTotalVehicles(result.total_vehicles || 0);

          // Keep graph data from status or completed result
          if (result.footage_start_time) {
            setFootageStartTime(result.footage_start_time);
          }
          if (Array.isArray(result.graph_data)) {
            setGraphData(result.graph_data);
          } else if (Array.isArray(sd.graph_data)) {
            setGraphData(sd.graph_data);
          }

          const reportedDensity =
            result.overall_density ||
            result.density_level ||
            result.density;

          const occupancyValue =
            result.average_occupancy ??
            result.occupancy;

          const occupancy = Number(occupancyValue);

          setDensityOccupancy(
            occupancyValue !== undefined &&
              Number.isFinite(occupancy)
              ? occupancy
              : null
          );

          const count = Number(result.total_vehicles || 0);

          const estimatedDensity =
            occupancyValue !== undefined &&
            Number.isFinite(occupancy)
              ? occupancy < 35
                ? "Low"
                : occupancy <= 70
                  ? "Moderate"
                  : "High"
              : getDensityFromCount(count);

          setFootageDensity(
            normalizeDensity(reportedDensity) || estimatedDensity
          );

          setProcessedVideoUrl(`${API_URL}/result/${id}`);

          setStatus("Video processing completed successfully.");

          break;
        }
      }
    } catch (err) {
      console.error(err);

      setError(err.message || "Something went wrong.");
      setStatus("Processing failed.");
    } finally {
      setIsProcessing(false);
    }
  }

  // UPLOAD PANEL
  function renderUploadPanel() {
    return (
      <div className="panel">
        <div className="panel-heading">
          <div>
            <h3>Upload Traffic Video</h3>
            <p>Select a video for traffic analysis</p>
          </div>
        </div>

        <label className="upload-area">
          <input
            type="file"
            accept="video/mp4,video/avi,video/quicktime,video/x-matroska,video/webm,.avi,.mkv"
            onChange={handleFileChange}
            disabled={isProcessing}
          />

          <h3>Upload your video</h3>

          <p>MP4, AVI, MOV, MKV and WEBM formats</p>

          <span className="browse-button">Browse Files</span>
        </label>

        {selectedFile && (
          <>
            <div className="file-details">
              <div>
                <strong>{selectedFile.name}</strong>
                <p>{formatBytes(selectedFile.size)}</p>
              </div>

              <span className="success-text">Selected</span>
            </div>

            {previewUrl && (
              <div className="video-preview">
                <video
                  src={previewUrl}
                  controls
                  preload="metadata"
                />
              </div>
            )}
          </>
        )}

        {error && (
          <p className="error-text notice">{error}</p>
        )}

        <button
          className="primary-button"
          onClick={runAnalysis}
          disabled={!selectedFile || isProcessing}
        >
          {isProcessing
            ? "Processing..."
            : "Start Traffic Analysis"}
        </button>
      </div>
    );
  }

  // PROCESSING PANEL
  function renderProcessingPanel() {
    return (
      <div className="panel processing-panel">
        <div className="panel-heading">
          <div>
            <h3>Processing Status</h3>
            <p>Live backend processing information</p>
          </div>
        </div>

        <div className="processing-status">
          <p>{status}</p>

          {jobId && (
            <p style={{ marginTop: 10 }}>
              Job ID: {jobId}
            </p>
          )}

          {error && (
            <p className="error-text" style={{ marginTop: 10 }}>
              {error}
            </p>
          )}
        </div>

        <div className="progress-track">
          <div
            className="progress-fill"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="progress-label">
          <span>{progress.toFixed(1)}% completed</span>

          <span>
            {processedFrames.toLocaleString()} /{" "}
            {totalFrames.toLocaleString()} frames
          </span>
        </div>

        <p className="notice">
          Progress is updated from the FastAPI backend while YOLO
          processes the uploaded video.
        </p>
      </div>
    );
  }

  // DOWNLOAD VIDEO
  async function downloadProcessedVideo() {
    if (!processedVideoUrl || isDownloading) return;

    setIsDownloading(true);
    setError("");

    try {
      const response = await fetch(processedVideoUrl, {
        headers: authHeaders(),
      });

      if (!response.ok) {
        throw new Error("Could not download the processed video.");
      }

      const videoBlob = await response.blob();

      if (
        !videoBlob.size ||
        videoBlob.type.includes("text/html") ||
        videoBlob.type.includes("application/json")
      ) {
        throw new Error(
          "The server did not return a valid processed video file."
        );
      }

      const blobUrl = URL.createObjectURL(videoBlob);
      const link = document.createElement("a");

      const baseName =
        selectedFile?.name?.replace(/\.[^.]+$/, "") ||
        "traffic_video";

      link.href = blobUrl;
      link.download = `${baseName}_processed.mp4`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    } catch (downloadError) {
      setError(
        downloadError.message || "Processed video download failed."
      );
    } finally {
      setIsDownloading(false);
    }
  }

  // VIDEO COMPARISON
  function renderProcessedVideo() {
    if (!previewUrl && !processedVideoUrl) return null;

    return (
      <section className="panel processed-video-panel">
        <div className="panel-heading">
          <div>
            <h3>Live Video Preview</h3>
            <p>
              Compare your uploaded footage with the processed result.
            </p>
          </div>

          <span className="step-number">
            {isProcessing
              ? "PROCESSING"
              : processedVideoUrl
                ? "RESULT READY"
                : "SOURCE READY"}
          </span>
        </div>

        <div className="video-comparison-grid">
          <div className="video-preview-card">
            <h4>Original Video</h4>

            <video
              key={originalPreviewUrl || previewUrl}
              className="processed-video"
              src={originalPreviewUrl || previewUrl}
              controls
              playsInline
              preload="metadata"
            />

            <p>{selectedFile?.name || "Uploaded source footage"}</p>
          </div>

          <div className="video-preview-card">
            <h4>Processed Video</h4>

            {processedPreviewUrl ? (
              processedPreviewFailed ? (
                <div className="video-preview-placeholder">
                  {previewError ||
                    "The processed file could not be played."}
                </div>
              ) : (
                <video
                  key={processedPreviewUrl}
                  className="processed-video"
                  src={processedPreviewUrl}
                  controls
                  playsInline
                  preload="metadata"
                  onError={() => {
                    setProcessedPreviewFailed(true);

                    setPreviewError(
                      "The result file was returned by the backend, but its video stream could not be decoded."
                    );
                  }}
                  onLoadedMetadata={(event) => {
                    if (
                      !Number.isFinite(event.currentTarget.duration) ||
                      event.currentTarget.duration <= 0
                    ) {
                      setProcessedPreviewFailed(true);

                      setPreviewError(
                        "The result file has no playable video stream."
                      );
                    }
                  }}
                />
              )
            ) : (
              <div className="video-preview-placeholder">
                {previewError ||
                  (isProcessing
                    ? "Processing video… the result preview will appear when ready."
                    : "The processed preview will appear after analysis completes.")}
              </div>
            )}

            <p>
              {processedVideoUrl
                ? "Detection output"
                : "Waiting for a completed analysis"}
            </p>
          </div>
        </div>

        {previewError && (
          <p className="notice preview-fallback-notice">
            Processed preview issue: {previewError}
          </p>
        )}

        {processedVideoUrl && (
          <div className="processed-video-actions">
            <span>
              {selectedFile?.name
                ? `${selectedFile.name} · processed`
                : "Processed traffic footage"}
            </span>

            <button
              className="primary-button download-button"
              onClick={downloadProcessedVideo}
              disabled={isDownloading}
            >
              {isDownloading
                ? "Preparing download…"
                : "Download Processed Video"}
            </button>
          </div>
        )}
      </section>
    );
  }

  // DASHBOARD
  function renderDashboard() {
    return (
      <>
        <div className="welcome-panel">
          <div>
            <p className="eyebrow">TRAFFIC DENSITY</p>

            <h2>Traffic Analysis Dashboard</h2>

            <p>
              AI-powered vehicle detection, vehicle counting and
              traffic density estimation.
            </p>
          </div>
        </div>

        <div className="stats">
          <div className="stat-card">
            <span>Total Vehicles Detected</span>

            <h2>{totalVehicles.toLocaleString()}</h2>

            <p>From the latest completed analysis</p>
          </div>

          <div className="stat-card">
            <span>Processing Progress</span>

            <h2>{progress.toFixed(1)}%</h2>

            <p>Current video processing progress</p>
          </div>

          <div className="stat-card">
            <span>Analysis Status</span>

            <h2 className="small-stat">
              {vehicleCounts
                ? "Completed"
                : isProcessing
                  ? "Processing"
                  : "Ready"}
            </h2>

            <p>{status}</p>
          </div>
        </div>

        <div className="workspace">
          {renderUploadPanel()}

          <div className="panel">
            <div className="panel-heading">
              <div>
                <h3>Analysis Configuration</h3>
                <p>Choose the analysis preferences</p>
              </div>
            </div>

            <h4>Analysis Options</h4>

            <label className="check-option">
              <input
                type="checkbox"
                checked={countingEnabled}
                onChange={(e) =>
                  setCountingEnabled(e.target.checked)
                }
              />

              Vehicle Counting
            </label>

            <label className="check-option">
              <input
                type="checkbox"
                checked={densityEnabled}
                onChange={(e) =>
                  setDensityEnabled(e.target.checked)
                }
              />

              Traffic Density Estimation
            </label>

            <div className="section-divider" />

            <h4>Vehicle Categories</h4>

            {VEHICLE_CLASSES.map((category) => (
              <label className="check-option" key={category}>
                <input
                  type="checkbox"
                  checked={selectedCategories.includes(category)}
                  onChange={() => toggleCategory(category)}
                />

                {category}
              </label>
            ))}

            <div className="section-divider" />

            <h4>Time Interval</h4>

            <select
              value={timeInterval}
              onChange={(e) => setTimeInterval(e.target.value)}
            >
              <option>30 seconds</option>
              <option>1 minute</option>
              <option>5 minutes</option>
              <option>10 minutes</option>
            </select>

            <p className="notice">
              These preferences currently update the interface only.
              Backend processing still uses its configured classes,
              zones and density settings.
            </p>
          </div>
        </div>

        {renderProcessingPanel()}
      </>
    );
  }

  // VIDEO PROCESSING PAGE
  function renderVideoProcessing() {
    if (!previewUrl && !processedVideoUrl) {
      return (
        <div className="panel">
          <div className="panel-heading">
            <div>
              <h3>Live Video Preview</h3>
              <p>Compare your uploaded footage with the processed result.</p>
            </div>
          </div>

          <div className="empty-state">
            No video uploaded yet. Upload a video in the Dashboard section to
            preview the original and processed footage here.
          </div>
        </div>
      );
    }

    return renderProcessedVideo();
  }

  // VEHICLE ANALYSIS PAGE
  function renderVehicleAnalysis() {
    return (
      <div className="panel">
        <div className="panel-heading">
          <div>
            <h3>Vehicle Analysis</h3>
            <p>Vehicle classification and counting results</p>
          </div>
        </div>

        {!vehicleCounts ? (
          <div className="empty-state">
            No vehicle analysis results available yet.
            Upload and process a video to view the counts.
          </div>
        ) : (
          <>
            {/* Interactive Vehicle Cards Grid */}
            <div className="vehicle-cards-grid">
              {VEHICLE_CLASSES.map((category) => {
                const cfg = VEHICLE_CONFIGS[category] || {
                  label: category,
                  icon: Car,
                  color: "#38bdf8",
                  glow: "rgba(56, 189, 248, 0.25)",
                  iconBg: "rgba(56, 189, 248, 0.12)",
                  iconBorder: "rgba(56, 189, 248, 0.28)",
                };
                const IconComponent = cfg.icon;
                const count = Number(vehicleCounts[category] || 0);
                const percentage =
                  totalVehicles > 0
                    ? ((count / totalVehicles) * 100).toFixed(1)
                    : "0.0";

                return (
                  <div
                    className="vehicle-card"
                    key={category}
                    style={{
                      "--card-accent": "#38bdf8",
                      "--card-glow": "rgba(56, 189, 248, 0.25)",
                      "--card-icon-bg": "rgba(56, 189, 248, 0.12)",
                      "--card-icon-border": "rgba(56, 189, 248, 0.28)",
                    }}
                  >
                    <div className="vehicle-card-header">
                      <div className="vehicle-card-icon-wrap">
                        <IconComponent size={22} />
                      </div>
                      <span className="vehicle-card-share">{percentage}%</span>
                    </div>

                    <div className="vehicle-card-body">
                      <span className="vehicle-card-label">{cfg.label}</span>
                      <strong className="vehicle-card-count">
                        {count.toLocaleString()}
                      </strong>
                    </div>

                    <div className="vehicle-card-progress">
                      <div
                        className="vehicle-card-progress-bar"
                        style={{ width: `${Math.min(100, Math.max(0, Number(percentage)))}%` }}
                      />
                    </div>
                  </div>
                );
              })}

              <div className="vehicle-card vehicle-card-total">
                <div className="vehicle-card-header">
                  <div className="result-total-icon">
                    <Activity size={24} />
                  </div>
                  <span className="vehicle-card-share">100%</span>
                </div>

                <div className="vehicle-card-body">
                  <span className="vehicle-card-label">Total Vehicles Detected</span>
                  <strong className="vehicle-card-count">
                    {totalVehicles.toLocaleString()}
                  </strong>
                </div>

                <div className="vehicle-card-progress">
                  <div
                    className="vehicle-card-progress-bar"
                    style={{ width: totalVehicles > 0 ? "100%" : "0%" }}
                  />
                </div>
              </div>
            </div>

            {/* Category Breakdown & Distribution */}
            <div className="vehicle-breakdown-section">
              <h4>
                <BarChart3 size={18} color="#38bdf8" />
                Category Breakdown & Distribution
              </h4>

              {VEHICLE_CLASSES.map((category) => {
                const cfg = VEHICLE_CONFIGS[category] || {
                  label: category,
                  color: "#38bdf8",
                };
                const count = Number(vehicleCounts[category] || 0);
                const maxCount = Math.max(
                  1,
                  ...VEHICLE_CLASSES.map((name) =>
                    Number(vehicleCounts[name] || 0)
                  )
                );

                return (
                  <div
                    className="breakdown-row"
                    key={category}
                    style={{ "--dot-color": cfg.color }}
                  >
                    <div className="breakdown-category-info">
                      <span className="breakdown-label">{cfg.label}</span>
                    </div>

                    <div className="breakdown-bar-track">
                      <div
                        className="breakdown-bar-fill"
                        style={{ width: `${(count / maxCount) * 100}%` }}
                      />
                    </div>

                    <strong className="breakdown-count">
                      {count.toLocaleString()}
                    </strong>
                  </div>
                );
              })}
            </div>

            <p className="notice">
              Counts are taken from the completed backend processing result.
            </p>
          </>
        )}
      </div>
    );
  }

  // TRAFFIC DENSITY PAGE + GRAPH
  function renderTrafficDensity() {
    return (
      <div className="panel">
        <div className="panel-heading">
          <div>
            <h3>Traffic Density Analysis</h3>

            <p>
              Overall density and zone occupancy throughout the video
            </p>
          </div>
        </div>

        {/* LIVE OR COMPLETED DENSITY */}
        {isProcessing ? (
          <div
            className={`density-result density-${(
              currentDensity || "moderate"
            ).toLowerCase()}`}
          >
            <span>
              Live traffic density · {progress.toFixed(0)}% processed
            </span>

            <strong>{currentDensity || "Calculating…"}</strong>

            <p>
              {processedFrames.toLocaleString()} of{" "}
              {totalFrames.toLocaleString()} frames analyzed
              {currentVehicleCount !== null
                ? ` · ${currentVehicleCount} vehicles in the current frame`
                : ""}
            </p>

            {currentOccupancy !== null && (
              <div className="density-meter">
                <div
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(100, currentOccupancy)
                    )}%`,
                  }}
                />

                <span>Live occupancy: {currentOccupancy}%</span>
              </div>
            )}
          </div>
        ) : footageDensity ? (
          <div
            className={`density-result density-${footageDensity.toLowerCase()}`}
          >
            <span>Overall footage density · Analysis complete</span>

            <strong>{footageDensity}</strong>

            <p>
              {totalVehicles.toLocaleString()} vehicles detected
              in the footage
            </p>

            {densityOccupancy !== null && (
              <div className="density-meter">
                <div
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(100, densityOccupancy)
                    )}%`,
                  }}
                />

                <span>
                  Measured occupancy: {densityOccupancy}%
                </span>
              </div>
            )}
          </div>
        ) : (
          <div className="empty-state">
            Upload a video and start processing to see live traffic
            density.
          </div>
        )}

        {/* ZONE OCCUPANCY GRAPH */}
        <div
          className="traffic-graph"
          style={{
            marginTop: 28,
            padding: 20,
            background: "rgba(255,255,255,0.025)",
            border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: 14,
          }}
        >
          <div className="panel-heading">
            <div>
              <h3>Zone Occupancy Over Time</h3>

              <p>
                Number of vehicles present in each monitoring zone
              </p>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "#AAB7C8" }}>
                Footage Start:
                <input
                  type="time"
                  value={footageStartTime}
                  onChange={(e) => setFootageStartTime(e.target.value)}
                  style={{
                    background: "#101827",
                    border: "1px solid #334155",
                    color: "#F1F5F9",
                    padding: "5px 8px",
                    borderRadius: 6,
                    fontSize: 12,
                  }}
                />
              </label>
              <span className="step-number">
                {isProcessing
                  ? "LIVE GRAPH"
                  : graphData.length
                    ? "ANALYSIS"
                    : "WAITING"}
              </span>
            </div>
          </div>

          {graphData.length > 0 ? (
            <div className="zone-graphs-grid">
              {[
                { title: "Zone 1 Vehicle Count", dataKey: "zone1_count", color: "#38bdf8" },
                { title: "Zone 2 Vehicle Count", dataKey: "zone2_count", color: "#f59e0b" },
              ].map((zone) => (
                <section className="zone-graph-card" key={zone.dataKey}>
                  <h4>{zone.title}</h4>
                  <div className="zone-graph-chart">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={graphData}
                        margin={{ top: 12, right: 18, left: 8, bottom: 18 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.12)" />
                        <XAxis
                          dataKey="time"
                          type="number"
                          domain={["dataMin", "dataMax"]}
                          allowDecimals={false}
                          stroke="#b7c2d0"
                          tick={{ fill: "#b7c2d0", fontSize: 11 }}
                          tickFormatter={(value) => formatFootageClockTime(value, footageStartTime)}
                          label={{ value: "Clock Time", position: "insideBottom", offset: -10, fill: "#b7c2d0" }}
                        />
                        <YAxis
                          dataKey={zone.dataKey}
                          allowDecimals={false}
                          domain={[0, "auto"]}
                          stroke="#b7c2d0"
                          tick={{ fill: "#b7c2d0", fontSize: 11 }}
                          label={{ value: "Vehicle count", angle: -90, position: "insideLeft", fill: "#b7c2d0" }}
                        />
                        <Tooltip
                          contentStyle={{ background: "#101c2d", border: "1px solid #34445a", borderRadius: 10, color: "#fff" }}
                          labelFormatter={(value) => `Time: ${formatFootageClockTime(value, footageStartTime)}`}
                          formatter={(value) => [value, "Vehicles"]}
                        />
                        <Line
                          type="monotone"
                          dataKey={zone.dataKey}
                          name="Vehicles"
                          stroke={zone.color}
                          strokeWidth={3}
                          dot={{ r: 2, fill: zone.color }}
                          activeDot={{ r: 5 }}
                          isAnimationActive={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              {isProcessing
                ? "Waiting for zone occupancy data from the backend..."
                : "Process a video to generate the Zone 1 and Zone 2 occupancy graph."}
            </div>
          )}

          {graphData.length > 0 && (
            <p className="notice">
              {graphData.length} data points received from the
              backend. Each point represents the recorded occupancy
              of the monitoring zones.
            </p>
          )}
        </div>

        {/* DENSITY SCALE */}
        <div className="density-scale">
          {[
            ["Low", "0–8 vehicles"],
            ["Moderate", "9–20 vehicles"],
            ["High", "More than 20 vehicles"],
          ].map(([level, range]) => (
            <div
              className={`density-scale-item density-${level.toLowerCase()} ${
                (isProcessing ? currentDensity : footageDensity) ===
                level
                  ? "density-active"
                  : ""
              }`}
              key={level}
            >
              <strong>{level}</strong>

              <span>{range}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // SETTINGS
  function renderSettings() {
    return (
      <div className="panel">
        <div className="panel-heading">
          <div>
            <h3>Analysis Settings</h3>
            <p>Configure dashboard preferences</p>
          </div>
        </div>

        <h4>Vehicle Counting</h4>

        <label className="check-option">
          <input
            type="checkbox"
            checked={countingEnabled}
            onChange={(e) =>
              setCountingEnabled(e.target.checked)
            }
          />

          Enable Vehicle Counting
        </label>

        <div className="section-divider" />

        <h4>Traffic Density</h4>

        <label className="check-option">
          <input
            type="checkbox"
            checked={densityEnabled}
            onChange={(e) =>
              setDensityEnabled(e.target.checked)
            }
          />

          Enable Density Estimation
        </label>

        <div className="section-divider" />

        <h4>Vehicle Categories</h4>

        {VEHICLE_CLASSES.map((category) => (
          <label className="check-option" key={category}>
            <input
              type="checkbox"
              checked={selectedCategories.includes(category)}
              onChange={() => toggleCategory(category)}
            />

            {category}
          </label>
        ))}

        <div className="section-divider" />

        <h4>Time Interval</h4>

        <select
          value={timeInterval}
          onChange={(e) => setTimeInterval(e.target.value)}
        >
          <option>30 seconds</option>
          <option>1 minute</option>
          <option>5 minutes</option>
          <option>10 minutes</option>
        </select>

        <div className="settings-summary">
          <span>Selected categories</span>

          <strong>{selectedCategories.length}</strong>
        </div>

        <div className="settings-summary">
          <span>Selected interval</span>

          <strong>{timeInterval}</strong>
        </div>

        <p className="notice">
          Settings currently update the frontend only. Backend
          configuration support will be added separately.
        </p>
      </div>
    );
  }

  // ADMIN DASHBOARD
  function renderAdminDashboard() {
    const summary = adminReport?.summary || {
      total_users: 0,
      total_videos: 0,
      completed_videos: 0,
      failed_videos: 0,
    };
    const users = adminReport?.users || [];

    return (
      <div className="admin-dashboard">
        <div className="stats admin-stats">
          <div className="stat-card">
            <span>Total Users</span>
            <h2>{summary.total_users}</h2>
            <p>Registered accounts</p>
          </div>
          <div className="stat-card">
            <span>Total Videos</span>
            <h2>{summary.total_videos}</h2>
            <p>Uploaded footage</p>
          </div>
          <div className="stat-card">
            <span>Completed Videos</span>
            <h2>{summary.completed_videos}</h2>
            <p>Processed successfully</p>
          </div>
          <div className="stat-card">
            <span>Failed Videos</span>
            <h2>{summary.failed_videos}</h2>
            <p>Processing errors</p>
          </div>
        </div>

        <div className="panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow" style={{ marginBottom: 6 }}>ADMINISTRATION</p>
              <h3>Users &amp; Uploaded Videos</h3>
              <p>View user details, uploaded videos, timestamps, and export to Excel</p>
            </div>
            <div className="admin-actions">
              <button
                className="secondary-button"
                onClick={fetchAdminReport}
                disabled={isLoadingAdminReport}
              >
                {isLoadingAdminReport ? "Refreshing…" : "Refresh"}
              </button>
              <button
                className="browse-button"
                onClick={downloadUsersExcel}
                disabled={isExportingUsers}
              >
                {isExportingUsers ? "Preparing Excel…" : "Download Excel Report"}
              </button>
            </div>
          </div>

          {(adminReportError || adminExportError) && (
            <p className="error-text" style={{ marginBottom: 14 }}>
              {adminReportError || adminExportError}
            </p>
          )}

          {isLoadingAdminReport && !adminReport ? (
            <div className="empty-state">Loading user and video records…</div>
          ) : users.length === 0 ? (
            <div className="empty-state">No users found in the database.</div>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>User ID</th>
                    <th>Username</th>
                    <th>Email</th>
                    <th>Video Uploaded</th>
                    <th>Video Link</th>
                    <th>Date</th>
                    <th>Time</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {users.flatMap((u) => {
                    if (!u.videos || u.videos.length === 0) {
                      return (
                        <tr key={`user-${u.id}`}>
                          <td>{u.id}</td>
                          <td>{u.username}</td>
                          <td>{u.email}</td>
                          <td className="admin-muted">No videos uploaded</td>
                          <td className="admin-muted">—</td>
                          <td className="admin-muted">—</td>
                          <td className="admin-muted">—</td>
                          <td className="admin-muted">—</td>
                        </tr>
                      );
                    }
                    return u.videos.map((v) => {
                      const dt = v.upload_date ? new Date(v.upload_date) : null;
                      const dateStr = dt ? dt.toLocaleDateString() : "—";
                      const timeStr = dt ? dt.toLocaleTimeString() : "—";
                      const statusClass =
                        v.status === "completed"
                          ? "status-completed"
                          : v.status === "failed"
                            ? "status-failed"
                            : "status-processing";
                      return (
                        <tr key={`video-${v.video_id}`}>
                          <td>{u.id}</td>
                          <td>{u.username}</td>
                          <td>{u.email}</td>
                          <td>{v.filename || "—"}</td>
                          <td>
                            {v.video_url ? (
                              <a
                                className="admin-video-link"
                                href={`${API_URL}${v.video_url}`}
                                target="_blank"
                                rel="noreferrer"
                              >
                                View Video
                              </a>
                            ) : (
                              <span className="admin-muted">—</span>
                            )}
                          </td>
                          <td>{dateStr}</td>
                          <td>{timeStr}</td>
                          <td>
                            <span className={`admin-status-badge ${statusClass}`}>
                              {v.status}
                            </span>
                          </td>
                        </tr>
                      );
                    });
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  // PAGE NAVIGATION
  function renderPage() {
    switch (activePage) {
      case "Dashboard":
        return renderDashboard();

      case "Video Processing":
        return renderVideoProcessing();

      case "Vehicle Analysis":
        return renderVehicleAnalysis();

      case "Traffic Density":
        return renderTrafficDensity();

      case "Settings":
        return renderSettings();

      case "Admin":
        return currentUser?.is_admin ? renderAdminDashboard() : renderDashboard();

      default:
        return renderDashboard();
    }
  }

  if (isCheckingSession) {
    return (
      <main className="auth-page">
        <section className="auth-card auth-loading">Checking your session…</section>
      </main>
    );
  }

  if (!currentUser) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <div className="auth-brand">TRAFFIC <span>DENSITY</span></div>
          <p className="auth-eyebrow">AI TRAFFIC ANALYSIS</p>
          <h1>
            {authMode === "login"
              ? "Welcome back"
              : authMode === "admin"
                ? "Admin Sign In"
                : "Create your account"}
          </h1>
          <p className="auth-subtitle">
            {authMode === "login"
              ? "Sign in to access your traffic analysis dashboard."
              : authMode === "admin"
                ? "Sign in with an admin account to view user statistics and reports."
                : "Register to start analyzing traffic footage."}
          </p>

          <div className="auth-tabs" role="tablist" aria-label="Authentication">
            <button
              type="button"
              className={authMode === "login" ? "auth-tab active" : "auth-tab"}
              onClick={() => { setAuthMode("login"); setAuthError(""); }}
            >
              Login
            </button>
            <button
              type="button"
              className={authMode === "register" ? "auth-tab active" : "auth-tab"}
              onClick={() => { setAuthMode("register"); setAuthError(""); }}
            >
              Register
            </button>
            <button
              type="button"
              className={authMode === "admin" ? "auth-tab active" : "auth-tab"}
              onClick={() => { setAuthMode("admin"); setAuthError(""); }}
            >
              Admin
            </button>
          </div>

          <form className="auth-form" onSubmit={handleAuthSubmit}>
            {authMode === "register" && (
              <label>
                Full name
                <input
                  type="text"
                  value={authName}
                  onChange={(event) => setAuthName(event.target.value)}
                  autoComplete="name"
                  required
                  maxLength={100}
                />
              </label>
            )}
            <label>
              Email address
              <input
                type="email"
                value={authEmail}
                onChange={(event) => setAuthEmail(event.target.value)}
                autoComplete="email"
                required
                maxLength={254}
              />
            </label>
            <label>
              Password
              <input
                type="password"
                value={authPassword}
                onChange={(event) => setAuthPassword(event.target.value)}
                autoComplete={authMode === "login" ? "current-password" : "new-password"}
                required
                minLength={authMode === "register" ? 8 : undefined}
              />
            </label>
            {authMode === "register" && (
              <label>
                Confirm password
                <input
                  type="password"
                  value={authConfirmPassword}
                  onChange={(event) => setAuthConfirmPassword(event.target.value)}
                  autoComplete="new-password"
                  required
                  minLength={8}
                />
              </label>
            )}

            {authError && <p className="auth-error" role="alert">{authError}</p>}

            <button className="primary-button auth-submit" type="submit" disabled={isAuthenticating}>
              {isAuthenticating
                ? "Please wait…"
                : authMode === "admin"
                  ? "Sign in as Admin"
                  : authMode === "login"
                    ? "Sign in"
                    : "Create account"}
            </button>
          </form>
          <p className="auth-security-note">Your account is stored securely in the traffic analysis database.</p>
        </section>
      </main>
    );
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <h2>
          TRAFFIC<span> DENSITY</span>
        </h2>

        <nav className="nav-menu">
          {(isAdminSession ? ["Admin"] : NAV_ITEMS).map((item) => (
            <button
              key={item}
              className={
                activePage === item
                  ? "nav-item active"
                  : "nav-item"
              }
              onClick={() => setActivePage(item)}
            >
              {item}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          {isAdminSession && (
            <>
              <button className="logout-button" onClick={downloadUsersExcel} disabled={isExportingUsers}>
                {isExportingUsers ? "Preparing Excel…" : "Download users Excel"}
              </button>
              {adminExportError && <p className="admin-export-error" role="alert">{adminExportError}</p>}
            </>
          )}

          <p>AI Traffic Analysis System</p>

          <button className="logout-button" onClick={handleLogout}>
            Sign out · {currentUser.name || currentUser.email}
          </button>
        </div>
      </aside>

      <main className="main">
        <div className="topbar">
          <div>
            <h1>{activePage}</h1>

            <p>AI-powered traffic monitoring and analysis</p>
          </div>
        </div>

        {renderPage()}

        <footer>
          Traffic Density | AI-Based Traffic Analysis
        </footer>
      </main>
    </div>
  );
}

export default App;
