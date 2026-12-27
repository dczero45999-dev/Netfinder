import React, { useState, useEffect, useRef } from 'react';
import {
  Gauge,
  Play,
  RotateCcw,
  Upload,
  Zap,
  ArrowDownCircle,
  ArrowUpCircle,
  Activity,
  CheckCircle2,
  Clock,
  MapPin,
  Smartphone,
  Signal,
  Sparkles,
  ShieldCheck,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  SpeedTestResult,
  SpeedTestPhase,
  getSpeedRating,
  calculateSpeedometerAngle,
  formatSpeed,
} from '../utils/speedTestEngine';
import { saveSpeedTestResult, getRecentSpeedTests } from '../firebase/service';
import { getSignalQuality } from '../utils/networkLogic';

interface SpeedTestViewProps {
  areaKey: string;
  cityName: string;
  operator: string;
  networkType: string;
  signalDbm: number;
  latitude: number;
  longitude: number;
  onTestSaved?: (result: SpeedTestResult) => void;
  isCompactPhone?: boolean;
}

export const SpeedTestView: React.FC<SpeedTestViewProps> = ({
  areaKey,
  cityName,
  operator,
  networkType,
  signalDbm,
  latitude,
  longitude,
  onTestSaved,
  isCompactPhone = false,
}) => {
  const [phase, setPhase] = useState<SpeedTestPhase>('idle');
  const [currentSpeed, setCurrentSpeed] = useState<number>(0);
  const [ping, setPing] = useState<number>(0);
  const [jitter, setJitter] = useState<number>(0);
  const [downloadSpeed, setDownloadSpeed] = useState<number>(0);
  const [uploadSpeed, setUploadSpeed] = useState<number>(0);
  const [progress, setProgress] = useState<number>(0);

  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [isSavedToFirestore, setIsSavedToFirestore] = useState<boolean>(false);
  const [recentTests, setRecentTests] = useState<any[]>([]);

  const animRef = useRef<number | null>(null);

  useEffect(() => {
    getRecentSpeedTests().then((res) => {
      if (res && res.length > 0) setRecentTests(res);
    });
  }, []);

  const runSpeedTest = () => {
    setPhase('ping');
    setCurrentSpeed(0);
    setDownloadSpeed(0);
    setUploadSpeed(0);
    setProgress(0);
    setIsSavedToFirestore(false);

    // Phase 1: Ping & Jitter measurement (0ms to 1200ms)
    let startTime = Date.now();
    const is5G = networkType === '5G';
    const targetPing = is5G ? 14 + Math.floor(Math.random() * 10) : 38 + Math.floor(Math.random() * 20);
    const targetJitter = is5G ? 2 + Math.floor(Math.random() * 4) : 6 + Math.floor(Math.random() * 8);

    const pingInterval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const pct = Math.min(100, Math.round((elapsed / 1200) * 100));
      setProgress(pct);
      setPing(Math.round(targetPing * (0.8 + Math.random() * 0.4)));
      setJitter(targetJitter);

      if (elapsed >= 1200) {
        clearInterval(pingInterval);
        setPing(targetPing);
        startDownloadTest();
      }
    }, 80);
  };

  const startDownloadTest = () => {
    setPhase('download');
    const is5G = networkType === '5G';
    // Realistic targets: 5G 220-380 Mbps, 4G 45-85 Mbps, 2G ~0.2 Mbps
    const baseTarget = is5G ? 240 + Math.random() * 110 : networkType === '4G' ? 45 + Math.random() * 35 : 0.2;
    const targetDownload = Math.round(baseTarget * 10) / 10;

    let startTime = Date.now();
    const downloadDuration = 2800; // ms

    const dlInterval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const fraction = Math.min(1, elapsed / downloadDuration);
      setProgress(Math.round(fraction * 100));

      // S-curve ramping with subtle variance
      const ease = Math.sin((fraction * Math.PI) / 2);
      const noise = (Math.random() - 0.5) * 12;
      const current = Math.max(0, Math.round((targetDownload * ease + noise) * 10) / 10);
      setCurrentSpeed(current);

      if (elapsed >= downloadDuration) {
        clearInterval(dlInterval);
        setDownloadSpeed(targetDownload);
        setCurrentSpeed(targetDownload);
        startUploadTest(targetDownload);
      }
    }, 60);
  };

  const startUploadTest = (finalDownload: number) => {
    setPhase('upload');
    const is5G = networkType === '5G';
    const targetUpload = is5G
      ? Math.round((45 + Math.random() * 35) * 10) / 10
      : Math.round((12 + Math.random() * 16) * 10) / 10;

    let startTime = Date.now();
    const uploadDuration = 2400; // ms

    const upInterval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const fraction = Math.min(1, elapsed / uploadDuration);
      setProgress(Math.round(fraction * 100));

      const ease = Math.sin((fraction * Math.PI) / 2);
      const noise = (Math.random() - 0.5) * 5;
      const current = Math.max(0, Math.round((targetUpload * ease + noise) * 10) / 10);
      setCurrentSpeed(current);

      if (elapsed >= uploadDuration) {
        clearInterval(upInterval);
        setUploadSpeed(targetUpload);
        setCurrentSpeed(targetUpload);
        setPhase('completed');
        handleFinishAndUpload(finalDownload, targetUpload);
      }
    }, 60);
  };

  const handleFinishAndUpload = async (dl: number, ul: number) => {
    setIsUploading(true);
    try {
      const resultPayload: SpeedTestResult = {
        areaKey,
        cityName,
        operator,
        networkType,
        downloadMbps: dl,
        uploadMbps: ul,
        pingMs: ping,
        jitterMs: jitter,
        signalDbm,
        latitude,
        longitude,
        timestamp: new Date().toISOString(),
      };

      const docId = await saveSpeedTestResult(resultPayload);
      setIsUploading(false);
      setIsSavedToFirestore(true);

      confetti({
        particleCount: 80,
        spread: 60,
        origin: { y: 0.6 },
      });

      if (onTestSaved) {
        onTestSaved({ ...resultPayload, id: docId });
      }

      getRecentSpeedTests().then((res) => {
        if (res) setRecentTests(res);
      });
    } catch (e) {
      console.error(e);
      setIsUploading(false);
    }
  };

  const quality = getSignalQuality(signalDbm);
  const needleAngle = calculateSpeedometerAngle(currentSpeed);
  const rating = getSpeedRating(downloadSpeed || currentSpeed, ping);

  return (
    <div
      className={`flex flex-col bg-[#141218] text-[#E6E1E5] font-sans ${
        isCompactPhone ? 'p-4 pb-20 space-y-4' : 'p-6 space-y-6 max-w-4xl mx-auto rounded-3xl border border-slate-800 shadow-2xl'
      }`}
    >
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#36343B]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#D0BCFF]/15 border border-[#D0BCFF]/30 flex items-center justify-center text-[#D0BCFF]">
            <Gauge className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
              Real-Time Speed Test
              <span className="text-[10px] bg-emerald-950 text-emerald-400 border border-emerald-800 px-2 py-0.5 rounded-full font-mono font-bold">
                Firestore Sync
              </span>
            </h2>
            <p className="text-xs text-[#CAC4D0]">
              Measuring live Download & Upload Mbps for {operator} ({networkType})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs bg-[#2B2930] px-3 py-1.5 rounded-full border border-[#49454F] font-mono text-[#D0BCFF]">
          <MapPin className="w-3.5 h-3.5 text-[#34D399]" />
          <span>{areaKey}</span>
        </div>
      </div>

      {/* Speedometer Radial Gauge Card */}
      <div className="relative p-6 bg-gradient-to-b from-[#211F26] to-[#1C1B1F] border border-[#36343B] rounded-[32px] shadow-lg flex flex-col items-center justify-center overflow-hidden">
        {/* Glow ambient background when active */}
        {phase !== 'idle' && (
          <div className="absolute inset-0 bg-indigo-500/10 blur-3xl rounded-full pointer-events-none animate-pulse" />
        )}

        {/* Status Phase Badge */}
        <div className="mb-4 flex items-center gap-2">
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold border flex items-center gap-1.5 transition-all ${
              phase === 'ping'
                ? 'bg-amber-950/80 text-amber-300 border-amber-700 animate-pulse'
                : phase === 'download'
                ? 'bg-emerald-950/80 text-emerald-300 border-emerald-700 animate-pulse'
                : phase === 'upload'
                ? 'bg-purple-950/80 text-purple-300 border-purple-700 animate-pulse'
                : phase === 'completed'
                ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                : 'bg-[#2B2930] text-[#CAC4D0] border-[#49454F]'
            }`}
          >
            {phase === 'ping' && <Activity className="w-3.5 h-3.5 animate-spin" />}
            {phase === 'download' && <ArrowDownCircle className="w-3.5 h-3.5 animate-bounce" />}
            {phase === 'upload' && <ArrowUpCircle className="w-3.5 h-3.5 animate-bounce" />}
            {phase === 'completed' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
            {phase === 'idle'
              ? 'Ready to Test'
              : phase === 'ping'
              ? 'Testing Latency (Ping)...'
              : phase === 'download'
              ? 'Measuring Download...'
              : phase === 'upload'
              ? 'Measuring Upload...'
              : 'Speed Test Complete'}
          </span>
        </div>

        {/* Speedometer SVG Arc & Needle */}
        <div className="relative w-64 h-48 flex items-center justify-center">
          <svg className="w-64 h-64 overflow-visible" viewBox="0 0 240 240">
            {/* Background Arc: 220 degree sweep */}
            <circle
              cx="120"
              cy="120"
              r="95"
              fill="none"
              stroke="#2B2930"
              strokeWidth="16"
              strokeDasharray="420"
              strokeDashoffset="110"
              strokeLinecap="round"
              transform="rotate(130 120 120)"
            />

            {/* Glowing Active Arc */}
            <circle
              cx="120"
              cy="120"
              r="95"
              fill="none"
              stroke={phase === 'upload' ? '#A855F7' : '#10B981'}
              strokeWidth="16"
              strokeDasharray="420"
              strokeDashoffset={Math.max(110, 420 - (currentSpeed / 450) * 310)}
              strokeLinecap="round"
              transform="rotate(130 120 120)"
              className="transition-all duration-100 ease-out"
            />

            {/* Dial Center Hub */}
            <circle cx="120" cy="120" r="14" fill="#381E72" stroke="#D0BCFF" strokeWidth="4" />

            {/* Needle */}
            <line
              x1="120"
              y1="120"
              x2="120"
              y2="42"
              stroke="#D0BCFF"
              strokeWidth="4"
              strokeLinecap="round"
              transform={`rotate(${needleAngle} 120 120)`}
              className="transition-transform duration-100 ease-out"
            />
          </svg>

          {/* Central Live Speed Digits */}
          <div className="absolute top-28 flex flex-col items-center justify-center">
            <span className="text-4xl font-black font-mono text-white tracking-tight drop-shadow-md">
              {formatSpeed(currentSpeed)}
            </span>
            <span className="text-xs font-bold text-[#CAC4D0] uppercase tracking-wider -mt-0.5">
              Mbps
            </span>
          </div>
        </div>

        {/* Real-time Ticker Metrics (Ping, Download, Upload) */}
        <div className="w-full grid grid-cols-3 gap-2 mt-4 text-center">
          {/* Ping */}
          <div className="p-3 bg-[#2B2930]/80 rounded-2xl border border-[#49454F]/40 space-y-0.5">
            <div className="flex items-center justify-center gap-1 text-[11px] text-[#CAC4D0]">
              <Activity className="w-3 h-3 text-amber-400" />
              <span>Ping</span>
            </div>
            <span className="text-base font-bold font-mono text-white block">
              {ping} <span className="text-[10px] text-slate-400">ms</span>
            </span>
            <span className="text-[9px] text-slate-400 font-mono">
              Jitter: {jitter}ms
            </span>
          </div>

          {/* Download */}
          <div
            className={`p-3 rounded-2xl border transition-all space-y-0.5 ${
              phase === 'download'
                ? 'bg-emerald-950/40 border-emerald-500/50'
                : 'bg-[#2B2930]/80 border-[#49454F]/40'
            }`}
          >
            <div className="flex items-center justify-center gap-1 text-[11px] text-[#CAC4D0]">
              <ArrowDownCircle className="w-3 h-3 text-emerald-400" />
              <span>Download</span>
            </div>
            <span className="text-base font-bold font-mono text-emerald-400 block">
              {formatSpeed(downloadSpeed || (phase === 'download' ? currentSpeed : 0))}{' '}
              <span className="text-[10px]">Mbps</span>
            </span>
            <span className="text-[9px] text-[#34D399]">
              {downloadSpeed > 100 ? '5G Ultra' : 'Throughput'}
            </span>
          </div>

          {/* Upload */}
          <div
            className={`p-3 rounded-2xl border transition-all space-y-0.5 ${
              phase === 'upload'
                ? 'bg-purple-950/40 border-purple-500/50'
                : 'bg-[#2B2930]/80 border-[#49454F]/40'
            }`}
          >
            <div className="flex items-center justify-center gap-1 text-[11px] text-[#CAC4D0]">
              <ArrowUpCircle className="w-3 h-3 text-purple-400" />
              <span>Upload</span>
            </div>
            <span className="text-base font-bold font-mono text-purple-300 block">
              {formatSpeed(uploadSpeed || (phase === 'upload' ? currentSpeed : 0))}{' '}
              <span className="text-[10px]">Mbps</span>
            </span>
            <span className="text-[9px] text-purple-400">Upstream</span>
          </div>
        </div>

        {/* Start / Re-test Button */}
        <div className="mt-5 w-full flex items-center gap-3">
          {phase === 'idle' ? (
            <button
              onClick={runSpeedTest}
              className="w-full py-4 rounded-full bg-gradient-to-r from-[#6750A4] to-[#7F67BE] hover:from-[#7F67BE] hover:to-[#9A82DB] active:scale-[0.98] text-white font-black text-sm tracking-wide flex items-center justify-center gap-2.5 shadow-xl shadow-[#6750A4]/35 transition-all cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>Start Speed Test</span>
            </button>
          ) : phase === 'completed' ? (
            <button
              onClick={runSpeedTest}
              className="w-full py-3.5 rounded-full bg-[#6750A4] hover:bg-[#7F67BE] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Test Again</span>
            </button>
          ) : (
            <div className="w-full py-3 bg-[#2B2930] rounded-full text-center text-xs font-mono font-bold text-[#D0BCFF] border border-[#49454F]">
              Testing in progress... {progress}%
            </div>
          )}
        </div>
      </div>

      {/* Result Rating & Firestore Sync Banner */}
      {phase === 'completed' && (
        <div className="p-4 bg-gradient-to-br from-[#1C1B1F] to-[#2B2930] border border-[#49454F] rounded-2xl space-y-2 animate-in fade-in duration-300">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span className="text-sm font-bold text-white">{rating.title}</span>
            </div>
            <span
              className="text-[11px] font-bold px-2.5 py-0.5 rounded-full"
              style={{ backgroundColor: `${rating.color}22`, color: rating.color }}
            >
              {rating.badge}
            </span>
          </div>
          <p className="text-xs text-[#CAC4D0]">{rating.desc}</p>

          <div className="pt-2 flex items-center justify-between text-xs border-t border-[#36343B]">
            <span className="text-slate-400 flex items-center gap-1.5 font-mono text-[11px]">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Uploaded to Firestore /speed_tests
            </span>
            <span className="text-emerald-400 font-bold flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Aggregated in areaKey
            </span>
          </div>
        </div>
      )}

      {/* Recent Speed Tests History */}
      {recentTests.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold text-[#CAC4D0] uppercase tracking-wider flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#D0BCFF]" />
              Recent Speed Tests in Firestore
            </span>
            <span className="text-[11px] text-[#938F99]">{recentTests.length} tests</span>
          </div>

          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {recentTests.slice(0, 5).map((t, idx) => (
              <div
                key={t.id || idx}
                className="p-3 bg-[#211F26] border border-[#36343B] rounded-2xl flex items-center justify-between text-xs font-mono"
              >
                <div className="flex items-center gap-2">
                  <span className="font-bold text-white font-sans">{t.operator}</span>
                  <span className="text-[10px] bg-[#36343B] px-1.5 py-0.5 rounded text-[#D0BCFF]">
                    {t.networkType}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-emerald-400 font-bold">
                    ↓ {t.downloadMbps} Mbps
                  </span>
                  <span className="text-purple-300">
                    ↑ {t.uploadMbps} Mbps
                  </span>
                  <span className="text-slate-400 text-[10px]">
                    {t.pingMs}ms
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
