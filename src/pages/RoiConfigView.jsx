import React from 'react';
import { RoiCanvas } from '../components/RoiCanvas';
import { useTraffic } from '../context/TrafficContext';
import { Layers, Info, ShieldCheck, MapPin } from 'lucide-react';

export const RoiConfigView = () => {
  const { roiRegions, frameCaptureUrl, videoMetadata } = useTraffic();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-white tracking-tight">ROI Configuration</h2>
        <p className="text-sm text-slate-400 mt-1">
          Draw and fine-tune Region of Interest (ROI) polygons directly over the video frame.
          Coordinates are calculated relative to video dimensions (0.0 to 1.0) for resolution-independent backend inference.
        </p>
      </div>

      {/* Main Canvas Component */}
      <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
        <RoiCanvas customImageUrl={frameCaptureUrl} />
      </div>

      {/* ROI Coordinate Specifications & Details */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Instructions */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3">
          <div className="flex items-center gap-2 text-blue-400">
            <Info className="w-5 h-5" />
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
              ROI Drawing Instructions
            </h3>
          </div>
          <ul className="space-y-2 text-xs text-slate-300 list-disc list-inside">
            <li>Click and drag the circular white handles to alter the vertices of the active polygon.</li>
            <li>Click <strong>Add Vertex Point</strong> to create complex concave or convex lane boundaries.</li>
            <li>Click <strong>Add Region</strong> to define multiple distinct traffic lanes or intersection paths.</li>
            <li>All polygon coordinate pairs (X, Y) are stored as normalized percentages [0.0 - 1.0] relative to original video resolution.</li>
            <li>Click <strong>Save ROI</strong> to push current configuration directly to Python FastAPI backend.</li>
          </ul>
        </div>

        {/* Region JSON Matrix Coordinates */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-emerald-400">
              <MapPin className="w-5 h-5" />
              <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
                Stored Polygon Coordinates
              </h3>
            </div>
            <span className="text-xs text-slate-400 font-mono">
              {videoMetadata?.resolution || '1920x1080 (Normalized)'}
            </span>
          </div>

          <div className="max-h-48 overflow-y-auto rounded-xl bg-slate-950 p-3 font-mono text-[11px] text-slate-300 border border-slate-800">
            <pre className="whitespace-pre-wrap">
              {JSON.stringify(
                roiRegions.map((r) => ({
                  id: r.id,
                  name: r.name,
                  verticesCount: r.polygon.length,
                  polygonPoints: r.polygon,
                })),
                null,
                2
              )}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
