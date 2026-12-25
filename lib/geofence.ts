// Site geofence check-in engine (SPEC S5.4 Step 0 & B8)

export const DEFAULT_GEOFENCE_RADIUS_M = 100;
export const MAX_ACCEPTABLE_ACCURACY_M = 100;
export const MAX_PLAUSIBLE_SPEED_MPS = 120; // > ~430 km/h flags an impossible jump

export type CheckInInput = {
  lat: number;
  lng: number;
  accuracyM: number;
  siteLat: number;
  siteLng: number;
  radiusM?: number;
  timestampIso?: string;
  isOffline?: boolean;
  previousCheckIn?: {
    lat: number;
    lng: number;
    timestampIso: string;
  } | null;
};

export type CheckInResult = {
  outcome: "inside" | "outside" | "poor_accuracy";
  distanceM: number;
  accuracyM: number;
  checkinOk: boolean;
  requiresAwayReason: boolean;
  locationFlag: string | null;
  timestampIso: string;
  lat: number;
  lng: number;
  pendingSync: boolean;
  message: string;
};

/** Great-circle distance in metres between two WGS-84 coordinates. */
export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function evaluateCheckIn(input: CheckInInput): CheckInResult {
  const radiusM = input.radiusM ?? DEFAULT_GEOFENCE_RADIUS_M;
  const timestampIso = input.timestampIso ?? new Date().toISOString();
  const pendingSync = Boolean(input.isOffline);
  const distanceM = Math.round(
    haversineDistanceMeters(input.lat, input.lng, input.siteLat, input.siteLng),
  );

  // 1. Reject poor GPS accuracy politely and offer retry
  if (!Number.isFinite(input.accuracyM) || input.accuracyM > MAX_ACCEPTABLE_ACCURACY_M) {
    return {
      outcome: "poor_accuracy",
      distanceM,
      accuracyM: Math.round(input.accuracyM),
      checkinOk: false,
      requiresAwayReason: false,
      locationFlag: "poor_accuracy",
      timestampIso,
      lat: input.lat,
      lng: input.lng,
      pendingSync,
      message: `GPS accuracy is too weak (±${Math.round(input.accuracyM)} m). Step into open sky and tap Retry.`,
    };
  }

  // 2. Detect suspicious location data (null-island 0,0, exact 0 accuracy, or impossible jump)
  let suspicious = false;
  if ((input.lat === 0 && input.lng === 0) || input.accuracyM <= 0) {
    suspicious = true;
  } else if (input.previousCheckIn) {
    const prevMs = Date.parse(input.previousCheckIn.timestampIso);
    const currMs = Date.parse(timestampIso);
    const dtSec = Math.abs(currMs - prevMs) / 1000;
    if (dtSec > 0 && dtSec < 3600) {
      const jumpM = haversineDistanceMeters(
        input.previousCheckIn.lat,
        input.previousCheckIn.lng,
        input.lat,
        input.lng,
      );
      if (jumpM / dtSec > MAX_PLAUSIBLE_SPEED_MPS) {
        suspicious = true;
      }
    }
  }

  const timeStr = new Date(timestampIso).toTimeString().slice(0, 5);

  // 3. Inside geofence
  if (distanceM <= radiusM) {
    return {
      outcome: "inside",
      distanceM,
      accuracyM: Math.round(input.accuracyM),
      checkinOk: true,
      requiresAwayReason: false,
      locationFlag: suspicious ? "suspicious_location" : null,
      timestampIso,
      lat: input.lat,
      lng: input.lng,
      pendingSync,
      message: pendingSync
        ? `Checked in ${timeStr} · inside site geofence (saved offline)`
        : `Checked in ${timeStr} · inside site geofence`,
    };
  }

  // 4. Outside geofence: require reason & flag "submitted away from site"
  return {
    outcome: "outside",
    distanceM,
    accuracyM: Math.round(input.accuracyM),
    checkinOk: false,
    requiresAwayReason: true,
    locationFlag: suspicious ? "submitted_away_from_site,suspicious_location" : "submitted_away_from_site",
    timestampIso,
    lat: input.lat,
    lng: input.lng,
    pendingSync,
    message: `Outside site geofence (${distanceM} m away) · flagged submitted away from site`,
  };
}
