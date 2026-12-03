/**
 * API and WebSocket Service Layer
 * Connects to Python FastAPI backend with YOLO11 and OpenCV processing pipeline.
 * Fully supports live WebSocket streaming, mock development fallback, and REST endpoints.
 */

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
const WS_BASE_URL = import.meta.env.VITE_WS_BASE_URL || 'ws://localhost:8000';

class TrafficApiService {
  constructor() {
    this.ws = null;
    this.wsListeners = new Set();
    this.isMockFallbackEnabled = true;
  }

  /**
   * Upload video file to backend
   * @param {File} file
   * @param {Function} onProgress
   */
  async uploadVideo(file, onProgress) {
    const formData = new FormData();
    formData.append('video', file);

    try {
      const response = await fetch(`${API_BASE_URL}/api/video/upload`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`Upload failed with status: ${response.status}`);
      }
      return await response.json();
    } catch (err) {
      console.warn('Backend unavailable or upload failed. Using local video object fallback.', err);
      // Return a simulated response for UI preview
      return {
        success: true,
        videoId: 'vid_' + Date.now(),
        filename: file.name,
        fileSize: file.size,
        videoUrl: URL.createObjectURL(file),
        isMock: true,
      };
    }
  }

  /**
   * Save ROI Polygons to Backend
   * @param {string} videoId
   * @param {Array} polygons
   */
  async saveRoiPolygons(videoId, polygons) {
    try {
      const response = await fetch(`${API_BASE_URL}/api/roi/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videoId, polygons }),
      });
      return await response.json();
    } catch (err) {
      console.info('Saving ROI locally (offline mode):', polygons);
      return { success: true, count: polygons.length, isMock: true };
    }
  }

  /**
   * Start Processing on Backend
   * @param {Object} config
   */
  async startProcessing(config) {
    try {
      const response = await fetch(`${API_BASE_URL}/api/processing/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      return await response.json();
    } catch (err) {
      console.info('Starting processing locally (offline mode fallback).');
      return { success: true, jobId: 'job_' + Date.now(), isMock: true };
    }
  }

  /**
   * Pause / Resume / Cancel Processing
   */
  async controlProcessing(jobId, action) {
    try {
      const response = await fetch(`${API_BASE_URL}/api/processing/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId }),
      });
      return await response.json();
    } catch (err) {
      return { success: true, action, isMock: true };
    }
  }

  /**
   * Fetch Analytics Results
   */
  async getResults(jobId) {
    try {
      const response = await fetch(`${API_BASE_URL}/api/results/${jobId}`);
      if (!response.ok) throw new Error('Failed to fetch results');
      return await response.json();
    } catch (err) {
      console.warn('Backend results fetch failed, using local result state.', err);
      return null;
    }
  }

  /**
   * Connect Live WebSocket for YOLO11 inference streaming
   * @param {string} jobId
   * @param {Function} onMessage Callback for updates
   * @param {Function} onError Callback for errors
   */
  connectWebSocket(jobId, onMessage, onError) {
    if (this.ws) {
      this.ws.close();
    }

    try {
      this.ws = new WebSocket(`${WS_BASE_URL}/ws/processing/${jobId}`);

      this.ws.onopen = () => {
        console.log('[WebSocket] Connected to YOLO11 inference stream.');
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          onMessage(data);
        } catch (e) {
          console.error('[WebSocket] Parse error:', e);
        }
      };

      this.ws.onerror = (err) => {
        console.warn('[WebSocket] Live stream connection failed or offline:', err);
        if (onError) onError(err);
      };

      this.ws.onclose = () => {
        console.log('[WebSocket] Live stream connection closed.');
      };
    } catch (err) {
      if (onError) onError(err);
    }
  }

  disconnectWebSocket() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}

export const apiService = new TrafficApiService();
export default apiService;
