// Automated tests for B8 – Geofenced check-in (inside, outside 500m, poor accuracy, suspicious jump, offline)
import assert from "node:assert/strict";

const R = 6_371_000;
const toRad = (deg) => (deg * Math.PI) / 180;
function haversineDistanceMeters(lat1, lng1, lat2, lng2) {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function evaluateCheckIn({
  lat,
  lng,
  accuracyM,
  siteLat,
  siteLng,
  radiusM = 100,
  timestampIso = "2026-12-18T03:42:00.000Z",
  isOffline = false,
  previousCheckIn = null,
}) {
  const distanceM = Math.round(haversineDistanceMeters(lat, lng, siteLat, siteLng));
  if (!Number.isFinite(accuracyM) || accuracyM > 100) {
    return { outcome: "poor_accuracy", checkinOk: false, requiresAwayReason: false, locationFlag: "poor_accuracy", distanceM, timestampIso, pendingSync: isOffline };
  }
  let suspicious = (lat === 0 && lng === 0) || accuracyM <= 0;
  if (!suspicious && previousCheckIn) {
    const dtSec = Math.abs(Date.parse(timestampIso) - Date.parse(previousCheckIn.timestampIso)) / 1000;
    if (dtSec > 0 && dtSec < 3600) {
      const jumpM = haversineDistanceMeters(previousCheckIn.lat, previousCheckIn.lng, lat, lng);
      if (jumpM / dtSec > 120) suspicious = true;
    }
  }
  if (distanceM <= radiusM) {
    return { outcome: "inside", checkinOk: true, requiresAwayReason: false, locationFlag: suspicious ? "suspicious_location" : null, distanceM, timestampIso, pendingSync: isOffline };
  }
  return {
    outcome: "outside",
    checkinOk: false,
    requiresAwayReason: true,
    locationFlag: suspicious ? "submitted_away_from_site,suspicious_location" : "submitted_away_from_site",
    distanceM,
    timestampIso,
    pendingSync: isOffline,
  };
}

const SITE = { lat: 34.0151, lng: 71.9747, radiusM: 100 };

// Test 1: Inside site geofence (~22 m away)
const inside = evaluateCheckIn({
  lat: 34.0153,
  lng: 71.9747,
  accuracyM: 12,
  siteLat: SITE.lat,
  siteLng: SITE.lng,
});
assert.equal(inside.outcome, "inside");
assert.equal(inside.checkinOk, true);
assert.equal(inside.requiresAwayReason, false);
assert.equal(inside.locationFlag, null);
console.log(`PASS Test 1 (inside): distance=${inside.distanceM}m, ok=${inside.checkinOk}`);

// Test 2: Outside site geofence (~500 m away)
const outside = evaluateCheckIn({
  lat: 34.0196,
  lng: 71.9747,
  accuracyM: 15,
  siteLat: SITE.lat,
  siteLng: SITE.lng,
});
assert.equal(outside.outcome, "outside");
assert.equal(outside.checkinOk, false);
assert.equal(outside.requiresAwayReason, true);
assert.equal(outside.locationFlag, "submitted_away_from_site");
assert.ok(outside.distanceM >= 450 && outside.distanceM <= 550);
console.log(`PASS Test 2 (outside ~500m): distance=${outside.distanceM}m, flag=${outside.locationFlag}`);

// Test 3: Poor GPS accuracy (±180 m)
const poor = evaluateCheckIn({
  lat: 34.0151,
  lng: 71.9747,
  accuracyM: 180,
  siteLat: SITE.lat,
  siteLng: SITE.lng,
});
assert.equal(poor.outcome, "poor_accuracy");
assert.equal(poor.checkinOk, false);
console.log(`PASS Test 3 (poor accuracy): outcome=${poor.outcome}`);

// Test 4: Offline check-in preserves original timestamp & sets pendingSync
const offline = evaluateCheckIn({
  lat: 34.0151,
  lng: 71.9747,
  accuracyM: 10,
  siteLat: SITE.lat,
  siteLng: SITE.lng,
  timestampIso: "2026-12-18T03:42:00.000Z",
  isOffline: true,
});
assert.equal(offline.outcome, "inside");
assert.equal(offline.pendingSync, true);
assert.equal(offline.timestampIso, "2026-12-18T03:42:00.000Z");
console.log(`PASS Test 4 (offline): pendingSync=${offline.pendingSync}, originalTime=${offline.timestampIso}`);

// Test 5: Suspicious impossible jump (> 120 m/s)
const jump = evaluateCheckIn({
  lat: 34.0151,
  lng: 71.9747,
  accuracyM: 10,
  siteLat: SITE.lat,
  siteLng: SITE.lng,
  timestampIso: "2026-12-18T03:42:30.000Z",
  previousCheckIn: { lat: 33.6844, lng: 73.0479, timestampIso: "2026-12-18T03:42:00.000Z" }, // Islamabad -> Nowshera in 30s
});
assert.equal(jump.locationFlag, "suspicious_location");
console.log(`PASS Test 5 (suspicious jump): flag=${jump.locationFlag}`);

console.log("ALL 5 GEOFENCE TESTS PASSED");
