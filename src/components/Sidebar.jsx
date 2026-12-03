import React from 'react';
import {
  LayoutDashboard,
  Video,
  BarChart2,
  Activity,
  History,
  Settings,
  Shield,
  Cpu,
} from 'lucide-react';
import { useTraffic } from '../context/TrafficContext';

export const Sidebar = () => {
  const { activeTab, setActiveTab, processingState } = useTraffic();

  // Navigation without polygon configuration as requested
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'video-processing', label: 'Video Processing', icon: Video, badge: processingState.status === 'Processing' ? 'LIVE' : null },
    { id: 'vehicle-analysis', label: 'Vehicle Analysis', icon: BarChart2 },
    { id: 'traffic-density', label: 'Traffic Density', icon: Activity },
    { id: 'processing-history', label: 'Processing History', icon: History },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <aside className="w-64 bg-slate-950 border-r border-slate-800/80 flex flex-col shrink-0 min-h-screen">
      {/* Brand Header */}
      <div className="p-5 border-b border-slate-800/60 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center shadow-lg shadow-blue-500/25 border border-blue-400/20">
          <Shield className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-base font-bold text-white tracking-wide flex items-center gap-1.5">
            TRAFFIC<span className="text-blue-400">AI</span>
          </h1>
          <p className="text-[11px] text-slate-400 font-medium">
            YOLO11 Density System
          </p>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="p-3 space-y-1.5 flex-1">
        <div className="px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
          Main Navigation
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? 'bg-blue-600/15 text-blue-400 border border-blue-500/30 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/80 border border-transparent'
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon className={`w-4 h-4 ${isActive ? 'text-blue-400' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </div>
              {item.badge && (
                <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-rose-500 text-white animate-pulse">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* System Status Mini Widget */}
      <div className="p-4 m-3 rounded-xl bg-slate-900/60 border border-slate-800/80">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs text-slate-400 flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5 text-blue-400" /> YOLO11 Pipeline
          </span>
          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            ONLINE
          </span>
        </div>
        <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
          <div
            className="bg-blue-500 h-1.5 rounded-full transition-all duration-300"
            style={{ width: `${processingState.progress || 100}%` }}
          />
        </div>
        <div className="flex justify-between text-[11px] text-slate-500 mt-2">
          <span>Speed: {processingState.fps.toFixed(1)} FPS</span>
          <span>{processingState.status}</span>
        </div>
      </div>
    </aside>
  );
};
