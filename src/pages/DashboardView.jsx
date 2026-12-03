import React from 'react';
import {
  Car,
  Bike,
  Truck,
  Bus,
  Gauge,
  Activity,
  ArrowUpRight,
  TrendingUp,
  Play,
  BarChart2,
  Clock,
  Zap,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  CartesianGrid,
} from 'recharts';
import { useTraffic } from '../context/TrafficContext';

const VEHICLE_COLORS = {
  twoWheelers: '#38bdf8', // Light blue
  threeWheelers: '#a855f7', // Purple
  carsVansJeeps: '#3b82f6', // Electric blue
  buses: '#f59e0b', // Amber
  otherVehicles: '#10b981', // Emerald
};

export const DashboardView = () => {
  const { stats, timeSeriesData, processingState, volumeHistogram, speedHistogram, setActiveTab } = useTraffic();

  const pieData = [
    { name: '2-Wheelers', value: stats.twoWheelers, color: VEHICLE_COLORS.twoWheelers },
    { name: '3-Wheelers', value: stats.threeWheelers, color: VEHICLE_COLORS.threeWheelers },
    { name: 'Cars / Vans / Jeeps', value: stats.carsVansJeeps, color: VEHICLE_COLORS.carsVansJeeps },
    { name: 'Buses', value: stats.buses, color: VEHICLE_COLORS.buses },
    { name: 'Other Vehicles', value: stats.otherVehicles, color: VEHICLE_COLORS.otherVehicles },
  ];

  const getDensityBadge = (density) => {
    switch (density) {
      case 'High':
        return {
          bg: 'bg-red-500/15',
          text: 'text-red-400',
          border: 'border-red-500/30',
          dot: 'bg-red-500',
        };
      case 'Moderate':
      case 'Medium':
        return {
          bg: 'bg-amber-500/15',
          text: 'text-amber-400',
          border: 'border-amber-500/30',
          dot: 'bg-amber-500',
        };
      case 'Low':
      default:
        return {
          bg: 'bg-emerald-500/15',
          text: 'text-emerald-400',
          border: 'border-emerald-500/30',
          dot: 'bg-emerald-500',
        };
    }
  };

  const densityBadge = getDensityBadge(stats.currentDensity);

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900/90 to-blue-950/40 border border-slate-800 shadow-xl">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-500 animate-pulse"></span>
            <span className="text-xs font-semibold tracking-wider uppercase text-blue-400">
              YOLO11 Traffic Analytics Dashboard
            </span>
          </div>
          <h2 className="text-2xl font-bold text-white tracking-tight">
            Traffic Density Estimation & Vehicle Monitoring
          </h2>
          <p className="text-sm text-slate-400 mt-0.5">
            Real-time multi-class vehicle detection, velocity histograms, and automated density estimation.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setActiveTab('video-processing')}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium text-sm shadow-lg shadow-blue-500/25 flex items-center gap-2 transition-all"
          >
            <Play className="w-4 h-4 fill-white" />
            Upload & Process Video
          </button>
        </div>
      </div>

      {/* Main KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Vehicles */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800/80 hover:border-blue-500/30 transition-all shadow-sm">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase tracking-wider">Total Vehicles</span>
            <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400">
              <Car className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-3xl font-extrabold text-white tracking-tight">
              {stats.totalVehicles.toLocaleString()}
            </span>
            <span className="text-xs font-semibold text-emerald-400 flex items-center gap-0.5">
              <TrendingUp className="w-3.5 h-3.5" /> Live
            </span>
          </div>
          <div className="mt-3 text-xs text-slate-500 flex items-center justify-between border-t border-slate-800/60 pt-2.5">
            <span>Model: YOLO11x</span>
            <span>Speed: {stats.processingFPS} FPS</span>
          </div>
        </div>

        {/* Current Traffic Density */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800/80 hover:border-blue-500/30 transition-all shadow-sm">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase tracking-wider">Traffic Density</span>
            <div className="p-2 rounded-xl bg-purple-500/10 text-purple-400">
              <Activity className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-3xl font-extrabold text-white tracking-tight">
              {stats.currentDensity}
            </span>
            <span
              className={`px-2.5 py-1 rounded-full text-xs font-bold border flex items-center gap-1.5 ${densityBadge.bg} ${densityBadge.text} ${densityBadge.border}`}
            >
              <span className={`w-2 h-2 rounded-full ${densityBadge.dot}`}></span>
              {stats.densityOccupancyPercent}% Area
            </span>
          </div>
          <div className="mt-3 text-xs text-slate-500 flex items-center justify-between border-t border-slate-800/60 pt-2.5">
            <span>Footage Classification</span>
            <span className="text-blue-400 font-semibold">{stats.currentDensity}</span>
          </div>
        </div>

        {/* Video Processing Status */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800/80 hover:border-blue-500/30 transition-all shadow-sm">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase tracking-wider">Processing Status</span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400">
              <Gauge className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-white tracking-tight">
              {processingState.status}
            </span>
            <span className="text-xs font-medium text-slate-400">
              {processingState.progress}% Done
            </span>
          </div>
          <div className="mt-3">
            <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
              <div
                className="bg-gradient-to-r from-blue-500 to-indigo-500 h-1.5 rounded-full transition-all duration-300"
                style={{ width: `${processingState.progress}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-slate-500 mt-2">
              <span>{processingState.currentFrame} / {processingState.totalFrames} frames</span>
              <span>Time: {stats.elapsedTime}</span>
            </div>
          </div>
        </div>

        {/* Average Vehicle Speed */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800/80 hover:border-blue-500/30 transition-all shadow-sm">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase tracking-wider">Average Speed</span>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400">
              <Zap className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-3xl font-extrabold text-white tracking-tight">
              {stats.avgSpeedKmh} <span className="text-base font-normal text-slate-400">km/h</span>
            </span>
            <span className="text-xs font-medium text-emerald-400">Normal Flow</span>
          </div>
          <div className="mt-3 text-xs text-slate-500 flex items-center justify-between border-t border-slate-800/60 pt-2.5">
            <span>Flow State: Steady</span>
            <button
              onClick={() => setActiveTab('vehicle-analysis')}
              className="text-blue-400 hover:text-blue-300 flex items-center gap-0.5"
            >
              Details <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Vehicle Category Breakdown Cards */}
      <div>
        <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400 mb-3">
          Categorized Vehicle Detection Totals
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {/* 2-Wheelers */}
          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800/80">
            <div className="flex items-center gap-2 text-sky-400 text-xs font-medium">
              <Bike className="w-4 h-4" />
              <span>2-Wheelers</span>
            </div>
            <div className="mt-2 text-2xl font-bold text-white">
              {stats.twoWheelers}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              Bikes, Scooters, Mopeds
            </div>
          </div>

          {/* 3-Wheelers */}
          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800/80">
            <div className="flex items-center gap-2 text-purple-400 text-xs font-medium">
              <Activity className="w-4 h-4" />
              <span>3-Wheelers</span>
            </div>
            <div className="mt-2 text-2xl font-bold text-white">
              {stats.threeWheelers}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              Auto-rickshaws & Trikes
            </div>
          </div>

          {/* Cars / Vans / Jeeps */}
          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800/80">
            <div className="flex items-center gap-2 text-blue-400 text-xs font-medium">
              <Car className="w-4 h-4" />
              <span>Cars / Vans / Jeeps</span>
            </div>
            <div className="mt-2 text-2xl font-bold text-white">
              {stats.carsVansJeeps}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              Sedans, SUVs, Minivans
            </div>
          </div>

          {/* Buses */}
          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800/80">
            <div className="flex items-center gap-2 text-amber-400 text-xs font-medium">
              <Bus className="w-4 h-4" />
              <span>Buses</span>
            </div>
            <div className="mt-2 text-2xl font-bold text-white">
              {stats.buses}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              Transit & Coach Buses
            </div>
          </div>

          {/* Other Vehicles */}
          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800/80">
            <div className="flex items-center gap-2 text-emerald-400 text-xs font-medium">
              <Truck className="w-4 h-4" />
              <span>Other Vehicles</span>
            </div>
            <div className="mt-2 text-2xl font-bold text-white">
              {stats.otherVehicles}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              Trucks & Heavy Vehicles
            </div>
          </div>
        </div>
      </div>

      {/* Row 1: Area Curve & Category Pie */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Trend Area Chart */}
        <div className="lg:col-span-2 p-5 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-white">
                Vehicle Inflow & Traffic Density Curve
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Multi-category counts and density index over time
              </p>
            </div>
            <button
              onClick={() => setActiveTab('traffic-density')}
              className="text-xs text-blue-400 hover:text-blue-300 font-medium flex items-center gap-1"
            >
              Full Density View <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timeSeriesData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="totalVehiclesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="densityGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="time" stroke="#64748b" fontSize={11} tickLine={false} />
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
                <Area
                  type="monotone"
                  dataKey="total"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#totalVehiclesGrad)"
                  name="Total Vehicles"
                />
                <Area
                  type="monotone"
                  dataKey="density"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#densityGrad)"
                  name="Density %"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Distribution Pie Chart */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-semibold text-white">Category Distribution</h3>
                <p className="text-xs text-slate-400 mt-0.5">Ratio across detected classes</p>
              </div>
            </div>

            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={80}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-slate-800/80 text-xs">
            {pieData.map((item) => (
              <div key={item.name} className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                <span className="text-slate-400 truncate">{item.name}</span>
                <span className="text-white font-medium ml-auto">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 2: Inflow Volume & Velocity Histograms */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-white">Vehicle Volume Histogram</h3>
              <p className="text-xs text-slate-400 mt-0.5">Vehicle detections per 10-second interval</p>
            </div>
            <BarChart2 className="w-4 h-4 text-blue-400" />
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
                <Bar dataKey="total" fill="#3b82f6" radius={[6, 6, 0, 0]} name="Vehicle Count" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-white">Traffic Velocity Histogram</h3>
              <p className="text-xs text-slate-400 mt-0.5">Speed distribution of monitored vehicles</p>
            </div>
            <Gauge className="w-4 h-4 text-emerald-400" />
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
                <Bar dataKey="count" radius={[6, 6, 0, 0]} name="Vehicles">
                  {speedHistogram.map((entry, index) => (
                    <Cell
                      key={`speed-cell-${index}`}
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
    </div>
  );
};
