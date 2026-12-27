import React, { useState, useEffect } from 'react';
import {
  Smartphone,
  Database,
  Radio,
  FileCode2,
  MapPin,
  RefreshCw,
  Maximize2,
  CheckCircle2,
  Flame,
  Layers,
  Gauge,
  Zap,
} from 'lucide-react';
import { PhoneFrame } from './components/PhoneFrame';
import { Material3HomeScreen } from './components/Material3HomeScreen';
import { ScanModal } from './components/ScanModal';
import { AndroidCodeViewer } from './components/AndroidCodeViewer';
import { FirestoreInspector } from './components/FirestoreInspector';
import { CoverageMap } from './components/CoverageMap';
import { SpeedTestView } from './components/SpeedTestView';
import {
  computeAreaKey,
  rankOperatorsFromSummary,
  OperatorAreaStats,
  AreaSummaryDocument,
  DetectedCell,
} from './utils/networkLogic';
import { getAreaSummary } from './firebase/service';
import { testConnection } from './firebase/config';
import { getAutoDetectedDevice, DeviceModelInfo } from './utils/deviceDetector';
import { getVerifiedLocation, PRESET_LOCATIONS } from './utils/locationService';

export default function App() {
  // Navigation tabs
  const [activeTab, setActiveTab] = useState<'phone' | 'canvas' | 'speedtest' | 'code' | 'firestore' | 'spectrum'>('phone');

  // Automatic Device Model Detection
  const [deviceInfo, setDeviceInfo] = useState<DeviceModelInfo>(getAutoDetectedDevice());

  // Location state: Coordinates, readable place name, and areaKey
  const [locationName, setLocationName] = useState('Koramangala 4th Block, Bengaluru');
  const [latitude, setLatitude] = useState(12.9348);
  const [longitude, setLongitude] = useState(77.6212);
  const [areaKey, setAreaKey] = useState('12.93_77.62');

  // Operator rankings & data from area_summaries
  const [areaSummaryDoc, setAreaSummaryDoc] = useState<AreaSummaryDocument | null>(null);
  const [rankedOperators, setRankedOperators] = useState<OperatorAreaStats[]>([]);
  const [isOverall5GAvailableHere, setIsOverall5GAvailableHere] = useState(true);
  const [has4GAvailableHere, setHas4GAvailableHere] = useState(true);
  const [has2GAvailableHere, setHas2GAvailableHere] = useState(true);
  const [totalReportCount, setTotalReportCount] = useState(345);
  const [isLoading, setIsLoading] = useState(false);

  // Current SIM Telephony simulation
  const [currentSimOperator, setCurrentSimOperator] = useState('Jio');
  const [currentNetworkType, setCurrentNetworkType] = useState('5G');
  const [currentDbm, setCurrentDbm] = useState(-68);

  // Scan modal state
  const [isScanModalOpen, setIsScanModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Load coverage data for current areaKey
  const loadCoverageForArea = async (key: string, place: string = locationName) => {
    setIsLoading(true);
    try {
      const summary = await getAreaSummary(key, place);
      setAreaSummaryDoc(summary);

      const ranked = rankOperatorsFromSummary(summary);
      setRankedOperators(ranked);

      setIsOverall5GAvailableHere(summary.has5G);
      setHas4GAvailableHere(summary.has4G);
      setHas2GAvailableHere(summary.has2G);
      setTotalReportCount(summary.totalReportCount);
    } catch (err) {
      console.error('Error loading area coverage:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    testConnection();
    setDeviceInfo(getAutoDetectedDevice());
    loadCoverageForArea(areaKey, locationName);
  }, [areaKey]);

  // Handle Preset Selection
  const handleSelectPresetLocation = (name: string, lat: number, lng: number, key: string) => {
    setLocationName(name);
    setLatitude(lat);
    setLongitude(lng);
    setAreaKey(key);
    showToast(`📍 Switched area to ${name} (${key})`);
  };

  // One-tap High Accuracy GPS verification & reverse-geocoding
  const handleRefreshLocation = async () => {
    setIsLoading(true);
    try {
      const loc = await getVerifiedLocation();
      setLatitude(loc.latitude);
      setLongitude(loc.longitude);
      setAreaKey(loc.areaKey);
      setLocationName(loc.locationName);
      await loadCoverageForArea(loc.areaKey, loc.locationName);
      showToast(`📍 Verified GPS: ${loc.locationName} (${loc.areaKey}) ±${loc.accuracyMeters}m`);
    } catch (err) {
      console.warn('Geolocation fallback:', err);
      showToast('⚠️ Using local GPS cluster fallback');
    } finally {
      setIsLoading(false);
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Callback when auto-scan completes
  const handleScanCompleted = (
    detectedCells: DetectedCell[],
    measuredSpeed?: { downloadMbps: number; uploadMbps: number; pingMs: number }
  ) => {
    if (detectedCells.length > 0) {
      // Pick first registered SIM as current primary
      const primary = detectedCells.find((c) => c.isRegistered) || detectedCells[0];
      setCurrentSimOperator(primary.operator);
      setCurrentNetworkType(primary.networkType);
      setCurrentDbm(typeof primary.dbm === 'number' ? primary.dbm : primary.signalDbm);
    }
    loadCoverageForArea(areaKey, locationName);
    const speedText = measuredSpeed ? ` with ${measuredSpeed.downloadMbps} Mbps speed` : '';
    showToast(`✅ Auto-scanned & uploaded ${detectedCells.length} cells${speedText} to Firestore!`);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Top Main Navigation Header */}
      <header className="sticky top-0 z-40 bg-slate-900/90 backdrop-blur-md border-b border-slate-800 px-4 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-4">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center text-white shadow-lg shadow-indigo-600/30">
            <Radio className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-black tracking-tight text-white">NetFinder</h1>
              <span className="text-[10px] bg-emerald-950 text-emerald-400 border border-emerald-800 px-2 py-0.5 rounded-full font-mono font-bold">
                Auto-Scan (5G/4G/2G)
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Kotlin + Jetpack Compose (Material 3) & Firestore Engine
            </p>
          </div>
        </div>

        {/* View Switcher Tabs */}
        <div className="flex items-center p-1 bg-slate-950/80 rounded-2xl border border-slate-800 text-xs font-semibold overflow-x-auto scrollbar-none">
          <button
            onClick={() => setActiveTab('phone')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl transition-all cursor-pointer ${
              activeTab === 'phone'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30 font-bold'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Pixel 8 Pro App</span>
          </button>

          <button
            onClick={() => setActiveTab('canvas')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl transition-all cursor-pointer ${
              activeTab === 'canvas'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30 font-bold'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Full Layout</span>
          </button>

          <button
            onClick={() => setActiveTab('speedtest')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl transition-all cursor-pointer ${
              activeTab === 'speedtest'
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-600/30 font-bold'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Gauge className="w-3.5 h-3.5 text-emerald-400" />
            <span>Speed Test</span>
          </button>

          <button
            onClick={() => setActiveTab('code')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl transition-all cursor-pointer ${
              activeTab === 'code'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30 font-bold'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <FileCode2 className="w-3.5 h-3.5" />
            <span>Android Kotlin Source</span>
          </button>

          <button
            onClick={() => setActiveTab('firestore')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl transition-all cursor-pointer ${
              activeTab === 'firestore'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30 font-bold'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-amber-400" />
            <span>Firestore Live</span>
          </button>

          <button
            onClick={() => setActiveTab('spectrum')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl transition-all cursor-pointer ${
              activeTab === 'spectrum'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30 font-bold'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>5G/2G Spectrum</span>
          </button>
        </div>

        {/* Real GPS detection action */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleRefreshLocation}
            disabled={isLoading}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 transition-colors shadow-sm cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5 text-emerald-400" />
            <span>Verify & Refresh GPS</span>
          </button>
        </div>
      </header>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 bg-emerald-950/90 border border-emerald-600/50 text-emerald-200 px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 text-xs font-semibold backdrop-blur-md animate-in slide-in-from-top-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Workspace Body */}
      <main className="flex-1 p-4 lg:p-8 flex flex-col justify-center">
        {activeTab === 'phone' && (
          <div className="py-2 animate-in fade-in duration-300">
            <div className="text-center mb-4">
              <span className="text-xs text-slate-400 font-medium">
                Live Jetpack Compose Material 3 preview • Testing areaKey:{' '}
                <span className="font-mono text-indigo-400 font-bold">{areaKey}</span> • Hardware:{' '}
                <span className="font-mono text-emerald-400 font-bold">{deviceInfo.fullDeviceName}</span>
              </span>
            </div>
            <PhoneFrame carrierName={currentSimOperator} is5G={isOverall5GAvailableHere}>
              <Material3HomeScreen
                areaKey={areaKey}
                locationName={locationName}
                latitude={latitude}
                longitude={longitude}
                deviceModel={deviceInfo.fullDeviceName}
                is5GAvailableHere={isOverall5GAvailableHere}
                has4GAvailableHere={has4GAvailableHere}
                has2GAvailableHere={has2GAvailableHere}
                totalReportCount={totalReportCount}
                rankedOperators={rankedOperators}
                currentSimOperator={currentSimOperator}
                currentNetworkType={currentNetworkType}
                currentDbm={currentDbm}
                onOpenScanModal={() => setIsScanModalOpen(true)}
                onOpenSpeedTest={() => setActiveTab('speedtest')}
                onRefreshLocation={handleRefreshLocation}
                onSelectPresetLocation={handleSelectPresetLocation}
                isLoading={isLoading}
              />
            </PhoneFrame>
          </div>
        )}

        {activeTab === 'canvas' && (
          <div className="max-w-4xl mx-auto w-full animate-in fade-in duration-300">
            <div className="rounded-[32px] overflow-hidden border border-slate-800 shadow-2xl bg-[#141218] min-h-[720px]">
              <Material3HomeScreen
                areaKey={areaKey}
                locationName={locationName}
                latitude={latitude}
                longitude={longitude}
                deviceModel={deviceInfo.fullDeviceName}
                is5GAvailableHere={isOverall5GAvailableHere}
                has4GAvailableHere={has4GAvailableHere}
                has2GAvailableHere={has2GAvailableHere}
                totalReportCount={totalReportCount}
                rankedOperators={rankedOperators}
                currentSimOperator={currentSimOperator}
                currentNetworkType={currentNetworkType}
                currentDbm={currentDbm}
                onOpenScanModal={() => setIsScanModalOpen(true)}
                onOpenSpeedTest={() => setActiveTab('speedtest')}
                onRefreshLocation={handleRefreshLocation}
                onSelectPresetLocation={handleSelectPresetLocation}
                isLoading={isLoading}
              />
            </div>
          </div>
        )}

        {activeTab === 'speedtest' && (
          <div className="max-w-3xl mx-auto w-full animate-in fade-in duration-300">
            <SpeedTestView
              areaKey={areaKey}
              cityName={locationName}
              operator={currentSimOperator}
              networkType={currentNetworkType}
              signalDbm={currentDbm}
              latitude={latitude}
              longitude={longitude}
              onTestSaved={(res) => {
                loadCoverageForArea(areaKey, locationName);
                showToast(`⚡ Speed test (${res.downloadMbps} Mbps) uploaded to Firestore!`);
              }}
            />
          </div>
        )}

        {activeTab === 'code' && (
          <div className="max-w-5xl mx-auto w-full animate-in fade-in duration-300">
            <AndroidCodeViewer />
          </div>
        )}

        {activeTab === 'firestore' && (
          <div className="max-w-5xl mx-auto w-full animate-in fade-in duration-300">
            <FirestoreInspector currentAreaKey={areaKey} />
          </div>
        )}

        {activeTab === 'spectrum' && (
          <div className="max-w-5xl mx-auto w-full animate-in fade-in duration-300">
            <CoverageMap
              areaKey={areaKey}
              cityName={locationName}
              rankedOperators={rankedOperators.map((o) => ({
                operator: o.operator,
                avgDbm: o.overallAvgDbm,
                avgSpeedMbps: o.overallAvgSpeedMbps,
                reportCount: o.reportCount,
                fiveGReportCount: o.has5G ? 1 : 0,
                twoGReportCount: o.has2G ? 1 : 0,
                has5G: o.has5G,
              }))}
            />
          </div>
        )}
      </main>

      {/* 1-Tap Auto-Scan Modal */}
      <ScanModal
        isOpen={isScanModalOpen}
        onClose={() => setIsScanModalOpen(false)}
        areaKey={areaKey}
        latitude={latitude}
        longitude={longitude}
        locationName={locationName}
        onScanCompleted={handleScanCompleted}
      />
    </div>
  );
}
