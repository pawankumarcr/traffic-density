import React, { useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  CartesianGrid,
  Legend,
} from 'recharts';
import {
  Car,
  Bike,
  Bus,
  Activity,
  TrendingUp,
  Download,
  Filter,
  BarChart3,
  Gauge,
} from 'lucide-react';
import { useTraffic } from '../context/TrafficContext';

export const VehicleAnalysisView = () => {
  const { stats, timeSeriesData, speedHistogram, volumeHistogram } = useTraffic();

  const comparisonData = [
    { category: '2-Wheelers', count: stats.twoWheelers, fill: '#38bdf8' },
    { category: '3-Wheelers', count: stats.threeWheelers, fill: '#a855f7' },
    { category: 'Cars/Vans', count: stats.carsVansJeeps, fill: '#3b82f6' },
    { category: 'Buses', count: stats.buses, fill: '#f59e0b' },
    { category: 'Others', count: stats.otherVehicles, fill: '#10b981' },
  ];

  const pieData = comparisonData.map((d) => ({
    name: d.category,
    value: d.count,
    color: d.fill,
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight">Vehicle Analysis & Histograms</h2>
          <p className="text-sm text-slate-400 mt-1">
            Multi-class vehicle volume distribution, velocity histograms, and temporal accumulation curves.
          </p>
        </div>
      </div>

      {/* Highlights Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800">
          <span className="text-xs text-slate-400">Total 2-Wheelers</span>
          <div className="text-2xl font-bold text-sky-400 mt-1">
            {stats.twoWheelers}
          </div>
          <span className="text-[11px] text-slate-500">
            {Math.round((stats.twoWheelers / (stats.totalVehicles || 1)) * 100)}% of total
          </span>
        </div>

        <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800">
          <span className="text-xs text-slate-400">Total 3-Wheelers</span>
          <div className="text-2xl font-bold text-purple-400 mt-1">
            {stats.threeWheelers}
          </div>
          <span className="text-[11px] text-slate-500">
            {Math.round((stats.threeWheelers / (stats.totalVehicles || 1)) * 100)}% of total
          </span>
        </div>

        <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800">
          <span className="text-xs text-slate-400">Cars / Vans / Jeeps</span>
          <div className="text-2xl font-bold text-blue-400 mt-1">
            {stats.carsVansJeeps}
          </div>
          <span className="text-[11px] text-slate-500">
            {Math.round((stats.carsVansJeeps / (stats.totalVehicles || 1)) * 100)}% of total
          </span>
        </div>

        <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800">
          <span className="text-xs text-slate-400">Buses</span>
          <div className="text-2xl font-bold text-amber-400 mt-1">
            {stats.buses}
          </div>
          <span className="text-[11px] text-slate-500">
            {Math.round((stats.buses / (stats.totalVehicles || 1)) * 100)}% of total
          </span>
        </div>

        <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800">
          <span className="text-xs text-slate-400">Other Vehicles</span>
          <div className="text-2xl font-bold text-emerald-400 mt-1">
            {stats.otherVehicles}
          </div>
          <span className="text-[11px] text-slate-500">
            {Math.round((stats.otherVehicles / (stats.totalVehicles || 1)) * 100)}% of total
          </span>
        </div>
      </div>

      {/* Row 1 Charts: Comparison Bar & Distribution Pie */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Comparison Bar Chart */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-sm">
          <h3 className="text-base font-semibold text-white mb-1">
            Vehicle Count by Category
          </h3>
          <p className="text-xs text-slate-400 mb-4">
            Volume comparison across detected classifications
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="category" stroke="#64748b" fontSize={11} tickLine={false} />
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
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {comparisonData.map((entry, index) => (
                    <Cell key={`bar-${index}`} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Distribution Pie Chart */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-sm">
          <h3 className="text-base font-semibold text-white mb-1">
            Vehicle Share Distribution
          </h3>
          <p className="text-xs text-slate-400 mb-4">
            Relative percentage contribution per vehicle class
          </p>
          <div className="h-72 w-full flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={65}
                  outerRadius={95}
                  paddingAngle={4}
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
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
      </div>

      {/* Row 2: Inflow Volume Histogram & Multi-line Time Series */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Inflow Volume Histogram */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-white">
                Vehicle Inflow Volume Histogram
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Stacked breakdown of vehicle types across 10-second segments
              </p>
            </div>
            <BarChart3 className="w-5 h-5 text-blue-400" />
          </div>

          <div className="h-72 w-full">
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
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                <Bar dataKey="twoWheelers" stackId="a" fill="#38bdf8" name="2-Wheelers" />
                <Bar dataKey="threeWheelers" stackId="a" fill="#a855f7" name="3-Wheelers" />
                <Bar dataKey="cars" stackId="a" fill="#3b82f6" name="Cars" />
                <Bar dataKey="buses" stackId="a" fill="#f59e0b" name="Buses" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Speed / Velocity Histogram */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-white">
                Vehicle Velocity Histogram
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Distribution of vehicle velocities into congestion risk bands
              </p>
            </div>
            <Gauge className="w-5 h-5 text-emerald-400" />
          </div>

          <div className="h-72 w-full">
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
                  {speedHistogram.map((entry, idx) => (
                    <Cell
                      key={`speed-idx-${idx}`}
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

      {/* Row 3: Class Accumulation Over Time */}
      <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-sm">
        <h3 className="text-base font-semibold text-white mb-1">
          Vehicle Class Accumulation Over Time
        </h3>
        <p className="text-xs text-slate-400 mb-4">
          Tracking time-stamped counts across each individual class
        </p>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={timeSeriesData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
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
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
              <Line type="monotone" dataKey="twoWheelers" stroke="#38bdf8" strokeWidth={2} name="2-Wheelers" dot={false} />
              <Line type="monotone" dataKey="threeWheelers" stroke="#a855f7" strokeWidth={2} name="3-Wheelers" dot={false} />
              <Line type="monotone" dataKey="cars" stroke="#3b82f6" strokeWidth={2} name="Cars/Vans" dot={false} />
              <Line type="monotone" dataKey="buses" stroke="#f59e0b" strokeWidth={2} name="Buses" dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
