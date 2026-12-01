import React from 'react';
import {
  History,
  FileVideo,
  Download,
  Calendar,
  Clock,
  Car,
  Activity,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import { SAMPLE_HISTORY } from '../services/sampleData';
import { useTraffic } from '../context/TrafficContext';

export const ProcessingHistoryView = () => {
  const { stats } = useTraffic();

  // Export results helper as CSV
  const exportHistoryCSV = (item) => {
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      'Metric,Value\n' +
      `Video Name,${item.videoName}\n` +
      `Date,${item.date}\n` +
      `Duration,${item.duration}\n` +
      `Total Vehicles,${item.totalVehicles}\n` +
      `Peak Density,${item.peakDensity}\n` +
      `Processing Time,${item.processingTime}\n` +
      `Model,${item.model}\n`;

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `traffic_analysis_${item.id}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight">Processing History & Results</h2>
          <p className="text-sm text-slate-400 mt-1">
            Archived video inferences, vehicle counting outcomes, and density analysis reports.
          </p>
        </div>
      </div>

      {/* History Table */}
      <div className="rounded-2xl bg-slate-900/80 border border-slate-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950/80 text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-3.5 px-4">Video / Task ID</th>
                <th className="py-3.5 px-4">Timestamp</th>
                <th className="py-3.5 px-4">Duration & Res</th>
                <th className="py-3.5 px-4">Total Vehicles</th>
                <th className="py-3.5 px-4">Peak Density</th>
                <th className="py-3.5 px-4">Inference Time</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {SAMPLE_HISTORY.map((item) => (
                <tr key={item.id} className="hover:bg-slate-800/30 transition-colors">
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2">
                      <FileVideo className="w-4 h-4 text-blue-400 shrink-0" />
                      <div>
                        <span className="font-semibold text-white block">{item.videoName}</span>
                        <span className="text-[10px] text-slate-500 font-mono">{item.id}</span>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-1.5 text-slate-400">
                      <Calendar className="w-3.5 h-3.5 text-slate-500" />
                      {item.date}
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="text-white block">{item.duration}</span>
                    <span className="text-[10px] text-slate-500">{item.resolution} @ {item.fps}fps</span>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="font-bold text-white text-sm">{item.totalVehicles}</span>
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${
                        item.peakDensity.includes('High')
                          ? 'bg-red-500/15 text-red-400 border border-red-500/30'
                          : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                      }`}
                    >
                      {item.peakDensity}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-slate-400 font-mono">
                    {item.processingTime}
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {item.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      onClick={() => exportHistoryCSV(item)}
                      className="px-3 py-1.5 rounded-lg bg-blue-600/15 hover:bg-blue-600/30 text-blue-400 border border-blue-500/30 font-medium text-xs inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export CSV
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
