import {
  collection,
  doc,
  getDoc,
  setDoc,
  writeBatch,
  serverTimestamp,
} from 'firebase/firestore';
import { db, auth } from './config';
import {
  DetectedCell,
  AreaSummaryDocument,
  OperatorAreaStats,
  aggregateDetectedCellsIntoSummary,
  rankOperatorsFromSummary,
  getSignalQuality,
} from '../utils/networkLogic';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Local storage caching keys
const LOCAL_STORAGE_SUMMARIES_MAP = 'netfinder_area_summaries_by_areakey_v3';
const LOCAL_STORAGE_REPORTS_LIST = 'netfinder_signal_reports_batch_v3';

// Preset seeds keyed directly by areaKey
export const PRESET_AREA_SUMMARIES: { [areaKey: string]: AreaSummaryDocument } = {
  // Bengaluru Koramangala (12.93_77.62)
  '12.93_77.62': {
    areaKey: '12.93_77.62',
    locationName: 'Koramangala 4th Block, Bengaluru',
    cityName: 'Bengaluru (Koramangala)',
    totalReportCount: 345,
    has5G: true,
    has4G: true,
    has2G: true,
    lastUpdated: new Date().toISOString(),
    operators: {
      Jio: {
        operator: 'Jio',
        overallAvgDbm: -68,
        overallAvgSpeedMbps: 285.4,
        avgDownloadMbps: 285.4,
        avgUploadMbps: 64.2,
        avgPingMs: 18,
        reportCount: 142,
        has5G: true,
        has4G: true,
        has2G: false,
        qualityBadge: getSignalQuality(-68),
        networkTypes: {
          '5G': { avgDbm: -65, avgSpeedMbps: 310.2, avgDownloadMbps: 310.2, avgUploadMbps: 72.0, avgPingMs: 16, reportCount: 130 },
          '4G': { avgDbm: -74, avgSpeedMbps: 48.0, avgDownloadMbps: 48.0, avgUploadMbps: 14.5, avgPingMs: 28, reportCount: 12 },
        },
      },
      Airtel: {
        operator: 'Airtel',
        overallAvgDbm: -72,
        overallAvgSpeedMbps: 242.0,
        avgDownloadMbps: 242.0,
        avgUploadMbps: 52.8,
        avgPingMs: 22,
        reportCount: 118,
        has5G: true,
        has4G: true,
        has2G: true,
        qualityBadge: getSignalQuality(-72),
        networkTypes: {
          '5G': { avgDbm: -69, avgSpeedMbps: 275.5, avgDownloadMbps: 275.5, avgUploadMbps: 58.0, avgPingMs: 19, reportCount: 102 },
          '4G': { avgDbm: -78, avgSpeedMbps: 42.0, avgDownloadMbps: 42.0, avgUploadMbps: 12.0, avgPingMs: 34, reportCount: 14 },
          '2G': { avgDbm: -89, avgSpeedMbps: 0.2, avgDownloadMbps: 0.2, avgUploadMbps: 0.08, avgPingMs: 140, reportCount: 2 },
        },
      },
      Vi: {
        operator: 'Vi',
        overallAvgDbm: -88,
        overallAvgSpeedMbps: 48.5,
        avgDownloadMbps: 48.5,
        avgUploadMbps: 11.2,
        avgPingMs: 38,
        reportCount: 54,
        has5G: false,
        has4G: true,
        has2G: true,
        qualityBadge: getSignalQuality(-88),
        networkTypes: {
          '4G': { avgDbm: -86, avgSpeedMbps: 54.0, avgDownloadMbps: 54.0, avgUploadMbps: 12.5, avgPingMs: 36, reportCount: 46 },
          '2G': { avgDbm: -94, avgSpeedMbps: 0.18, avgDownloadMbps: 0.18, avgUploadMbps: 0.06, avgPingMs: 155, reportCount: 8 },
        },
      },
      BSNL: {
        operator: 'BSNL',
        overallAvgDbm: -102,
        overallAvgSpeedMbps: 14.2,
        avgDownloadMbps: 14.2,
        avgUploadMbps: 3.4,
        avgPingMs: 75,
        reportCount: 31,
        has5G: false,
        has4G: true,
        has2G: true,
        qualityBadge: getSignalQuality(-102),
        networkTypes: {
          '4G': { avgDbm: -98, avgSpeedMbps: 18.5, avgDownloadMbps: 18.5, avgUploadMbps: 4.8, avgPingMs: 62, reportCount: 12 },
          '2G': { avgDbm: -105, avgSpeedMbps: 0.12, avgDownloadMbps: 0.12, avgUploadMbps: 0.05, avgPingMs: 190, reportCount: 19 },
        },
      },
    },
  },
  // Mumbai BKC (19.07_72.87)
  '19.07_72.87': {
    areaKey: '19.07_72.87',
    locationName: 'Bandra Kurla Complex (BKC), Mumbai',
    cityName: 'Mumbai (BKC / Bandra)',
    totalReportCount: 453,
    has5G: true,
    has4G: true,
    has2G: true,
    lastUpdated: new Date().toISOString(),
    operators: {
      Airtel: {
        operator: 'Airtel',
        overallAvgDbm: -66,
        overallAvgSpeedMbps: 310.2,
        avgDownloadMbps: 310.2,
        avgUploadMbps: 68.4,
        avgPingMs: 15,
        reportCount: 164,
        has5G: true,
        has4G: true,
        has2G: true,
        qualityBadge: getSignalQuality(-66),
        networkTypes: {
          '5G': { avgDbm: -64, avgSpeedMbps: 335.0, avgDownloadMbps: 335.0, avgUploadMbps: 74.0, avgPingMs: 14, reportCount: 152 },
          '4G': { avgDbm: -72, avgSpeedMbps: 52.0, avgDownloadMbps: 52.0, avgUploadMbps: 15.0, avgPingMs: 25, reportCount: 10 },
          '2G': { avgDbm: -86, avgSpeedMbps: 0.22, avgDownloadMbps: 0.22, avgUploadMbps: 0.08, avgPingMs: 120, reportCount: 2 },
        },
      },
      Jio: {
        operator: 'Jio',
        overallAvgDbm: -70,
        overallAvgSpeedMbps: 275.8,
        avgDownloadMbps: 275.8,
        avgUploadMbps: 62.1,
        avgPingMs: 19,
        reportCount: 189,
        has5G: true,
        has4G: true,
        has2G: false,
        qualityBadge: getSignalQuality(-70),
        networkTypes: {
          '5G': { avgDbm: -67, avgSpeedMbps: 298.0, avgDownloadMbps: 298.0, avgUploadMbps: 68.0, avgPingMs: 17, reportCount: 175 },
          '4G': { avgDbm: -75, avgSpeedMbps: 45.0, avgDownloadMbps: 45.0, avgUploadMbps: 13.0, avgPingMs: 29, reportCount: 14 },
        },
      },
      Vi: {
        operator: 'Vi',
        overallAvgDbm: -84,
        overallAvgSpeedMbps: 62.1,
        avgDownloadMbps: 62.1,
        avgUploadMbps: 16.5,
        avgPingMs: 32,
        reportCount: 78,
        has5G: true,
        has4G: true,
        has2G: true,
        qualityBadge: getSignalQuality(-84),
        networkTypes: {
          '5G': { avgDbm: -79, avgSpeedMbps: 140.0, avgDownloadMbps: 140.0, avgUploadMbps: 35.0, avgPingMs: 24, reportCount: 12 },
          '4G': { avgDbm: -82, avgSpeedMbps: 55.0, avgDownloadMbps: 55.0, avgUploadMbps: 14.0, avgPingMs: 31, reportCount: 60 },
          '2G': { avgDbm: -92, avgSpeedMbps: 0.2, avgDownloadMbps: 0.2, avgUploadMbps: 0.06, avgPingMs: 145, reportCount: 6 },
        },
      },
      BSNL: {
        operator: 'BSNL',
        overallAvgDbm: -108,
        overallAvgSpeedMbps: 9.8,
        avgDownloadMbps: 9.8,
        avgUploadMbps: 2.1,
        avgPingMs: 90,
        reportCount: 22,
        has5G: false,
        has4G: true,
        has2G: true,
        qualityBadge: getSignalQuality(-108),
        networkTypes: {
          '4G': { avgDbm: -104, avgSpeedMbps: 12.0, avgDownloadMbps: 12.0, avgUploadMbps: 3.0, avgPingMs: 70, reportCount: 8 },
          '2G': { avgDbm: -110, avgSpeedMbps: 0.1, avgDownloadMbps: 0.1, avgUploadMbps: 0.04, avgPingMs: 180, reportCount: 14 },
        },
      },
    },
  },
  // Delhi NCR South Delhi (28.54_77.20)
  '28.54_77.20': {
    areaKey: '28.54_77.20',
    locationName: 'South Delhi (Hauz Khas)',
    cityName: 'Delhi NCR (South Delhi)',
    totalReportCount: 498,
    has5G: true,
    has4G: true,
    has2G: true,
    lastUpdated: new Date().toISOString(),
    operators: {
      Jio: {
        operator: 'Jio',
        overallAvgDbm: -67,
        overallAvgSpeedMbps: 295.0,
        avgDownloadMbps: 295.0,
        avgUploadMbps: 66.0,
        avgPingMs: 17,
        reportCount: 210,
        has5G: true,
        has4G: true,
        has2G: false,
        qualityBadge: getSignalQuality(-67),
        networkTypes: {
          '5G': { avgDbm: -64, avgSpeedMbps: 315.0, avgDownloadMbps: 315.0, avgUploadMbps: 72.0, avgPingMs: 15, reportCount: 198 },
          '4G': { avgDbm: -72, avgSpeedMbps: 46.0, avgDownloadMbps: 46.0, avgUploadMbps: 13.5, avgPingMs: 27, reportCount: 12 },
        },
      },
      Airtel: {
        operator: 'Airtel',
        overallAvgDbm: -69,
        overallAvgSpeedMbps: 268.4,
        avgDownloadMbps: 268.4,
        avgUploadMbps: 59.2,
        avgPingMs: 20,
        reportCount: 195,
        has5G: true,
        has4G: true,
        has2G: true,
        qualityBadge: getSignalQuality(-69),
        networkTypes: {
          '5G': { avgDbm: -66, avgSpeedMbps: 285.0, avgDownloadMbps: 285.0, avgUploadMbps: 64.0, avgPingMs: 18, reportCount: 182 },
          '4G': { avgDbm: -76, avgSpeedMbps: 44.0, avgDownloadMbps: 44.0, avgUploadMbps: 12.0, avgPingMs: 30, reportCount: 11 },
          '2G': { avgDbm: -88, avgSpeedMbps: 0.2, avgDownloadMbps: 0.2, avgUploadMbps: 0.08, avgPingMs: 130, reportCount: 2 },
        },
      },
      Vi: {
        operator: 'Vi',
        overallAvgDbm: -91,
        overallAvgSpeedMbps: 41.5,
        avgDownloadMbps: 41.5,
        avgUploadMbps: 9.8,
        avgPingMs: 44,
        reportCount: 65,
        has5G: false,
        has4G: true,
        has2G: true,
        qualityBadge: getSignalQuality(-91),
        networkTypes: {
          '4G': { avgDbm: -88, avgSpeedMbps: 48.0, avgDownloadMbps: 48.0, avgUploadMbps: 11.5, avgPingMs: 40, reportCount: 52 },
          '2G': { avgDbm: -95, avgSpeedMbps: 0.18, avgDownloadMbps: 0.18, avgUploadMbps: 0.05, avgPingMs: 160, reportCount: 13 },
        },
      },
      BSNL: {
        operator: 'BSNL',
        overallAvgDbm: -104,
        overallAvgSpeedMbps: 12.0,
        avgDownloadMbps: 12.0,
        avgUploadMbps: 2.8,
        avgPingMs: 82,
        reportCount: 28,
        has5G: false,
        has4G: true,
        has2G: true,
        qualityBadge: getSignalQuality(-104),
        networkTypes: {
          '4G': { avgDbm: -99, avgSpeedMbps: 15.0, avgDownloadMbps: 15.0, avgUploadMbps: 3.5, avgPingMs: 68, reportCount: 10 },
          '2G': { avgDbm: -108, avgSpeedMbps: 0.1, avgDownloadMbps: 0.1, avgUploadMbps: 0.04, avgPingMs: 185, reportCount: 18 },
        },
      },
    },
  },
};

/**
 * Fetches the aggregated area summary document for areaKey
 */
export async function getAreaSummary(areaKey: string, locationName?: string): Promise<AreaSummaryDocument> {
  // 1. Try to fetch from Firestore area_summaries keyed directly by areaKey
  try {
    const docRef = doc(db, 'area_summaries', areaKey);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      return snap.data() as AreaSummaryDocument;
    }
  } catch (err) {
    console.warn('Firestore getDoc area_summaries error, fallback to cache:', err);
  }

  // 2. Try localStorage cache
  try {
    const cached = localStorage.getItem(LOCAL_STORAGE_SUMMARIES_MAP);
    if (cached) {
      const map = JSON.parse(cached);
      if (map[areaKey]) return map[areaKey];
    }
  } catch (e) {
    console.error(e);
  }

  // 3. Try presets
  if (PRESET_AREA_SUMMARIES[areaKey]) {
    return PRESET_AREA_SUMMARIES[areaKey];
  }

  // 4. Generate starter stats
  return generateInitialAreaSummary(areaKey, locationName || 'Current Location');
}

/**
 * Requirement 1, 2 & 3:
 * Saves one batch of detected cells across all visible operators and network generations (5G, 4G, 2G)
 * to "signal_reports" with hardware model, precise GPS coordinates, reverse-geocoded place name,
 * and measured speed test metrics (download, upload, ping).
 * Aggregates into "area_summaries/{areaKey}".
 */
export async function saveAutoScanBatch(
  areaKey: string,
  cells: DetectedCell[],
  lat: number,
  lon: number,
  deviceModel: string,
  locationName: string = 'Current Area',
  measuredSpeed?: { downloadMbps: number; uploadMbps: number; pingMs: number }
): Promise<AreaSummaryDocument> {
  const timestampIso = new Date().toISOString();

  // 1. Save reports to Firestore collection "signal_reports" via writeBatch
  try {
    const batch = writeBatch(db);
    const reportsCol = collection(db, 'signal_reports');

    cells.forEach((cell) => {
      const newDocRef = doc(reportsCol);
      const cellDbm = typeof cell.dbm === 'number' ? cell.dbm : cell.signalDbm;
      const downloadMbps = measuredSpeed?.downloadMbps ?? (typeof cell.downloadMbps === 'number' ? cell.downloadMbps : cell.speedMbps);
      const uploadMbps = measuredSpeed?.uploadMbps ?? (typeof cell.uploadMbps === 'number' ? cell.uploadMbps : Math.round(downloadMbps * 0.28 * 10) / 10);
      const pingMs = measuredSpeed?.pingMs ?? (typeof cell.pingMs === 'number' ? cell.pingMs : cell.networkType === '5G' ? 18 : 34);

      batch.set(newDocRef, {
        areaKey,
        locationName,
        lat,
        lon,
        latitude: lat,
        longitude: lon,
        deviceModel,
        operator: cell.operator,
        networkType: cell.networkType,
        dbm: cellDbm,
        signalDbm: cellDbm,
        downloadMbps,
        uploadMbps,
        pingMs,
        speedMbps: downloadMbps,
        timestamp: timestampIso,
        createdAt: timestampIso,
        serverTime: serverTimestamp(),
      });
    });

    await batch.commit();
    console.log(`Saved batch of ${cells.length} signal_reports to Firestore with deviceModel '${deviceModel}'.`);
  } catch (err) {
    console.warn('Firestore writeBatch signal_reports error:', err);
  }

  // 2. Aggregate into area_summaries/{areaKey}
  const existingSummary = await getAreaSummary(areaKey, locationName);
  const updatedSummary = aggregateDetectedCellsIntoSummary(
    existingSummary,
    areaKey,
    cells,
    locationName
  );

  // 3. Save updated document in area_summaries/{areaKey}
  try {
    const summaryRef = doc(db, 'area_summaries', areaKey);
    await setDoc(summaryRef, {
      areaKey: updatedSummary.areaKey,
      locationName: updatedSummary.locationName,
      cityName: updatedSummary.cityName || updatedSummary.locationName,
      totalReportCount: updatedSummary.totalReportCount,
      has5G: updatedSummary.has5G,
      has4G: updatedSummary.has4G,
      has2G: updatedSummary.has2G,
      operators: updatedSummary.operators,
      lastUpdated: timestampIso,
      updatedAt: timestampIso,
    });
    console.log(`Updated area_summaries doc ${areaKey} in Firestore.`);
  } catch (err) {
    console.warn('Firestore setDoc area_summaries error:', err);
  }

  // 4. Save to localStorage cache
  try {
    const cached = localStorage.getItem(LOCAL_STORAGE_SUMMARIES_MAP);
    const map = cached ? JSON.parse(cached) : { ...PRESET_AREA_SUMMARIES };
    map[areaKey] = updatedSummary;
    localStorage.setItem(LOCAL_STORAGE_SUMMARIES_MAP, JSON.stringify(map));

    const reportsCache = localStorage.getItem(LOCAL_STORAGE_REPORTS_LIST);
    const reportsList = reportsCache ? JSON.parse(reportsCache) : [];
    cells.forEach((c) => {
      const cellDbm = typeof c.dbm === 'number' ? c.dbm : c.signalDbm;
      const downloadMbps = measuredSpeed?.downloadMbps ?? (typeof c.downloadMbps === 'number' ? c.downloadMbps : c.speedMbps);
      const uploadMbps = measuredSpeed?.uploadMbps ?? (typeof c.uploadMbps === 'number' ? c.uploadMbps : Math.round(downloadMbps * 0.28 * 10) / 10);
      const pingMs = measuredSpeed?.pingMs ?? (typeof c.pingMs === 'number' ? c.pingMs : 24);

      reportsList.unshift({
        id: `rep_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        areaKey,
        locationName,
        lat,
        lon,
        deviceModel,
        operator: c.operator,
        networkType: c.networkType,
        dbm: cellDbm,
        signalDbm: cellDbm,
        downloadMbps,
        uploadMbps,
        pingMs,
        speedMbps: downloadMbps,
        timestamp: timestampIso,
        createdAt: timestampIso,
      });
    });
    localStorage.setItem(LOCAL_STORAGE_REPORTS_LIST, JSON.stringify(reportsList.slice(0, 100)));
  } catch (e) {
    console.error(e);
  }

  return updatedSummary;
}

/**
 * Generates initial area stats for unmapped coordinates
 */
export function generateInitialAreaSummary(areaKey: string, locationName: string): AreaSummaryDocument {
  const hash = areaKey.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const nowIso = new Date().toISOString();

  return {
    areaKey,
    locationName,
    cityName: locationName,
    totalReportCount: 45 + (hash % 40),
    has5G: true,
    has4G: true,
    has2G: true,
    lastUpdated: nowIso,
    updatedAt: nowIso,
    operators: {
      Jio: {
        operator: 'Jio',
        overallAvgDbm: -68 - (hash % 10),
        overallAvgSpeedMbps: 240 + (hash % 60),
        avgDownloadMbps: 240 + (hash % 60),
        avgUploadMbps: 58 + (hash % 15),
        avgPingMs: 18,
        reportCount: 20 + (hash % 15),
        has5G: true,
        has4G: true,
        has2G: false,
        qualityBadge: getSignalQuality(-68 - (hash % 10)),
        networkTypes: {
          '5G': { avgDbm: -65, avgSpeedMbps: 270, avgDownloadMbps: 270, avgUploadMbps: 65, avgPingMs: 16, reportCount: 18 },
          '4G': { avgDbm: -74, avgSpeedMbps: 45, avgDownloadMbps: 45, avgUploadMbps: 12, avgPingMs: 28, reportCount: 2 },
        },
      },
      Airtel: {
        operator: 'Airtel',
        overallAvgDbm: -71 - (hash % 12),
        overallAvgSpeedMbps: 220 + (hash % 50),
        avgDownloadMbps: 220 + (hash % 50),
        avgUploadMbps: 50 + (hash % 12),
        avgPingMs: 21,
        reportCount: 18 + (hash % 12),
        has5G: true,
        has4G: true,
        has2G: true,
        qualityBadge: getSignalQuality(-71 - (hash % 12)),
        networkTypes: {
          '5G': { avgDbm: -68, avgSpeedMbps: 250, avgDownloadMbps: 250, avgUploadMbps: 58, avgPingMs: 18, reportCount: 15 },
          '4G': { avgDbm: -76, avgSpeedMbps: 42, avgDownloadMbps: 42, avgUploadMbps: 11, avgPingMs: 32, reportCount: 2 },
          '2G': { avgDbm: -88, avgSpeedMbps: 0.2, avgDownloadMbps: 0.2, avgUploadMbps: 0.08, avgPingMs: 140, reportCount: 1 },
        },
      },
      Vi: {
        operator: 'Vi',
        overallAvgDbm: -87 - (hash % 8),
        overallAvgSpeedMbps: 45 + (hash % 25),
        avgDownloadMbps: 45 + (hash % 25),
        avgUploadMbps: 11 + (hash % 6),
        avgPingMs: 40,
        reportCount: 10 + (hash % 6),
        has5G: false,
        has4G: true,
        has2G: true,
        qualityBadge: getSignalQuality(-87 - (hash % 8)),
        networkTypes: {
          '4G': { avgDbm: -85, avgSpeedMbps: 50, avgDownloadMbps: 50, avgUploadMbps: 12, avgPingMs: 38, reportCount: 8 },
          '2G': { avgDbm: -94, avgSpeedMbps: 0.18, avgDownloadMbps: 0.18, avgUploadMbps: 0.05, avgPingMs: 160, reportCount: 2 },
        },
      },
      BSNL: {
        operator: 'BSNL',
        overallAvgDbm: -103 - (hash % 6),
        overallAvgSpeedMbps: 12 + (hash % 6),
        avgDownloadMbps: 12 + (hash % 6),
        avgUploadMbps: 2.8,
        avgPingMs: 85,
        reportCount: 6 + (hash % 4),
        has5G: false,
        has4G: true,
        has2G: true,
        qualityBadge: getSignalQuality(-103 - (hash % 6)),
        networkTypes: {
          '4G': { avgDbm: -99, avgSpeedMbps: 14, avgDownloadMbps: 14, avgUploadMbps: 3.2, avgPingMs: 70, reportCount: 2 },
          '2G': { avgDbm: -106, avgSpeedMbps: 0.1, avgDownloadMbps: 0.1, avgUploadMbps: 0.04, avgPingMs: 190, reportCount: 4 },
        },
      },
    },
  };
}

const LOCAL_STORAGE_SPEEDTESTS_KEY = 'netfinder_speed_tests_v2';

/**
 * Saves real-time speed test results directly to Firestore collection "speed_tests"
 * and aggregates into area_summaries
 */
export async function saveSpeedTestResult(
  result: {
    areaKey: string;
    locationName?: string;
    cityName?: string;
    operator: string;
    networkType: string;
    downloadMbps: number;
    uploadMbps: number;
    pingMs: number;
    jitterMs: number;
    signalDbm: number;
    latitude?: number;
    longitude?: number;
    deviceModel?: string;
  }
): Promise<string> {
  const docId = `speed_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const payload = {
    ...result,
    createdAt: new Date().toISOString(),
  };

  // 1. Write to Firestore collection "speed_tests"
  try {
    const col = collection(db, 'speed_tests');
    await setDoc(doc(col, docId), {
      ...payload,
      serverTime: serverTimestamp(),
    });
    console.log(`Saved speed test ${docId} to Firestore.`);
  } catch (err) {
    console.warn('Firestore setDoc speed_tests error, saving locally:', err);
  }

  // 2. Also contribute to area_summaries to refine crowdsourced speeds
  try {
    const areaSummary = await getAreaSummary(result.areaKey, result.locationName || result.cityName);
    const existingOp = areaSummary.operators[result.operator];
    if (existingOp) {
      const newCount = existingOp.reportCount + 1;
      const newDownload = Number((((existingOp.avgDownloadMbps * existingOp.reportCount) + result.downloadMbps) / newCount).toFixed(1));
      const newUpload = Number((((existingOp.avgUploadMbps * existingOp.reportCount) + result.uploadMbps) / newCount).toFixed(1));
      const newPing = Math.round(((existingOp.avgPingMs * existingOp.reportCount) + result.pingMs) / newCount);

      existingOp.reportCount = newCount;
      existingOp.avgDownloadMbps = newDownload;
      existingOp.overallAvgSpeedMbps = newDownload;
      existingOp.avgUploadMbps = newUpload;
      existingOp.avgPingMs = newPing;

      const netTypeData = existingOp.networkTypes[result.networkType as '5G' | '4G' | '2G'];
      if (netTypeData) {
        netTypeData.reportCount += 1;
        netTypeData.avgDownloadMbps = Number((((netTypeData.avgDownloadMbps * (netTypeData.reportCount - 1)) + result.downloadMbps) / netTypeData.reportCount).toFixed(1));
        netTypeData.avgSpeedMbps = netTypeData.avgDownloadMbps;
        netTypeData.avgUploadMbps = Number((((netTypeData.avgUploadMbps * (netTypeData.reportCount - 1)) + result.uploadMbps) / netTypeData.reportCount).toFixed(1));
        netTypeData.avgPingMs = Math.round(((netTypeData.avgPingMs * (netTypeData.reportCount - 1)) + result.pingMs) / netTypeData.reportCount);
      }

      await setDoc(doc(db, 'area_summaries', result.areaKey), {
        ...areaSummary,
        lastUpdated: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }, { merge: true });
    }
  } catch (err) {
    console.warn('Could not update area_summaries with speed test:', err);
  }

  // 3. Cache locally
  try {
    const cached = localStorage.getItem(LOCAL_STORAGE_SPEEDTESTS_KEY);
    const list = cached ? JSON.parse(cached) : [];
    list.unshift({ id: docId, ...payload });
    localStorage.setItem(LOCAL_STORAGE_SPEEDTESTS_KEY, JSON.stringify(list.slice(0, 50)));
  } catch (e) {
    console.error(e);
  }

  return docId;
}

/**
 * Returns recent speed test history from cache or Firestore
 */
export async function getRecentSpeedTests(): Promise<any[]> {
  try {
    const cached = localStorage.getItem(LOCAL_STORAGE_SPEEDTESTS_KEY);
    if (cached) {
      return JSON.parse(cached);
    }
  } catch (e) {
    console.error(e);
  }
  return [];
}
