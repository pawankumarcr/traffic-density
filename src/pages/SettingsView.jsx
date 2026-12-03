import React, { useState } from 'react';
import {
  Settings,
  Cpu,
  Layers,
  Sliders,
  Server,
  Save,
  Check,
  RefreshCw,
} from 'lucide-react';
import { useTraffic } from '../context/TrafficContext';

export const SettingsView = () => {
  const { densityConfig, setDensityConfig } = useTraffic();

  const [backendConfig, setBackendConfig] = useState({
    apiUrl: 'http://localhost:8000',
    wsUrl: 'ws://localhost:8000',
    yoloModel: 'yolo11x.pt',
    confidenceThreshold: 0.45,
    iouThreshold: 0.50,
    device: 'cuda:0', // 'cuda:0' | 'cpu'
  });

  const [saveStatus, setSaveStatus] = useState(false);

  const handleSave = (e) => {
    e.preventDefault();
    setSaveStatus(true);
    setTimeout(() => setSaveStatus(false), 2000);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-white tracking-tight">System & Model Settings</h2>
        <p className="text-sm text-slate-400 mt-1">
          Configure YOLO11 inference backend parameters, thresholds, and WebSocket network endpoints.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Backend Endpoint Settings */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
          <div className="flex items-center gap-2 text-blue-400">
            <Server className="w-5 h-5" />
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
              FastAPI Backend & WebSocket Connection
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="text-slate-400 block mb-1.5">REST API Base URL</label>
              <input
                type="text"
                value={backendConfig.apiUrl}
                onChange={(e) => setBackendConfig({ ...backendConfig, apiUrl: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-blue-500 font-mono"
              />
            </div>

            <div>
              <label className="text-slate-400 block mb-1.5">WebSocket Live Stream URL</label>
              <input
                type="text"
                value={backendConfig.wsUrl}
                onChange={(e) => setBackendConfig({ ...backendConfig, wsUrl: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-blue-500 font-mono"
              />
            </div>
          </div>
        </div>

        {/* Model Inference Parameters */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
          <div className="flex items-center gap-2 text-purple-400">
            <Cpu className="w-5 h-5" />
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
              YOLO11 Detection & Tracking Weights
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="text-slate-400 block mb-1.5">Trained YOLO Model Variant</label>
              <select
                value={backendConfig.yoloModel}
                onChange={(e) => setBackendConfig({ ...backendConfig, yoloModel: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-blue-500"
              >
                <option value="yolo11n.pt">YOLO11n (Nano - Ultra Fast)</option>
                <option value="yolo11s.pt">YOLO11s (Small)</option>
                <option value="yolo11m.pt">YOLO11m (Medium)</option>
                <option value="yolo11l.pt">YOLO11l (Large)</option>
                <option value="yolo11x.pt">YOLO11x (Extra Large - Maximum Accuracy)</option>
              </select>
            </div>

            <div>
              <label className="text-slate-400 block mb-1.5">Inference Device</label>
              <select
                value={backendConfig.device}
                onChange={(e) => setBackendConfig({ ...backendConfig, device: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-blue-500 font-mono"
              >
                <option value="cuda:0">NVIDIA CUDA GPU (cuda:0)</option>
                <option value="cpu">Host CPU</option>
              </select>
            </div>

            <div>
              <label className="text-slate-400 block mb-1.5">
                Confidence Threshold ({backendConfig.confidenceThreshold})
              </label>
              <input
                type="range"
                min="0.1"
                max="0.9"
                step="0.05"
                value={backendConfig.confidenceThreshold}
                onChange={(e) =>
                  setBackendConfig({ ...backendConfig, confidenceThreshold: Number(e.target.value) })
                }
                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500"
              />
            </div>

            <div>
              <label className="text-slate-400 block mb-1.5">
                IOU NMS Threshold ({backendConfig.iouThreshold})
              </label>
              <input
                type="range"
                min="0.2"
                max="0.8"
                step="0.05"
                value={backendConfig.iouThreshold}
                onChange={(e) =>
                  setBackendConfig({ ...backendConfig, iouThreshold: Number(e.target.value) })
                }
                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500"
              />
            </div>
          </div>
        </div>

        {/* Submit */}
        <div className="flex items-center justify-end gap-3">
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow-lg shadow-blue-500/20 flex items-center gap-2 transition-all"
          >
            {saveStatus ? (
              <>
                <Check className="w-4 h-4 text-emerald-300" />
                Settings Saved!
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                Save Settings
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
