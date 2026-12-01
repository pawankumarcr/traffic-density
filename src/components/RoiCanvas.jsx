import React, { useRef, useState, useEffect } from 'react';
import { Plus, Trash2, RotateCcw, Save, ShieldAlert, Check, Eye, EyeOff } from 'lucide-react';
import { useTraffic } from '../context/TrafficContext';
import { apiService } from '../services/api';

const PRESET_COLORS = [
  '#3b82f6', // Electric Blue
  '#10b981', // Emerald Green
  '#f59e0b', // Amber
  '#ec4899', // Pink
  '#8b5cf6', // Violet
  '#06b6d4', // Cyan
];

export const RoiCanvas = ({ videoRef, customImageUrl, readOnly = false }) => {
  const { roiRegions, setRoiRegions, videoMetadata } = useTraffic();
  const containerRef = useRef(null);
  const canvasRef = useRef(null);

  const [activePolygonIndex, setActivePolygonIndex] = useState(0);
  const [selectedVertexIndex, setSelectedVertexIndex] = useState(null);
  const [isDraggingVertex, setIsDraggingVertex] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null); // 'saving' | 'saved' | null
  const [showRegions, setShowRegions] = useState(true);

  // Render Loop on Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;

    ctx.clearRect(0, 0, width, height);

    if (!showRegions) return;

    // Draw all regions
    roiRegions.forEach((roi, rIdx) => {
      const isActive = rIdx === activePolygonIndex;
      const poly = roi.polygon || [];

      if (poly.length === 0) return;

      ctx.beginPath();
      const firstX = poly[0].x * width;
      const firstY = poly[0].y * height;
      ctx.moveTo(firstX, firstY);

      for (let i = 1; i < poly.length; i++) {
        ctx.lineTo(poly[i].x * width, poly[i].y * height);
      }
      ctx.closePath();

      // Fill polygon with translucent color
      ctx.fillStyle = roi.color + (isActive ? '35' : '15');
      ctx.fill();

      // Stroke polygon boundary
      ctx.strokeStyle = roi.color;
      ctx.lineWidth = isActive ? 3 : 2;
      ctx.setLineDash(isActive ? [] : [6, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw Region Label Tag inside/near centroid
      const centroidX = (poly.reduce((acc, p) => acc + p.x, 0) / poly.length) * width;
      const centroidY = (poly.reduce((acc, p) => acc + p.y, 0) / poly.length) * height;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.strokeStyle = roi.color;
      ctx.lineWidth = 1;
      const text = roi.name;
      ctx.font = '12px system-ui, sans-serif';
      const textWidth = ctx.measureText(text).width;
      ctx.fillRect(centroidX - textWidth / 2 - 8, centroidY - 12, textWidth + 16, 22);
      ctx.strokeRect(centroidX - textWidth / 2 - 8, centroidY - 12, textWidth + 16, 22);

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, centroidX, centroidY);

      // Draw draggable vertex control points
      if (!readOnly) {
        poly.forEach((pt, vIdx) => {
          const vx = pt.x * width;
          const vy = pt.y * height;
          const isSelected = isActive && selectedVertexIndex === vIdx;

          ctx.beginPath();
          ctx.arc(vx, vy, isSelected ? 8 : 6, 0, Math.PI * 2);
          ctx.fillStyle = isSelected ? '#ffffff' : roi.color;
          ctx.fill();
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 2;
          ctx.stroke();
        });
      }
    });
  }, [roiRegions, activePolygonIndex, selectedVertexIndex, showRegions, readOnly]);

  // Handle Resize of canvas to match visual container dimensions
  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current && canvasRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        canvasRef.current.width = rect.width;
        canvasRef.current.height = rect.height;
      }
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  // Mouse Interaction: Dragging vertex or adding point
  const getCanvasCoords = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const clientX = e.clientX ?? e.touches?.[0]?.clientX;
    const clientY = e.clientY ?? e.touches?.[0]?.clientY;
    const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    return { x, y, px: clientX - rect.left, py: clientY - rect.top };
  };

  const handleMouseDown = (e) => {
    if (readOnly || roiRegions.length === 0) return;
    const { px, py } = getCanvasCoords(e);
    const canvas = canvasRef.current;
    const width = canvas.width;
    const height = canvas.height;

    const currentRoi = roiRegions[activePolygonIndex];
    if (!currentRoi) return;

    // Check if clicked near an existing vertex (threshold: 12px)
    let foundVertex = null;
    currentRoi.polygon.forEach((pt, idx) => {
      const vx = pt.x * width;
      const vy = pt.y * height;
      const dist = Math.hypot(vx - px, vy - py);
      if (dist < 14) {
        foundVertex = idx;
      }
    });

    if (foundVertex !== null) {
      setSelectedVertexIndex(foundVertex);
      setIsDraggingVertex(true);
    } else {
      // Check if clicked inside any other ROI to switch active
      roiRegions.forEach((roi, idx) => {
        roi.polygon.forEach((pt) => {
          const vx = pt.x * width;
          const vy = pt.y * height;
          if (Math.hypot(vx - px, vy - py) < 14) {
            setActivePolygonIndex(idx);
          }
        });
      });
    }
  };

  const handleMouseMove = (e) => {
    if (!isDraggingVertex || selectedVertexIndex === null || readOnly) return;
    const { x, y } = getCanvasCoords(e);

    setRoiRegions((prev) => {
      const updated = [...prev];
      const targetRoi = { ...updated[activePolygonIndex] };
      const newPolygon = [...targetRoi.polygon];
      newPolygon[selectedVertexIndex] = {
        x: Math.round(x * 1000) / 1000,
        y: Math.round(y * 1000) / 1000,
      };
      targetRoi.polygon = newPolygon;
      updated[activePolygonIndex] = targetRoi;
      return updated;
    });
  };

  const handleMouseUp = () => {
    setIsDraggingVertex(false);
  };

  // Add new vertex to current polygon
  const handleAddVertex = () => {
    if (roiRegions.length === 0) return;
    setRoiRegions((prev) => {
      const updated = [...prev];
      const current = { ...updated[activePolygonIndex] };
      // Insert point offset slightly from last point
      const last = current.polygon[current.polygon.length - 1] || { x: 0.5, y: 0.5 };
      current.polygon = [
        ...current.polygon,
        {
          x: Math.min(0.95, last.x + 0.05),
          y: Math.min(0.95, last.y + 0.05),
        },
      ];
      updated[activePolygonIndex] = current;
      return updated;
    });
  };

  // Add new ROI polygon
  const handleAddNewPolygon = () => {
    const newId = `roi_${Date.now()}`;
    const newIndex = roiRegions.length;
    const color = PRESET_COLORS[newIndex % PRESET_COLORS.length];

    const newRegion = {
      id: newId,
      name: `ROI Region ${newIndex + 1}`,
      color,
      totalCount: 0,
      densityPercent: 0,
      status: 'Low',
      polygon: [
        { x: 0.25 + (newIndex * 0.05) % 0.4, y: 0.35 },
        { x: 0.55 + (newIndex * 0.05) % 0.4, y: 0.35 },
        { x: 0.60 + (newIndex * 0.05) % 0.4, y: 0.75 },
        { x: 0.20 + (newIndex * 0.05) % 0.4, y: 0.75 },
      ],
    };

    setRoiRegions((prev) => [...prev, newRegion]);
    setActivePolygonIndex(newIndex);
  };

  // Delete active ROI
  const handleDeleteActiveRoi = () => {
    if (roiRegions.length <= 1) return;
    const nextRegions = roiRegions.filter((_, idx) => idx !== activePolygonIndex);
    setRoiRegions(nextRegions);
    setActivePolygonIndex(Math.max(0, activePolygonIndex - 1));
  };

  // Reset ROI
  const handleResetRoi = () => {
    setRoiRegions([
      {
        id: 'roi_default_1',
        name: 'Zone A - Main Traffic Flow',
        color: '#3b82f6',
        totalCount: 0,
        densityPercent: 0,
        status: 'Low',
        polygon: [
          { x: 0.15, y: 0.30 },
          { x: 0.85, y: 0.30 },
          { x: 0.90, y: 0.85 },
          { x: 0.10, y: 0.85 },
        ],
      },
    ]);
    setActivePolygonIndex(0);
  };

  // Save ROI
  const handleSaveRoi = async () => {
    setSaveStatus('saving');
    await apiService.saveRoiPolygons(videoMetadata?.name || 'video_stream', roiRegions);
    setSaveStatus('saved');
    setTimeout(() => setSaveStatus(null), 2500);
  };

  return (
    <div className="space-y-4">
      {/* Video & ROI Canvas Overlay Container */}
      <div
        ref={containerRef}
        className="relative w-full aspect-video rounded-xl overflow-hidden border border-slate-700 bg-slate-950 shadow-2xl select-none"
      >
        {/* Underlay: Video or Captured Frame */}
        {customImageUrl ? (
          <img
            src={customImageUrl}
            alt="Video Frame Preview"
            className="absolute inset-0 w-full h-full object-contain pointer-events-none"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-radial from-slate-900 to-slate-950">
            <div className="text-center p-6 space-y-2">
              <div className="inline-block p-3 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400">
                <ShieldAlert className="w-8 h-8" />
              </div>
              <p className="text-slate-400 text-sm">
                Default Traffic Grid Alignment Active
              </p>
              <p className="text-xs text-slate-500">
                Draw polygon vertices relative to the video frame coordinates.
              </p>
            </div>
          </div>
        )}

        {/* Interactive Overlay Canvas */}
        <canvas
          ref={canvasRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          className={`absolute inset-0 w-full h-full ${readOnly ? '' : 'cursor-crosshair'}`}
        />

        {/* Floating Quick Helper Badge */}
        {!readOnly && (
          <div className="absolute top-3 left-3 px-3 py-1.5 rounded-lg bg-slate-900/80 backdrop-blur border border-slate-700 text-xs text-slate-300 flex items-center gap-2 pointer-events-none">
            <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></span>
            Drag white circular handles to adjust polygon boundaries
          </div>
        )}

        {/* Toggle Visibility */}
        <button
          onClick={() => setShowRegions(!showRegions)}
          className="absolute top-3 right-3 p-2 rounded-lg bg-slate-900/80 backdrop-blur border border-slate-700 hover:border-blue-500 text-slate-300 transition-colors"
          title={showRegions ? 'Hide ROIs' : 'Show ROIs'}
        >
          {showRegions ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
        </button>
      </div>

      {/* ROI Management Controls */}
      {!readOnly && (
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
          {/* Region Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 mr-2">
              ROI Regions ({roiRegions.length}):
            </span>
            {roiRegions.map((roi, idx) => (
              <button
                key={roi.id}
                onClick={() => setActivePolygonIndex(idx)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-2 border transition-all ${
                  idx === activePolygonIndex
                    ? 'border-blue-500 bg-blue-500/20 text-blue-200'
                    : 'border-slate-800 bg-slate-800/40 text-slate-400 hover:border-slate-700'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: roi.color }}
                />
                {roi.name}
              </button>
            ))}

            <button
              onClick={handleAddNewPolygon}
              className="px-3 py-1.5 rounded-lg text-xs font-medium border border-dashed border-slate-700 hover:border-blue-500 text-slate-400 hover:text-blue-400 flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Region
            </button>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleAddVertex}
              className="px-3 py-1.5 rounded-lg text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5 text-blue-400" />
              Add Vertex Point
            </button>

            {roiRegions.length > 1 && (
              <button
                onClick={handleDeleteActiveRoi}
                className="px-3 py-1.5 rounded-lg text-xs bg-red-950/40 hover:bg-red-900/60 text-red-300 border border-red-900/50 flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            )}

            <button
              onClick={handleResetRoi}
              className="px-3 py-1.5 rounded-lg text-xs bg-slate-800 hover:bg-slate-700 text-slate-400 border border-slate-700 flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset ROI
            </button>

            <button
              onClick={handleSaveRoi}
              disabled={saveStatus === 'saving'}
              className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-500/20 flex items-center gap-1.5 transition-all"
            >
              {saveStatus === 'saved' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-300" />
                  Saved!
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  Save ROI
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
