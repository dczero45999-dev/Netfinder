import React from 'react';
import {
  Radio,
  Zap,
  Antenna,
  Wifi,
  ShieldCheck,
  Activity,
  Layers,
  MapPin,
  TrendingDown,
} from 'lucide-react';
import { OperatorStat } from '../utils/networkLogic';

interface CoverageMapProps {
  areaKey: string;
  cityName: string;
  rankedOperators: OperatorStat[];
}

export const CoverageMap: React.FC<CoverageMapProps> = ({
  areaKey,
  cityName,
  rankedOperators,
}) => {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
            <Radio className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              5G & 2G Spectrum Architecture & Cell Tower Map
            </h3>
            <p className="text-xs text-slate-400">
              Indian carrier frequency band deployments for areaKey: <span className="font-mono text-indigo-300">{areaKey}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs bg-indigo-950/60 border border-indigo-800/60 px-3 py-1.5 rounded-xl text-indigo-300 font-mono">
          <MapPin className="w-3.5 h-3.5 text-indigo-400" />
          <span>{cityName}</span>
        </div>
      </div>

      {/* Grid of Indian Operators Deployment */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Jio */}
        <div className="p-4 bg-slate-950/80 border border-blue-900/40 rounded-2xl space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-blue-400 text-sm">Jio (Reliance)</span>
            <span className="text-[10px] bg-blue-950 text-blue-300 border border-blue-800 px-2 py-0.5 rounded font-bold">
              Pure 5G SA
            </span>
          </div>
          <div className="space-y-1.5 text-xs text-slate-300">
            <div className="flex justify-between">
              <span className="text-slate-400">5G Mode:</span>
              <span className="font-mono text-emerald-400 font-bold">Standalone (SA)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">5G Bands:</span>
              <span className="font-mono text-white">n28 (700M), n78 (3.5G)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">2G Legacy:</span>
              <span className="font-mono text-slate-500">None (All IP VoLTE)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Coverage:</span>
              <span className="font-mono text-emerald-400">98% Population</span>
            </div>
          </div>
        </div>

        {/* Airtel */}
        <div className="p-4 bg-slate-950/80 border border-red-900/40 rounded-2xl space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-red-400 text-sm">Airtel (Bharti)</span>
            <span className="text-[10px] bg-red-950 text-red-300 border border-red-800 px-2 py-0.5 rounded font-bold">
              5G NSA
            </span>
          </div>
          <div className="space-y-1.5 text-xs text-slate-300">
            <div className="flex justify-between">
              <span className="text-slate-400">5G Mode:</span>
              <span className="font-mono text-blue-400 font-bold">Non-Standalone (NSA)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">5G Bands:</span>
              <span className="font-mono text-white">n78 (3.5G), n258 (26G)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">2G Legacy:</span>
              <span className="font-mono text-slate-400">900 MHz (Voice fallback)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Coverage:</span>
              <span className="font-mono text-emerald-400">95% Population</span>
            </div>
          </div>
        </div>

        {/* Vi */}
        <div className="p-4 bg-slate-950/80 border border-amber-900/40 rounded-2xl space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-amber-400 text-sm">Vodafone Idea (Vi)</span>
            <span className="text-[10px] bg-amber-950 text-amber-300 border border-amber-800 px-2 py-0.5 rounded font-bold">
              4G+ / 5G Trial
            </span>
          </div>
          <div className="space-y-1.5 text-xs text-slate-300">
            <div className="flex justify-between">
              <span className="text-slate-400">5G Mode:</span>
              <span className="font-mono text-amber-400 font-bold">NSA Rollout</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">4G Bands:</span>
              <span className="font-mono text-white">B1, B3, B8, B40, B41</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">2G Legacy:</span>
              <span className="font-mono text-emerald-400">900/1800 MHz (Active)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Coverage:</span>
              <span className="font-mono text-amber-400">82% Metro</span>
            </div>
          </div>
        </div>

        {/* BSNL */}
        <div className="p-4 bg-slate-950/80 border border-emerald-900/40 rounded-2xl space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-emerald-400 text-sm">BSNL (Govt)</span>
            <span className="text-[10px] bg-emerald-950 text-emerald-300 border border-emerald-800 px-2 py-0.5 rounded font-bold">
              4G / 2G Focus
            </span>
          </div>
          <div className="space-y-1.5 text-xs text-slate-300">
            <div className="flex justify-between">
              <span className="text-slate-400">5G Mode:</span>
              <span className="font-mono text-slate-500 font-bold">5G Ready Core (TCS)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">4G Bands:</span>
              <span className="font-mono text-white">B1 (2100), B41 (2500)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">2G Legacy:</span>
              <span className="font-mono text-emerald-400">900 MHz Wide Rural</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Coverage:</span>
              <span className="font-mono text-slate-300">National Rural</span>
            </div>
          </div>
        </div>
      </div>

      {/* dBm Signal Strength Reference Guide */}
      <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-2xl space-y-3">
        <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
          <Activity className="w-3.5 h-3.5 text-indigo-400" />
          <span>Mobile Signal Strength (dBm) Engineering Scale</span>
        </h4>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-2 text-xs">
          <div className="p-2.5 bg-emerald-950/40 border border-emerald-800/40 rounded-xl">
            <span className="text-emerald-400 font-bold block">&gt;= -75 dBm</span>
            <span className="text-slate-200 font-semibold text-[11px]">Excellent (4-5 bars)</span>
            <p className="text-[10px] text-slate-400 mt-1">Direct line of sight to tower. Ultra 4K streaming, 200+ Mbps.</p>
          </div>
          <div className="p-2.5 bg-blue-950/40 border border-blue-800/40 rounded-xl">
            <span className="text-blue-400 font-bold block">-76 to -88 dBm</span>
            <span className="text-slate-200 font-semibold text-[11px]">Good (3-4 bars)</span>
            <p className="text-[10px] text-slate-400 mt-1">Strong indoor reception. Flawless 5G video calls & fast downloads.</p>
          </div>
          <div className="p-2.5 bg-amber-950/40 border border-amber-800/40 rounded-xl">
            <span className="text-amber-400 font-bold block">-89 to -98 dBm</span>
            <span className="text-slate-200 font-semibold text-[11px]">Fair (2-3 bars)</span>
            <p className="text-[10px] text-slate-400 mt-1">Standard suburban coverage. Web browsing smooth, occasional speed dip.</p>
          </div>
          <div className="p-2.5 bg-orange-950/40 border border-orange-800/40 rounded-xl">
            <span className="text-orange-400 font-bold block">-99 to -108 dBm</span>
            <span className="text-slate-200 font-semibold text-[11px]">Weak (1-2 bars)</span>
            <p className="text-[10px] text-slate-400 mt-1">Cell edge or thick concrete walls. May drop from 5G to 4G/2G.</p>
          </div>
          <div className="p-2.5 bg-red-950/40 border border-red-800/40 rounded-xl">
            <span className="text-red-400 font-bold block">&lt; -108 dBm</span>
            <span className="text-slate-200 font-semibold text-[11px]">Very Poor / Deadzone</span>
            <p className="text-[10px] text-slate-400 mt-1">High packet loss. Handover to 2G GSM voice or emergency only.</p>
          </div>
        </div>
      </div>
    </div>
  );
};
