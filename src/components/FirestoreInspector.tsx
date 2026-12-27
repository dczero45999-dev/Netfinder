import React, { useState, useEffect } from 'react';
import {
  Database,
  CloudCheck,
  RefreshCw,
  Table,
  Layers,
  CheckCircle2,
  AlertCircle,
  FileText,
  Clock,
  MapPin,
  Flame,
} from 'lucide-react';
import { getAreaSummary } from '../firebase/service';
import { AreaSummaryDocument } from '../utils/networkLogic';
import { testConnection } from '../firebase/config';

interface FirestoreInspectorProps {
  currentAreaKey: string;
}

export const FirestoreInspector: React.FC<FirestoreInspectorProps> = ({ currentAreaKey }) => {
  const [summary, setSummary] = useState<AreaSummaryDocument | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeCollection, setActiveCollection] = useState<'area_summaries' | 'signal_reports'>('area_summaries');
  const [localReports, setLocalReports] = useState<unknown[]>([]);

  const loadData = async () => {
    setLoading(true);
    try {
      await testConnection();
      const item = await getAreaSummary(currentAreaKey);
      setSummary(item);

      const reportsCached = localStorage.getItem('netfinder_signal_reports_batch_v2') ||
                            localStorage.getItem('netfinder_signal_reports_v1');
      if (reportsCached) {
        setLocalReports(JSON.parse(reportsCached));
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [currentAreaKey]);

  const operatorsList = summary?.operators ? Object.values(summary.operators) : [];

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              Firebase Firestore Live Inspector
              <span className="text-[10px] bg-amber-950 text-amber-400 border border-amber-800 px-2 py-0.5 rounded-full font-mono">
                bold-charger-2c43l
              </span>
            </h3>
            <p className="text-xs text-slate-400">
              Document /area_summaries/{currentAreaKey} tracking 5G, 4G, and 2G per operator
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-3 py-1 bg-slate-800/80 rounded-xl border border-slate-700 text-xs">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-slate-300 font-mono text-[11px]">Database: ai-studio-b378046e</span>
          </div>

          <button
            onClick={loadData}
            disabled={loading}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Collection Switcher */}
      <div className="flex gap-2">
        <button
          onClick={() => setActiveCollection('area_summaries')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeCollection === 'area_summaries'
              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
              : 'bg-slate-800/40 text-slate-400 border border-slate-800 hover:bg-slate-800'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          Document /area_summaries/{currentAreaKey}
        </button>
        <button
          onClick={() => setActiveCollection('signal_reports')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeCollection === 'signal_reports'
              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
              : 'bg-slate-800/40 text-slate-400 border border-slate-800 hover:bg-slate-800'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          Collection /signal_reports ({localReports.length} auto-scans)
        </button>
      </div>

      {activeCollection === 'area_summaries' ? (
        <div className="space-y-4">
          {/* Top-level Document Summary Card */}
          <div className="p-4 bg-slate-950 border border-slate-800 rounded-2xl flex flex-wrap items-center justify-between gap-4 font-mono text-xs">
            <div>
              <span className="text-slate-500">Document Key: </span>
              <span className="text-amber-400 font-bold">{currentAreaKey}</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-slate-400">Total Scans: <b className="text-white">{summary?.totalReportCount ?? 0}</b></span>
              <span className="text-emerald-400">has5G: <b>{String(summary?.has5G)}</b></span>
              <span className="text-blue-400">has4G: <b>{String(summary?.has4G)}</b></span>
              <span className="text-amber-400">has2G: <b>{String(summary?.has2G)}</b></span>
            </div>
          </div>

          {/* Nested Operators Breakdown Table */}
          <div className="overflow-x-auto border border-slate-800 rounded-2xl">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-slate-950 text-slate-400 uppercase tracking-wider text-[11px] border-b border-slate-800">
                <tr>
                  <th className="p-3">Operator</th>
                  <th className="p-3">Overall dBm</th>
                  <th className="p-3">Overall Speed</th>
                  <th className="p-3">5G Cell Status</th>
                  <th className="p-3">4G LTE Status</th>
                  <th className="p-3">2G GSM Status</th>
                  <th className="p-3">Scans</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 bg-slate-900/40">
                {operatorsList.map((op) => (
                  <tr key={op.operator} className="hover:bg-slate-800/40">
                    <td className="p-3 text-white font-sans font-bold">{op.operator}</td>
                    <td className="p-3">
                      <span className={`font-bold ${op.overallAvgDbm >= -85 ? 'text-emerald-400' : 'text-amber-400'}`}>
                        {op.overallAvgDbm} dBm
                      </span>
                    </td>
                    <td className="p-3 text-indigo-400 font-bold">{(op.avgDownloadMbps || op.overallAvgSpeedMbps || 0).toFixed(1)} Mbps</td>
                    <td className="p-3">
                      {op.has5G ? (
                        <span className="text-emerald-400 font-semibold">
                          ✅ {op.networkTypes['5G']?.avgDbm} dBm ({(op.networkTypes['5G']?.avgDownloadMbps || op.networkTypes['5G']?.avgSpeedMbps || 0).toFixed(1)}M)
                        </span>
                      ) : (
                        <span className="text-slate-500">✕ None</span>
                      )}
                    </td>
                    <td className="p-3">
                      {op.has4G ? (
                        <span className="text-blue-400 font-semibold">
                          ✅ {op.networkTypes['4G']?.avgDbm} dBm ({(op.networkTypes['4G']?.avgDownloadMbps || op.networkTypes['4G']?.avgSpeedMbps || 0).toFixed(1)}M)
                        </span>
                      ) : (
                        <span className="text-slate-500">✕ None</span>
                      )}
                    </td>
                    <td className="p-3">
                      {op.has2G ? (
                        <span className="text-amber-400 font-semibold">
                          ✅ {op.networkTypes['2G']?.avgDbm} dBm
                        </span>
                      ) : (
                        <span className="text-slate-500">✕ None</span>
                      )}
                    </td>
                    <td className="p-3 text-slate-300">{op.reportCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {localReports.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs border border-dashed border-slate-800 rounded-2xl">
              No recent scans yet. Click "Scan & Share My Signal" to auto-detect and upload!
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {localReports.slice(0, 9).map((rep: any, idx) => (
                <div
                  key={rep.id || idx}
                  className="p-4 bg-slate-950 border border-slate-800 rounded-2xl text-xs font-mono space-y-1.5"
                >
                  <div className="flex justify-between items-center">
                    <span className="text-amber-400 font-bold font-sans">{rep.operator}</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      rep.networkType === '5G' ? 'bg-emerald-950 text-emerald-400' :
                      rep.networkType === '4G' ? 'bg-blue-950 text-blue-400' : 'bg-amber-950 text-amber-400'
                    }`}>
                      {rep.networkType}
                    </span>
                  </div>
                  <div className="text-slate-300 space-y-0.5">
                    <div>Signal: <b className="text-emerald-400">{rep.dbm ?? rep.signalDbm} dBm</b></div>
                    <div>Speed: <b className="text-indigo-400">{rep.downloadMbps ?? rep.speedMbps} Mbps</b> <span className="text-[10px] text-slate-500">({rep.uploadMbps ?? 15} up, {rep.pingMs ?? 20}ms)</span></div>
                    {rep.deviceModel && <div className="text-slate-400 text-[10px]">Device: <b className="text-white">{rep.deviceModel}</b></div>}
                    <div className="text-slate-500 text-[10px]">Cluster: {rep.areaKey} {rep.locationName ? `• ${rep.locationName}` : ''}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
