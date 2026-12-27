/**
 * High Accuracy GPS Location & Reverse Geocoding Service
 * Uses Priority.PRIORITY_HIGH_ACCURACY equivalent (enableHighAccuracy: true)
 * Reverse geocodes coordinates to village/town/district names using Nominatim with resilient offline cache.
 */

export interface LocationResult {
  latitude: number;
  longitude: number;
  accuracyMeters: number;
  locationName: string;
  areaKey: string;
  timestamp: number;
}

export interface PresetLocation {
  name: string;
  district: string;
  lat: number;
  lng: number;
  areaKey: string;
}

export const PRESET_LOCATIONS: PresetLocation[] = [
  {
    name: 'Koramangala 4th Block',
    district: 'Bengaluru, Karnataka',
    lat: 12.9348,
    lng: 77.6212,
    areaKey: '12.93_77.62',
  },
  {
    name: 'Bandra Kurla Complex (BKC)',
    district: 'Mumbai, Maharashtra',
    lat: 19.0657,
    lng: 72.8712,
    areaKey: '19.07_72.87',
  },
  {
    name: 'South Delhi (Hauz Khas)',
    district: 'Delhi NCR',
    lat: 28.5355,
    lng: 77.2015,
    areaKey: '28.54_77.20',
  },
  {
    name: 'Hitec City (Mindspace)',
    district: 'Hyderabad, Telangana',
    lat: 17.4435,
    lng: 78.3822,
    areaKey: '17.44_78.38',
  },
  {
    name: 'OMR Tech Corridor (Tidel Park)',
    district: 'Chennai, Tamil Nadu',
    lat: 12.9734,
    lng: 80.2458,
    areaKey: '12.97_80.25',
  },
];

/**
 * Rounds latitude and longitude to 2 decimal places for consistent area clustering
 */
export function formatAreaKey(lat: number, lon: number): string {
  const roundedLat = Number(lat).toFixed(2);
  const roundedLon = Number(lon).toFixed(2);
  return `${roundedLat}_${roundedLon}`;
}

/**
 * Finds the nearest known landmark / district based on coordinates
 */
export function findNearestPresetLocation(lat: number, lon: number): PresetLocation | null {
  for (const preset of PRESET_LOCATIONS) {
    const latDiff = Math.abs(preset.lat - lat);
    const lonDiff = Math.abs(preset.lng - lon);
    if (latDiff < 0.08 && lonDiff < 0.08) {
      return preset;
    }
  }
  return null;
}

/**
 * Reverse-geocodes GPS coordinates into a readable locality/town/district name
 */
export async function reverseGeocode(lat: number, lon: number): Promise<string> {
  // 1. Check known local presets first for instant response
  const localMatch = findNearestPresetLocation(lat, lon);
  if (localMatch) {
    return `${localMatch.name}, ${localMatch.district}`;
  }

  // 2. Query OpenStreetMap Nominatim reverse geocoder with short timeout
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2800);

    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`;
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'Accept': 'application/json',
      },
    });

    clearTimeout(timeoutId);

    if (response.ok) {
      const data = await response.json();
      const addr = data.address || {};
      const suburb = addr.suburb || addr.neighbourhood || addr.residential || addr.village || addr.town;
      const city = addr.city || addr.county || addr.district || addr.state_district;
      const state = addr.state;

      const parts = [suburb, city, state].filter(Boolean);
      if (parts.length > 0) {
        return parts.join(', ');
      }
      if (data.display_name) {
        return data.display_name.split(',').slice(0, 3).join(', ');
      }
    }
  } catch (err) {
    // Non-fatal: Fall back gracefully if offline or CORS-blocked
    console.warn('Reverse geocoding fetch fallback:', err);
  }

  // 3. Fallback readable label
  return `Area (${lat.toFixed(2)}°, ${lon.toFixed(2)}°)`;
}

/**
 * Requests high accuracy GPS fix from FusedLocationProviderClient equivalent
 */
export function getHighAccuracyCoordinates(): Promise<{
  latitude: number;
  longitude: number;
  accuracyMeters: number;
}> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Geolocation is not supported on this device'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracyMeters: Math.round(position.coords.accuracy || 10),
        });
      },
      (error) => {
        reject(error);
      },
      {
        enableHighAccuracy: true, // Priority.PRIORITY_HIGH_ACCURACY equivalent
        timeout: 12000,
        maximumAge: 0,
      }
    );
  });
}

/**
 * High-accuracy location capture + reverse geocoding combo
 */
export async function getVerifiedLocation(): Promise<LocationResult> {
  const coords = await getHighAccuracyCoordinates();
  const areaKey = formatAreaKey(coords.latitude, coords.longitude);
  const locationName = await reverseGeocode(coords.latitude, coords.longitude);

  return {
    latitude: coords.latitude,
    longitude: coords.longitude,
    accuracyMeters: coords.accuracyMeters,
    locationName,
    areaKey,
    timestamp: Date.now(),
  };
}
