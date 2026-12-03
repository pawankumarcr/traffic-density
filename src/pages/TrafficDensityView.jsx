import React from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  BarChart,
  Bar,
  Cell,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  Clock,
  TrendingUp,
  Percent,
  CheckCircle,
  ShieldAlert,
  Flame,
  CheckCircle2,
  FileSpreadsheet,
} from 'lucide-react';
import { useTraffic } from '../context/TrafficContext';

export const TrafficDensityView = () => {
  const { stats, timeSeriesData, densityConfig, densityHistogram, processingState } = useTraffic();

  // Density periods: Low (<35%), Moderate (35-70%), High (>70%)
  const densityPeriods = timeSeriesData.map((d) => {
    let level = 'Low';
    let color = '#10b981'; // Green
    if (d.density > densityConfig.thresholds.moderate) {
      level = 'High';
      color = '#ef4444'; // Red
    } else if (d.density > densityConfig.thresholds.low) {
      level = 'Moderate';
      color = '#f59e0b'; // Amber / Yellow
    }
    return { ...d, level, color };
  });

  // Calculate footage-wide density result
  // Based on average occupancy of footage
  const avgOccupancy = Math.round(
    timeSeriesData.reduce((acc, curr) => acc + curr.density, 0) / (timeSeriesData.length || 1)
  );

  let footageDensityLevel = 'Moderate';
  let badgeTheme = {
    bg: 'bg-amber-500/15',
    border: 'border-amber-500/30',
    text: 'text-amber-400',
    dot: 'bg-amber-500',
    desc: 'Moderate Traffic Flow: Continuous movement with localized slow-downs during peak arrivals.',
  };

  if (avgOccupancy > densityConfig.thresholds.moderate) {
    footageDensityLevel = 'High';
    badgeTheme = {
      bg: 'bg-red-500/15',
      border: 'border-red-500/30',
      text: 'text-red-400',
      dot: 'bg-red-500',
      desc: 'High Traffic Congestion: Heavy bottleneck detected. Vehicle accumulation exceeds optimal clearance rates.',
    };
  } else if (avgOccupancy < densityConfig.thresholds.low) {
    footageDensityLevel = 'Low';
    badgeTheme = {
      bg: 'bg-emerald-500/15',
      border: 'border-emerald-500/30',
      text: 'text-emerald-400',
      dot: 'bg-emerald-500',
      desc: 'Low Traffic Density: Free-flowing condition with zero bottleneck delays.',
    };
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-white tracking-tight">Traffic Density Estimation</h2>
        <p className="text-sm text-slate-400 mt-1">
          Automated footage density evaluation classifying recorded traffic conditions into Low, Moderate, or High density.
        </p>
      </div>

      {/* FOOTAGE DENSITY ASSESSMENT HERO CARD (Post-processing result) */}
      <div
        className={`p-6 rounded-2xl border ${badgeTheme.border} ${badgeTheme.bg} backdrop-blur shadow-2xl relative overflow-hidden`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className={`w-3 h-3 rounded-full ${badgeTheme.dot} animate-pulse`} />
              <span className="text-xs uppercase font-bold tracking-wider text-slate-300">
                Processed Footage Density Assessment
              </span>
            </div>

            <div className="flex items-baseline gap-3">
              <h3 className={`text-4xl font-extrabold tracking-tight ${badgeTheme.text}`}>
                {footageDensityLevel} Density
              </h3>
              <span className="text-sm font-semibold text-slate-300">
                (Average Occupancy: {avgOccupancy}%)
              </span>
            </div>

            <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
              {badgeTheme.desc}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row md:flex-col gap-2 shrink-0">
            <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-center">
              <span className="text-[10px] uppercase text-slate-400 block font-semibold">Video Status</span>
              <span className="text-xs font-bold text-emerald-400 flex items-center justify-center gap-1 mt-0.5">
                <CheckCircle2 className="w-3.5 h-3.5" /> Fully Analyzed
              </span>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-center">
              <span className="text-[10px] uppercase text-slate-400 block font-semibold">Peak Occupancy</span>
              <span className="text-xs font-bold text-white mt-0.5">85% (at 01:00)</span>
            </div>
          </div>
        </div>
      </div>

      {/* Three Standard Tiers Reference Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Low Tier */}
        <div
          className={`p-5 rounded-2xl border transition-all ${
            footageDensityLevel === 'Low'
              ? 'bg-emerald-950/40 border-emerald-500 shadow-lg shadow-emerald-500/10'
              : 'bg-slate-900/80 border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs text-emerald-400 uppercase font-semibold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Low Density
            </span>
            {footageDensityLevel === 'Low' && (
              <span className="text-[10px] uppercase px-2 py-0.5 rounded font-bold bg-emerald-500 text-black">
                Assessed Result
              </span>
            )}
          </div>
          <div className="mt-3 text-2xl font-bold text-white">
            &lt; {densityConfig.thresholds.low}%
          </div>
          <p className="text-xs text-slate-400 mt-2">
            Free flow condition; light vehicle volume, negligible queuing at junctions.
          </p>
        </div>

        {/* Moderate Tier */}
        <div
          className={`p-5 rounded-2xl border transition-all ${
            footageDensityLevel === 'Moderate'
              ? 'bg-amber-950/40 border-amber-500 shadow-lg shadow-amber-500/10'
              : 'bg-slate-900/80 border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs text-amber-400 uppercase font-semibold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-500"></span> Moderate Density
            </span>
            {footageDensityLevel === 'Moderate' && (
              <span className="text-[10px] uppercase px-2 py-0.5 rounded font-bold bg-amber-500 text-black">
                Assessed Result
              </span>
            )}
          </div>
          <div className="mt-3 text-2xl font-bold text-white">
            {densityConfig.thresholds.low}% - {densityConfig.thresholds.moderate}%
          </div>
          <p className="text-xs text-slate-400 mt-2">
            Steady traffic movement; lanes maintain regular speeds with moderate accumulation.
          </p>
        </div>

        {/* High Tier */}
        <div
          className={`p-5 rounded-2xl border transition-all ${
            footageDensityLevel === 'High'
              ? 'bg-red-950/40 border-red-500 shadow-lg shadow-red-500/10'
              : 'bg-slate-900/80 border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs text-red-400 uppercase font-semibold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-red-500"></span> High Density
            </span>
            {footageDensityLevel === 'High' && (
              <span className="text-[10px] uppercase px-2 py-0.5 rounded font-bold bg-red-500 text-white">
                Assessed Result
              </span>
            )}
          </div>
          <div className="mt-3 text-2xl font-bold text-white">
            &gt; {densityConfig.thresholds.moderate}%
          </div>
          <p className="text-xs text-slate-400 mt-2">
            Heavy congestion; vehicle standstill or slow crawl, triggering signal timing adjustments.
          </p>
        </div>
      </div>

      {/* Main Density Over Time Curve */}
      <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-base font-semibold text-white">Traffic Density Curve Over Time</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Time-series progression of occupancy percentage across the footage
            </p>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5 text-slate-300">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span> Low (&lt;35%)
            </span>
            <span className="flex items-center gap-1.5 text-slate-300">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span> Moderate (35-70%)
            </span>
            <span className="flex items-center gap-1.5 text-slate-300">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500"></span> High (&gt;70%)
            </span>
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={densityPeriods} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="densityGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="time" stroke="#64748b" fontSize={11} tickLine={false} />
              <YAxis stroke="#64748b" fontSize={11} tickLine={false} domain={[0, 100]} unit="%" />
              <Tooltip
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    const data = payload[0].payload;
                    return (
                      <div className="p-3 bg-slate-900 border border-slate-700 rounded-xl text-xs space-y-1 shadow-xl">
                        <p className="font-semibold text-white">Timestamp: {label}</p>
                        <p className="text-slate-300">
                          Density: <span className="font-bold text-blue-400">{data.density}%</span>
                        </p>
                        <p className="flex items-center gap-1.5">
                          Status:
                          <span
                            className="font-bold"
                            style={{ color: data.color }}
                          >
                            {data.level}
                          </span>
                        </p>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Area
                type="monotone"
                dataKey="density"
                stroke="#3b82f6"
                strokeWidth={3}
                fillOpacity={1}
                fill="url(#densityGradient)"
                name="Density %"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Density Frequency Histogram (Duration in Each Density Range) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-white">
                Density Duration Histogram
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Total duration (seconds) recorded at each occupancy tier
              </p>
            </div>
            <Activity className="w-4 h-4 text-purple-400" />
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={densityHistogram} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="densityRange" stroke="#64748b" fontSize={10} tickLine={false} />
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
                <Bar dataKey="seconds" radius={[6, 6, 0, 0]} name="Duration (s)">
                  {densityHistogram.map((entry, index) => (
                    <Cell
                      key={`cell-density-${index}`}
                      fill={
                        entry.status === 'High'
                          ? '#ef4444'
                          : entry.status === 'Moderate'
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

        {/* Interval Classification Matrix */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-base font-semibold text-white mb-1">
              Time Interval Density Matrix
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Classification per {densityConfig.intervalSeconds}-second processing window
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {densityPeriods.map((period, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 text-center flex flex-col justify-between"
                >
                  <span className="text-[10px] text-slate-400 font-mono">{period.time}</span>
                  <div
                    className="my-1.5 text-xs font-bold"
                    style={{ color: period.color }}
                  >
                    {period.level}
                  </div>
                  <span className="text-[11px] font-semibold text-slate-300">
                    {period.density}%
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400 mt-4">
            <span>Overall Footage Result:</span>
            <span className={`font-bold ${badgeTheme.text}`}>{footageDensityLevel} Density</span>
          </div>
        </div>
      </div>
    </div>
  );
};
