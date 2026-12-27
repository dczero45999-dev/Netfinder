/**
 * Pure calculation logic for NetFinder
 * Handles area clustering, signal dBm scoring, multi-network auto-scan aggregation,
 * real-time speed metric averages (download, upload, ping), and operator ranking across 5G, 4G, and 2G.
 */

export interface DetectedCell {
  operator: 'Jio' | 'Airtel' | 'Vi' | 'BSNL' | string;
  networkType: '5G' | '4G' | '2G';
  signalDbm: number;
  dbm?: number;
  speedMbps: number;
  downloadMbps?: number;
  uploadMbps?: number;
  pingMs?: number;
  band?: string;
  isRegistered?: boolean;
}

export interface NetworkTypeStats {
  avgDbm: number;
  avgDownloadMbps: number;
  avgUploadMbps: number;
  avgPingMs: number;
  avgSpeedMbps: number;
  reportCount: number;
}

export interface SignalQualityBadge {
  label: 'Excellent' | 'Good' | 'Fair' | 'Poor';
  color: string;
  bgColor: string;
  borderColor: string;
  bars: number;
}

export interface OperatorStat {
  operator: string;
  avgDbm: number;
  avgSpeedMbps: number;
  reportCount: number;
  fiveGReportCount?: number;
  twoGReportCount?: number;
  has5G?: boolean;
}

export interface OperatorAreaStats {
  operator: string;
  overallAvgDbm: number;
  overallAvgSpeedMbps: number;
  avgDownloadMbps: number;
  avgUploadMbps: number;
  avgPingMs: number;
  reportCount: number;
  has5G: boolean;
  has4G: boolean;
  has2G: boolean;
  networkTypes: {
    '5G'?: NetworkTypeStats;
    '4G'?: NetworkTypeStats;
    '2G'?: NetworkTypeStats;
  };
  qualityBadge?: SignalQualityBadge;
  score?: number;
  rank?: number;
}

export interface AreaSummaryDocument {
  areaKey: string;
  locationName: string;
  cityName?: string;
  totalReportCount: number;
  has5G: boolean;
  has4G: boolean;
  has2G: boolean;
  operators: {
    [operatorName: string]: OperatorAreaStats;
  };
  lastUpdated?: string;
  updatedAt?: string;
}

/**
 * Groups coordinates into a cluster areaKey rounded to 2 decimal places.
 * Example: (12.9348, 77.6212) -> "12.93_77.62"
 */
export function computeAreaKey(lat: number, lng: number): string {
  const roundedLat = Number(lat).toFixed(2);
  const roundedLng = Number(lng).toFixed(2);
  return `${roundedLat}_${roundedLng}`;
}

/**
 * Returns human-readable signal quality rating from dBm.
 * Badges: Excellent (>= -75 dBm), Good (>= -88 dBm), Fair (>= -98 dBm), Poor (< -98 dBm)
 */
export function getSignalQuality(dbm: number): SignalQualityBadge {
  if (dbm >= -75) {
    return {
      label: 'Excellent',
      color: '#10B981',
      bgColor: 'rgba(16, 185, 129, 0.15)',
      borderColor: 'rgba(16, 185, 129, 0.4)',
      bars: 4,
    };
  }
  if (dbm >= -88) {
    return {
      label: 'Good',
      color: '#3B82F6',
      bgColor: 'rgba(59, 130, 246, 0.15)',
      borderColor: 'rgba(59, 130, 246, 0.4)',
      bars: 3,
    };
  }
  if (dbm >= -98) {
    return {
      label: 'Fair',
      color: '#F59E0B',
      bgColor: 'rgba(245, 158, 11, 0.15)',
      borderColor: 'rgba(245, 158, 11, 0.4)',
      bars: 2,
    };
  }
  return {
    label: 'Poor',
    color: '#EF4444',
    bgColor: 'rgba(239, 68, 68, 0.15)',
    borderColor: 'rgba(239, 68, 68, 0.4)',
    bars: 1,
  };
}

/**
 * Normalizes carrier name to standard Indian carriers: Jio, Airtel, Vi, BSNL
 */
export function normalizeOperatorName(raw: string): string {
  const clean = raw.trim();
  if (/jio/i.test(clean)) return 'Jio';
  if (/airtel/i.test(clean)) return 'Airtel';
  if (/vi|vodafone|idea/i.test(clean)) return 'Vi';
  if (/bsnl|cellone/i.test(clean)) return 'BSNL';
  return clean || 'Jio';
}

/**
 * Calculates a composite score (0 - 100) based on all available network generations,
 * signal strength, and download/upload throughput.
 */
export function calculateOperatorScore(stat: OperatorAreaStats): number {
  // Signal strength score (-115 to -55 dBm mapped to 0-30)
  const clampedDbm = Math.max(-115, Math.min(-55, stat.overallAvgDbm));
  const dbmScore = ((clampedDbm - -115) / (-55 - -115)) * 30;

  // Speed score (0 to 300 Mbps mapped to 0-30)
  const effectiveSpeed = stat.avgDownloadMbps || stat.overallAvgSpeedMbps || 0;
  const clampedSpeed = Math.max(0, Math.min(300, effectiveSpeed));
  const speedScore = (clampedSpeed / 300) * 30;

  // 5G availability bonus (30 points)
  const fiveGScore = stat.has5G ? 30 : 0;

  // 4G reliability base (7 points)
  const fourGScore = stat.has4G ? 7 : 0;

  // 2G emergency/rural backup (3 points)
  const twoGScore = stat.has2G ? 3 : 0;

  const total = dbmScore + speedScore + fiveGScore + fourGScore + twoGScore;
  return Math.round(Math.max(0, Math.min(100, total)));
}

/**
 * Ranks operators from #1 to #N based on composite score.
 */
export function rankOperatorsFromSummary(summary: AreaSummaryDocument): OperatorAreaStats[] {
  const ops = Object.values(summary.operators || {});
  if (ops.length === 0) return [];

  const scored = ops.map((op) => ({
    ...op,
    score: calculateOperatorScore(op),
    qualityBadge: getSignalQuality(op.overallAvgDbm),
  }));

  // Sort descending by score, tie-break by 5G presence, then overall speed, then dBm
  scored.sort((a, b) => {
    if ((b.score ?? 0) !== (a.score ?? 0)) return (b.score ?? 0) - (a.score ?? 0);
    if (a.has5G !== b.has5G) return a.has5G ? -1 : 1;
    const speedA = a.avgDownloadMbps || a.overallAvgSpeedMbps || 0;
    const speedB = b.avgDownloadMbps || b.overallAvgSpeedMbps || 0;
    if (speedB !== speedA) return speedB - speedA;
    return b.overallAvgDbm - a.overallAvgDbm;
  });

  return scored.map((op, idx) => ({
    ...op,
    rank: idx + 1,
  }));
}

/**
 * Incrementally aggregates an array of auto-detected cells (5G, 4G, 2G across multiple carriers)
 * into an area_summaries document keyed by areaKey.
 */
export function aggregateDetectedCellsIntoSummary(
  existingSummary: AreaSummaryDocument | null,
  areaKey: string,
  cells: DetectedCell[],
  locationName: string = 'Current Area'
): AreaSummaryDocument {
  const operators: { [op: string]: OperatorAreaStats } = existingSummary?.operators
    ? JSON.parse(JSON.stringify(existingSummary.operators))
    : {};

  let totalReportCount = existingSummary?.totalReportCount ?? 0;

  cells.forEach((cell) => {
    const opName = normalizeOperatorName(cell.operator);
    totalReportCount += 1;

    const cellDbm = typeof cell.dbm === 'number' ? cell.dbm : cell.signalDbm;
    const cellDownload = typeof cell.downloadMbps === 'number' ? cell.downloadMbps : cell.speedMbps;
    const cellUpload = typeof cell.uploadMbps === 'number' ? cell.uploadMbps : Math.round(cellDownload * 0.28 * 10) / 10;
    const cellPing = typeof cell.pingMs === 'number' ? cell.pingMs : cell.networkType === '5G' ? 18 : cell.networkType === '4G' ? 32 : 110;

    let opStats = operators[opName];
    if (!opStats) {
      opStats = {
        operator: opName,
        overallAvgDbm: cellDbm,
        overallAvgSpeedMbps: cellDownload,
        avgDownloadMbps: cellDownload,
        avgUploadMbps: cellUpload,
        avgPingMs: cellPing,
        reportCount: 0,
        has5G: false,
        has4G: false,
        has2G: false,
        networkTypes: {},
      };
      operators[opName] = opStats;
    }

    // Update specific generation (5G, 4G, or 2G)
    const netType = cell.networkType;
    const existingType = opStats.networkTypes[netType];
    if (!existingType) {
      opStats.networkTypes[netType] = {
        avgDbm: cellDbm,
        avgDownloadMbps: Number(cellDownload.toFixed(1)),
        avgUploadMbps: Number(cellUpload.toFixed(1)),
        avgPingMs: Math.round(cellPing),
        avgSpeedMbps: Number(cellDownload.toFixed(1)),
        reportCount: 1,
      };
    } else {
      const newTypeCount = existingType.reportCount + 1;
      const prevTypeDbm = typeof existingType.avgDbm === 'number' ? existingType.avgDbm : cellDbm;
      const prevTypeDownload = typeof existingType.avgDownloadMbps === 'number' ? existingType.avgDownloadMbps : (existingType.avgSpeedMbps ?? cellDownload);
      const prevTypeUpload = typeof existingType.avgUploadMbps === 'number' ? existingType.avgUploadMbps : Number((prevTypeDownload * 0.28).toFixed(1));
      const prevTypePing = typeof existingType.avgPingMs === 'number' ? existingType.avgPingMs : cellPing;

      const newTypeDbm = Math.round(((prevTypeDbm * existingType.reportCount) + cellDbm) / newTypeCount);
      const newTypeDownload = Number((((prevTypeDownload * existingType.reportCount) + cellDownload) / newTypeCount).toFixed(1));
      const newTypeUpload = Number((((prevTypeUpload * existingType.reportCount) + cellUpload) / newTypeCount).toFixed(1));
      const newTypePing = Math.round(((prevTypePing * existingType.reportCount) + cellPing) / newTypeCount);

      opStats.networkTypes[netType] = {
        avgDbm: newTypeDbm,
        avgDownloadMbps: newTypeDownload,
        avgUploadMbps: newTypeUpload,
        avgPingMs: newTypePing,
        avgSpeedMbps: newTypeDownload,
        reportCount: newTypeCount,
      };
    }

    // Update operator overall averages
    const newOpCount = opStats.reportCount + 1;
    const prevOverallDbm = typeof opStats.overallAvgDbm === 'number' ? opStats.overallAvgDbm : cellDbm;
    const prevOverallDownload = typeof opStats.avgDownloadMbps === 'number' ? opStats.avgDownloadMbps : (opStats.overallAvgSpeedMbps ?? cellDownload);
    const prevOverallUpload = typeof opStats.avgUploadMbps === 'number' ? opStats.avgUploadMbps : Number((prevOverallDownload * 0.28).toFixed(1));
    const prevOverallPing = typeof opStats.avgPingMs === 'number' ? opStats.avgPingMs : cellPing;

    const newOverallDbm = Math.round(((prevOverallDbm * opStats.reportCount) + cellDbm) / newOpCount);
    const newOverallDownload = Number((((prevOverallDownload * opStats.reportCount) + cellDownload) / newOpCount).toFixed(1));
    const newOverallUpload = Number((((prevOverallUpload * opStats.reportCount) + cellUpload) / newOpCount).toFixed(1));
    const newOverallPing = Math.round(((prevOverallPing * opStats.reportCount) + cellPing) / newOpCount);

    opStats.reportCount = newOpCount;
    opStats.overallAvgDbm = newOverallDbm;
    opStats.overallAvgSpeedMbps = newOverallDownload;
    opStats.avgDownloadMbps = newOverallDownload;
    opStats.avgUploadMbps = newOverallUpload;
    opStats.avgPingMs = newOverallPing;
    opStats.has5G = Boolean(opStats.networkTypes['5G'] && opStats.networkTypes['5G']!.reportCount > 0);
    opStats.has4G = Boolean(opStats.networkTypes['4G'] && opStats.networkTypes['4G']!.reportCount > 0);
    opStats.has2G = Boolean(opStats.networkTypes['2G'] && opStats.networkTypes['2G']!.reportCount > 0);
    opStats.qualityBadge = getSignalQuality(newOverallDbm);
  });

  // Calculate top-level area availability flags
  const allOps = Object.values(operators);
  const areaHas5G = allOps.some((o) => o.has5G);
  const areaHas4G = allOps.some((o) => o.has4G);
  const areaHas2G = allOps.some((o) => o.has2G);

  const nowIso = new Date().toISOString();

  return {
    areaKey,
    locationName: existingSummary?.locationName || locationName,
    cityName: existingSummary?.cityName || locationName,
    totalReportCount,
    has5G: areaHas5G,
    has4G: areaHas4G,
    has2G: areaHas2G,
    operators,
    lastUpdated: nowIso,
    updatedAt: nowIso,
  };
}
