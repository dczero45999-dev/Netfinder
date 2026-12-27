/**
 * Pure calculation logic and helpers for NetFinder real-time Speed Test
 */

export interface SpeedTestResult {
  id?: string;
  areaKey: string;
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
  rating?: string;
  timestamp: string;
}

export type SpeedTestPhase = 'idle' | 'ping' | 'download' | 'upload' | 'completed';

export interface SpeedTestLiveSample {
  phase: SpeedTestPhase;
  currentMbps: number;
  progressPercent: number; // 0 to 100
  pingMs: number;
  jitterMs: number;
}

/**
 * Returns qualitative capability rating based on measured download Mbps & latency
 */
export function getSpeedRating(
  downloadMbps: number,
  pingMs: number
): { title: string; desc: string; badge: string; color: string } {
  if (downloadMbps >= 200 && pingMs <= 35) {
    return {
      title: 'Ultra 5G Gigabit',
      desc: 'Flawless 8K HDR streaming, cloud gaming, & instantaneous downloads.',
      badge: 'Tier 1 - Ultra',
      color: '#10B981', // Emerald
    };
  }
  if (downloadMbps >= 100) {
    return {
      title: 'Blazing Fast 5G',
      desc: 'Seamless 4K video conferencing, low-latency streaming & instant downloads.',
      badge: 'Tier 2 - Fast',
      color: '#3B82F6', // Blue
    };
  }
  if (downloadMbps >= 35) {
    return {
      title: 'Reliable 4G LTE',
      desc: 'High-definition 1080p video streaming, web browsing, & multi-device hotspot.',
      badge: 'Tier 3 - Standard',
      color: '#8B5CF6', // Purple
    };
  }
  if (downloadMbps >= 10) {
    return {
      title: 'Moderate Mobile Web',
      desc: 'Standard audio calls, social feeds, and light video streaming.',
      badge: 'Tier 4 - Basic',
      color: '#F59E0B', // Amber
    };
  }
  return {
    title: 'Cell Edge / 2G GSM',
    desc: 'Voice calls and text messaging. Video streaming will experience buffering.',
    badge: 'Tier 5 - Minimal',
    color: '#EF4444', // Red
  };
}

/**
 * Maps Mbps to speedometer needle rotation angle in degrees (-110 deg to +110 deg).
 * Max gauge reference scale: 500 Mbps.
 */
export function calculateSpeedometerAngle(mbps: number, maxScale: number = 500): number {
  const clamped = Math.max(0, Math.min(maxScale, mbps));
  // Map 0 -> -110 deg, maxScale -> +110 deg (total 220 deg sweep)
  const fraction = clamped / maxScale;
  return -110 + fraction * 220;
}

/**
 * Formats speed number with 1 decimal place
 */
export function formatSpeed(mbps: number): string {
  if (mbps >= 100) return Math.round(mbps).toString();
  return mbps.toFixed(1);
}
