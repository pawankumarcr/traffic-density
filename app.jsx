
import { useState, useEffect } from "react";

function App() {
  const [video, setVideo] = useState(null);
  const [preview, setPreview] = useState("");
  const [counting, setCounting] = useState(true);
  const [density, setDensity] = useState(true);
  const [interval, setDensityInterval] = useState("1 minute");
  const [status, setStatus] = useState("Waiting for video");

  const [vehicles, setVehicles] = useState([
    "2-Wheeler",
    "3-Wheeler (Auto)",
    "Car/Van/Jeep",
    "Buses 2-Axle",
    "Other vehicles"
  ]);

  useEffect(() => {
    return () => {
      if (preview) {
        URL.revokeObjectURL(preview);
      }
    };
  }, [preview]);

  const uploadVideo = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const allowed = /\.(mp4|avi|mov|mkv|webm)$/i;

    if (!allowed.test(file.name)) {
      alert("Please select a supported video file.");
      return;
    }

    setVideo(file);
    setPreview(URL.createObjectURL(file));
    setStatus("Video uploaded successfully");
  };

  const toggleVehicle = (name) => {
    setVehicles((previous) =>
      previous.includes(name)
        ? previous.filter((item) => item !== name)
        : [...previous, name]
    );
  };

  const runAnalysis = () => {
    if (!video) {
      alert("Upload a video first.");
      return;
    }

    if (!counting && !density) {
      alert("Select at least one analysis option.");
      return;
    }

    if (vehicles.length === 0) {
      alert("Select at least one vehicle category.");
      return;
    }

    setStatus("Configuration ready. Backend connection pending.");
  };

  return (
    <div className="app">
      <aside className="sidebar">
        <h2>
          Vandalur<span>Vision</span>
        </h2>

        <div className="nav-menu">
          <div className="nav-item active">▦ Dashboard</div>
          <div className="nav-item">▣ Video Processing</div>
          <div className="nav-item">▤ Vehicle Analysis</div>
          <div className="nav-item">◉ Traffic Density</div>
          <div className="nav-item">⚙ Settings</div>
        </div>

        <div className="sidebar-footer">
          <span className="online-dot"></span>
          YOLO11 System
          <p>Version 1.0</p>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <h1>Traffic Analysis</h1>
            <p>AI-powered vehicle detection and traffic monitoring</p>
          </div>

          <div className="system-status">
            <span className="online-dot"></span>
            System Ready
          </div>
        </header>

        <section className="welcome-panel">
          <div>
            <p className="eyebrow">VANDALUR TRAFFIC INTELLIGENCE</p>
            <h2>Traffic Density Estimation</h2>
            <p>
              Upload traffic footage, configure vehicle detection
              and analyse road occupancy.
            </p>
          </div>

          <div className="welcome-icon">◉</div>
        </section>

        <section className="stats">
          <div className="stat-card">
            <span>Total Vehicles</span>
            <h2>--</h2>
            <p>Awaiting analysis</p>
          </div>

          <div className="stat-card">
            <span>Traffic Density</span>
            <h2>--</h2>
            <p>Awaiting analysis</p>
          </div>

          <div className="stat-card">
            <span>Video Status</span>
            <h2 className="small-stat">
              {video ? "Uploaded" : "Not uploaded"}
            </h2>
            <p>Current session</p>
          </div>
        </section>

        <section className="workspace">
          <div className="panel">
            <div className="panel-heading">
              <div>
                <h3>Video Upload</h3>
                <p>Upload your traffic recording</p>
              </div>
              <span className="step-number">01</span>
            </div>

            <label className="upload-area">
              <div className="upload-symbol">↑</div>
              <h3>Choose a video file</h3>
              <p>MP4, AVI, MOV, MKV or WEBM</p>
              <span className="browse-button">Browse Files</span>

              <input
                type="file"
                accept="video/*,.avi,.mkv"
                onChange={uploadVideo}
              />
            </label>

            {video && (
              <div className="file-details">
                <div>
                  <strong>{video.name}</strong>
                  <p>{(video.size / 1048576).toFixed(2)} MB</p>
                </div>
                <span className="success-text">Uploaded</span>
              </div>
            )}

            {preview && (
              <div className="video-preview">
                <video
                  key={preview}
                  src={preview}
                  controls
                  preload="metadata"
                  playsInline
                  onLoadedMetadata={(event) => {
                    console.log(
                      "Video loaded:",
                      event.currentTarget.videoWidth,
                      event.currentTarget.videoHeight
                    );
                  }}
                  onError={(event) => {
                    const errorCode = event.currentTarget.error?.code;
                    setStatus(
                      `Video preview failed. Media error code: ${errorCode}`
                    );
                  }}
                />
              </div>
            )}
          </div>

          <div className="panel">
            <div className="panel-heading">
              <div>
                <h3>Analysis Settings</h3>
                <p>Configure detection options</p>
              </div>
              <span className="step-number">02</span>
            </div>

            <h4>Analysis Type</h4>

            <label className="check-option">
              <input
                type="checkbox"
                checked={counting}
                onChange={(e) => setCounting(e.target.checked)}
              />
              Vehicle Counting
            </label>

            <label className="check-option">
              <input
                type="checkbox"
                checked={density}
                onChange={(e) => setDensity(e.target.checked)}
              />
              Traffic Density Estimation
            </label>

            <div className="section-divider"></div>

            <h4>Vehicle Categories</h4>

            {[
              "2-Wheeler",
              "3-Wheeler (Auto)",
              "Car/Van/Jeep",
              "Buses 2-Axle",
              "Other vehicles"
            ].map((name) => (
              <label className="check-option" key={name}>
                <input
                  type="checkbox"
                  checked={vehicles.includes(name)}
                  onChange={() => toggleVehicle(name)}
                />
                {name}
              </label>
            ))}

            <div className="section-divider"></div>

            <h4>Density Time Interval</h4>

            <select
              value={interval}
              onChange={(e) => setDensityInterval(e.target.value)}
            >
              <option>30 seconds</option>
              <option>1 minute</option>
              <option>2 minutes</option>
              <option>5 minutes</option>
            </select>

            <button className="primary-button" onClick={runAnalysis}>
              Start Analysis →
            </button>
          </div>
        </section>

        <section className="panel processing-panel">
          <div className="panel-heading">
            <div>
              <h3>Processing Monitor</h3>
              <p>Video processing status and results</p>
            </div>
            <span className="step-number">03</span>
          </div>

          <div className="processing-status">
            <span className="online-dot"></span>
            {status}
          </div>

          <div className="progress-track">
            <div className="progress-fill"></div>
          </div>

          <div className="progress-label">
            <span>Processing progress</span>
            <span>--</span>
          </div>

          <p className="notice">
            Actual detection, progress updates and traffic results
            will be available after backend integration.
          </p>
        </section>

        <footer>
          VandalurVision | YOLO11 Traffic Analysis System
        </footer>
      </main>
    </div>
  );
}

export default App;
