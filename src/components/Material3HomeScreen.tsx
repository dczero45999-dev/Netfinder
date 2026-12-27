import React from 'react';
import {
  MapPin,
  Zap,
  Signal,
  Gauge,
  Upload,
  RefreshCw,
  Smartphone,
  Radio,
  CheckCircle2,
  XCircle,
  Award,
  ChevronRight,
  TrendingUp,
  Wifi,
  Layers,
  ArrowDown,
  ArrowUp,
  Clock,
  Compass,
} from 'lucide-react';
import { OperatorAreaStats, getSignalQuality, SignalQualityBadge } from '../utils/networkLogic';
import { PRESET_LOCATIONS } from '../utils/locationService';

interface Material3HomeScreenProps {
  areaKey: string;
  locationName: string;
  latitude: number;
  longitude: number;
  deviceModel: string;
  is5GAvailableHere: boolean;
  has4GAvailableHere?: boolean;
  has2GAvailableHere?: boolean;
  totalReportCount?: number;
  rankedOperators: OperatorAreaStats[];
  currentSimOperator: string;
  currentNetworkType: string;
  currentDbm: number;
  onOpenScanModal: () => void;
  onOpenSpeedTest?: () => void;
  onRefreshLocation: () => void;
  onSelectPresetLocation: (name: string, lat: number, lng: number, key: string) => void;
  isLoading?: boolean;
}

export const Material3HomeScreen: React.FC<Material3HomeScreenProps> = ({
  areaKey,
  locationName,
  latitude,
  longitude,
  deviceModel,
  is5GAvailableHere,
  has4GAvailableHere = true,
  has2GAvailableHere = true,
  totalReportCount = 345,
  rankedOperators,
  currentSimOperator,
  currentNetworkType,
  currentDbm,
  onOpenScanModal,
  onOpenSpeedTest,
  onRefreshLocation,
  onSelectPresetLocation,
  isLoading = false,
}) => {
  const currentQuality = getSignalQuality(currentDbm);

  return (
    <div className="flex flex-col h-full bg-[#141218] text-[#E6E1E5] font-sans overflow-y-auto">
      {/* Material 3 Top App Bar */}
      <div className="sticky top-0 z-20 flex items-center justify-between px-5 py-3.5 bg-[#211F26] border-b border-[#36343B] shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-full bg-[#D0BCFF]/15 border border-[#D0BCFF]/30 flex items-center justify-center text-[#D0BCFF]">
            <Radio className="w-5 h-5 text-[#D0BCFF]" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-white flex items-center gap-1.5">
              NetFinder
              <span className="text-[10px] bg-[#381E72] text-[#EADDFF] px-2 py-0.5 rounded-full font-mono font-medium">
                M3 Auto-Scan
              </span>
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onRefreshLocation}
            disabled={isLoading}
            className="p-2 rounded-full text-[#CAC4D0] hover:text-white hover:bg-[#49454F]/40 transition-colors"
            title="Refresh location and coverage"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-[#D0BCFF]' : ''}`} />
          </button>
        </div>
      </div>

      {/* Main Scroll Content */}
      <div className="p-4 space-y-4 pb-28">
        {/* City / GPS Preset Selector */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none text-xs">
          <span className="text-[11px] font-semibold text-[#938F99] shrink-0 uppercase tracking-wider pl-1">
            Area:
          </span>
          {PRESET_LOCATIONS.map((loc) => {
            const isSelected = areaKey === loc.areaKey || locationName.includes(loc.name.split(' ')[0]);
            return (
              <button
                key={loc.areaKey}
                onClick={() => onSelectPresetLocation(loc.name, loc.lat, loc.lng, loc.areaKey)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                  isSelected
                    ? 'bg-[#EADDFF] text-[#21005D] font-bold shadow-sm'
                    : 'bg-[#2B2930] text-[#CAC4D0] hover:bg-[#36343B]'
                }`}
              >
                {loc.name.split(' ')[0]}
              </button>
            );
          })}
        </div>

        {/* Feature 1 & 2: Accurate Location & Device Hardware Card */}
        <div className="bg-[#2B2930] border border-[#49454F]/50 rounded-[24px] p-5 shadow-md space-y-3.5">
          {/* Location Header with Reverse Geocoded Name */}
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#D0BCFF] shrink-0" />
                <h2 className="text-sm font-bold text-white tracking-tight line-clamp-1">
                  {locationName}
                </h2>
              </div>
              <p className="text-xs text-[#CAC4D0] font-mono pl-6">
                areaKey: <span className="font-bold text-[#D0BCFF]">{areaKey}</span> ({latitude.toFixed(3)}°, {longitude.toFixed(3)}°)
              </p>
            </div>

            {/* Top-level "5G Available Here" Badge */}
            {is5GAvailableHere ? (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#143E2C] text-[#A7F3D0] border border-[#059669]/40 shadow-sm shrink-0">
                <Zap className="w-3.5 h-3.5 fill-current text-[#34D399]" />
                <span className="text-xs font-bold tracking-tight">
                  5G Available Here
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#3E2B14] text-[#FDE68A] border border-[#D97706]/40 shadow-sm shrink-0">
                <Radio className="w-3.5 h-3.5 text-[#F59E0B]" />
                <span className="text-xs font-bold tracking-tight">
                  4G Only Area
                </span>
              </div>
            )}
          </div>

          {/* Location Refresh Action & Verification Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#49454F]/30 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-[#938F99]">Coverage:</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  is5GAvailableHere
                    ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                    : 'bg-zinc-800 text-zinc-500 border-zinc-700'
                }`}
              >
                5G {is5GAvailableHere ? '✅' : '✕'}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  has4GAvailableHere
                    ? 'bg-blue-950 text-blue-300 border-blue-800'
                    : 'bg-zinc-800 text-zinc-500 border-zinc-700'
                }`}
              >
                4G {has4GAvailableHere ? '✅' : '✕'}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  has2GAvailableHere
                    ? 'bg-amber-950 text-amber-300 border-amber-800'
                    : 'bg-zinc-800 text-zinc-500 border-zinc-700'
                }`}
              >
                2G {has2GAvailableHere ? '✅' : '✕'}
              </span>
            </div>

            <button
              onClick={onRefreshLocation}
              disabled={isLoading}
              className="inline-flex items-center gap-1 text-[11px] text-[#D0BCFF] hover:text-white font-semibold transition-colors"
            >
              <Compass className="w-3 h-3 text-[#D0BCFF]" />
              <span>Refresh GPS Fix</span>
            </button>
          </div>

          {/* Automatic Hardware Model & Live Telephony Card */}
          <div className="flex items-center justify-between bg-[#211F26] p-3 rounded-2xl border border-[#36343B]">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-[#49454F]/50 flex items-center justify-center text-[#D0BCFF]">
                <Smartphone className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-white">
                  Hardware: <span className="text-[#D0BCFF] font-bold">{deviceModel}</span>
                </p>
                <p className="text-[11px] text-[#CAC4D0]">
                  SIM 1: {currentSimOperator} ({currentNetworkType}) • {currentDbm} dBm ({currentQuality.label})
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {onOpenSpeedTest && (
                <button
                  onClick={onOpenSpeedTest}
                  className="inline-flex items-center gap-1 text-[11px] font-bold bg-[#381E72] hover:bg-[#4F378B] text-[#EADDFF] px-2.5 py-1 rounded-full border border-[#D0BCFF]/30 transition-all cursor-pointer shadow-sm"
                  title="Run Speed Test"
                >
                  <Gauge className="w-3 h-3 text-[#34D399]" />
                  <span>Speed Test</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Feature 4: Location-Based Network Strength & Operator Ranking Dashboard */}
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-[#D0BCFF]" />
            <h3 className="text-sm font-bold text-white tracking-tight">
              Best SIM Operators in {areaKey}
            </h3>
          </div>
          <span className="text-[11px] text-[#938F99]">
            {totalReportCount} crowdsourced scans
          </span>
        </div>

        {/* Ranked Operator Cards with Quality Badges (Excellent / Good / Fair / Poor) & 5G/4G/2G Pills */}
        <div className="space-y-3">
          {rankedOperators.map((op) => {
            const isJio = op.operator.toLowerCase() === 'jio';
            const isAirtel = op.operator.toLowerCase() === 'airtel';
            const isVi = op.operator.toLowerCase() === 'vi';

            const brandBadge = isJio
              ? 'bg-blue-600/20 text-blue-300 border-blue-500/30'
              : isAirtel
              ? 'bg-red-600/20 text-red-300 border-red-500/30'
              : isVi
              ? 'bg-amber-600/20 text-amber-300 border-amber-500/30'
              : 'bg-emerald-600/20 text-emerald-300 border-emerald-500/30';

            const rankMedal =
              op.rank === 1
                ? 'bg-amber-400 text-slate-950 font-black'
                : op.rank === 2
                ? 'bg-slate-300 text-slate-950 font-bold'
                : op.rank === 3
                ? 'bg-amber-600 text-white font-bold'
                : 'bg-[#49454F] text-[#CAC4D0] font-semibold';

            const quality = op.qualityBadge || getSignalQuality(op.overallAvgDbm);

            return (
              <div
                key={op.operator}
                className="bg-[#211F26] border border-[#36343B] hover:border-[#49454F] rounded-[20px] p-4 shadow-sm transition-all hover:shadow-md space-y-3"
              >
                {/* Header: Rank, Operator Name, Quality Badge, 5G/4G/2G Pills */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs shadow-sm ${rankMedal}`}
                    >
                      #{op.rank}
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-base font-bold text-white tracking-tight">
                          {op.operator}
                        </span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${brandBadge}`}>
                          {isJio ? 'True 5G' : isAirtel ? '5G Plus' : isVi ? 'Vi GigaNet' : 'BSNL Bharat'}
                        </span>
                        {/* Dedicated Signal Quality Badge: Excellent / Good / Fair / Poor */}
                        <span
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
                          style={{
                            color: quality.color,
                            backgroundColor: quality.bgColor,
                            borderColor: quality.borderColor,
                          }}
                        >
                          {quality.label} Signal
                        </span>
                      </div>
                      <p className="text-[11px] text-[#938F99]">
                        {op.reportCount} scans in cluster • {op.avgPingMs || 22} ms ping
                      </p>
                    </div>
                  </div>

                  {/* Dedicated 5G, 4G, and 2G Availability Pills */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    {/* 5G Pill */}
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold border flex items-center gap-1 ${
                        op.has5G
                          ? 'bg-[#143E2C] text-[#34D399] border-[#059669]/50'
                          : 'bg-[#2B2930] text-[#938F99] border-[#49454F]'
                      }`}
                    >
                      <Zap className={`w-3 h-3 ${op.has5G ? 'fill-current' : 'opacity-40'}`} />
                      {op.has5G ? '5G ✅' : '4G Only'}
                    </span>

                    {/* 4G Pill */}
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                        op.has4G
                          ? 'bg-blue-950/80 text-blue-300 border-blue-800'
                          : 'bg-zinc-800 text-zinc-500 border-zinc-700'
                      }`}
                    >
                      4G {op.has4G ? '✅' : '✕'}
                    </span>

                    {/* 2G Pill */}
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                        op.has2G
                          ? 'bg-amber-950/80 text-amber-300 border-amber-800'
                          : 'bg-zinc-800 text-zinc-500 border-zinc-700'
                      }`}
                    >
                      2G {op.has2G ? '✅' : '✕'}
                    </span>
                  </div>
                </div>

                {/* Metrics Grid: Aggregated Signal dBm & Speeds from area_summaries */}
                <div className="grid grid-cols-3 gap-2 bg-[#2B2930]/70 p-3 rounded-[16px] border border-[#49454F]/40 text-center font-mono">
                  {/* Aggregated Signal Strength */}
                  <div className="space-y-0.5 font-sans">
                    <span className="text-[10px] font-medium text-[#CAC4D0] block">
                      Signal Strength
                    </span>
                    <span
                      className="text-sm font-bold font-mono block"
                      style={{ color: quality.color }}
                    >
                      {op.overallAvgDbm} dBm
                    </span>
                    <div className="flex items-center justify-center gap-0.5 pt-0.5">
                      {[1, 2, 3, 4].map((bar) => (
                        <div
                          key={bar}
                          className="w-1.5 rounded-full"
                          style={{
                            height: `${bar * 3.5}px`,
                            backgroundColor: bar <= quality.bars ? quality.color : '#49454F',
                          }}
                        />
                      ))}
                      <span className="text-[9px] text-[#938F99] pl-1 font-sans">
                        {quality.label}
                      </span>
                    </div>
                  </div>

                  {/* Avg Download Speed */}
                  <div className="space-y-0.5 border-x border-[#49454F]/40 px-1 font-sans">
                    <span className="text-[10px] font-medium text-[#CAC4D0] block flex items-center justify-center gap-1">
                      <ArrowDown className="w-2.5 h-2.5 text-emerald-400" /> Avg Download
                    </span>
                    <span className="text-sm font-bold font-mono text-[#D0BCFF] block">
                      {op.avgDownloadMbps || op.overallAvgSpeedMbps} <span className="text-[10px]">Mbps</span>
                    </span>
                    <span className="text-[9px] text-[#938F99] flex items-center justify-center gap-1">
                      <ArrowUp className="w-2 h-2 text-indigo-400" /> {op.avgUploadMbps || 45} Mbps up
                    </span>
                  </div>

                  {/* NetScore */}
                  <div className="space-y-0.5 font-sans">
                    <span className="text-[10px] font-medium text-[#CAC4D0] block">
                      NetScore
                    </span>
                    <span className="text-sm font-bold text-white block font-mono">
                      {op.score ?? 85}<span className="text-[10px] text-[#938F99]">/100</span>
                    </span>
                    <span className="text-[9px] text-[#34D399] font-medium">
                      {(op.score ?? 85) >= 80 ? 'Top Pick' : (op.score ?? 85) >= 60 ? 'Standard' : 'Weak'}
                    </span>
                  </div>
                </div>

                {/* Per-generation sub-breakdown (5G / 4G / 2G speeds and dBm) */}
                <div className="flex flex-wrap items-center justify-between text-[11px] text-[#CAC4D0] bg-[#1C1B1F] px-3 py-1.5 rounded-xl border border-[#36343B]">
                  <span className="text-[#938F99] text-[10px]">Tower Generations:</span>
                  <div className="flex items-center gap-3 font-mono text-[10px]">
                    {op.networkTypes['5G'] && (
                      <span className="text-emerald-400">
                        5G: {op.networkTypes['5G'].avgDbm}dBm ({op.networkTypes['5G'].avgDownloadMbps || op.networkTypes['5G'].avgSpeedMbps}M)
                      </span>
                    )}
                    {op.networkTypes['4G'] && (
                      <span className="text-blue-400">
                        4G: {op.networkTypes['4G'].avgDbm}dBm ({op.networkTypes['4G'].avgDownloadMbps || op.networkTypes['4G'].avgSpeedMbps}M)
                      </span>
                    )}
                    {op.networkTypes['2G'] && (
                      <span className="text-amber-400">
                        2G: {op.networkTypes['2G'].avgDbm}dBm (GSM)
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Material 3 Bottom Bar with 1-Tap "Scan & Share My Signal" Button */}
      <div className="sticky bottom-0 left-0 right-0 p-3 bg-[#141218]/95 backdrop-blur-md border-t border-[#36343B] flex items-center justify-center z-30 shrink-0">
        <button
          onClick={onOpenScanModal}
          className="w-full py-3.5 px-6 rounded-full bg-[#6750A4] hover:bg-[#7F67BE] active:scale-[0.98] text-white font-bold text-sm tracking-tight flex items-center justify-center gap-2.5 shadow-lg shadow-[#6750A4]/30 transition-all cursor-pointer"
        >
          <Upload className="w-4 h-4" />
          <span>Scan & Share My Signal (1-Tap Auto-Scan)</span>
        </button>
      </div>
    </div>
  );
};
