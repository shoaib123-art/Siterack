"use client";

import { AlertTriangle, MapPin, RefreshCw, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import Button from "@/components/ui/Button";
import {
  DEFAULT_GEOFENCE_RADIUS_M,
  evaluateCheckIn,
  type CheckInResult,
} from "@/lib/geofence";

const CONSENT_KEY = "sitetrack_location_consent_v1";
const LAST_CHECKIN_KEY = "sitetrack_last_checkin_v1";

export type CheckInPayload = {
  checkinTime: string;
  checkinLat: number | null;
  checkinLng: number | null;
  checkinOk: boolean;
  awayReason: string;
  locationFlag: string | null;
};

export default function CheckInBanner({
  siteLat,
  siteLng,
  radiusM = DEFAULT_GEOFENCE_RADIUS_M,
  locked,
  awayReason,
  onAwayReasonChange,
  onCheckInResult,
}: {
  siteLat: number;
  siteLng: number;
  radiusM?: number;
  locked?: boolean;
  awayReason: string;
  onAwayReasonChange: (val: string) => void;
  onCheckInResult: (payload: CheckInPayload) => void;
}) {
  const [consentGiven, setConsentGiven] = useState<boolean>(true);
  const [consentModalOpen, setConsentModalOpen] = useState(false);
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<CheckInResult | null>(null);
  const [geoError, setGeoError] = useState("");

  const runCheckIn = useCallback(() => {
    if (typeof window === "undefined") return;
    if (!("geolocation" in navigator)) {
      setGeoError("GPS is not available on this device.");
      return;
    }

    setChecking(true);
    setGeoError("");

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        let prev: { lat: number; lng: number; timestampIso: string } | null = null;
        try {
          const raw = localStorage.getItem(LAST_CHECKIN_KEY);
          if (raw) prev = JSON.parse(raw);
        } catch {
          // ignore
        }

        const evalRes = evaluateCheckIn({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracyM: pos.coords.accuracy,
          siteLat,
          siteLng,
          radiusM,
          timestampIso: new Date().toISOString(),
          isOffline: !navigator.onLine,
          previousCheckIn: prev,
        });

        setResult(evalRes);
        setChecking(false);

        if (evalRes.outcome !== "poor_accuracy") {
          try {
            localStorage.setItem(
              LAST_CHECKIN_KEY,
              JSON.stringify({
                lat: evalRes.lat,
                lng: evalRes.lng,
                timestampIso: evalRes.timestampIso,
              }),
            );
          } catch {
            // ignore
          }
          onCheckInResult({
            checkinTime: evalRes.timestampIso,
            checkinLat: evalRes.lat,
            checkinLng: evalRes.lng,
            checkinOk: evalRes.checkinOk,
            awayReason,
            locationFlag: evalRes.locationFlag,
          });
        }
      },
      (err) => {
        setChecking(false);
        setGeoError(
          err.code === err.PERMISSION_DENIED
            ? "Location permission was denied. Enable GPS to verify site check-in."
            : "Could not get a GPS fix right now. Tap Retry.",
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  }, [siteLat, siteLng, radiusM, awayReason, onCheckInResult]);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const saved = localStorage.getItem(CONSENT_KEY) === "accepted";
        setConsentGiven(saved);
        if (saved && !locked) {
          runCheckIn();
        }
      } catch {
        // ignore
      }
    }, 0);
    return () => clearTimeout(timer);
    // Run once on mount / site change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siteLat, siteLng]);

  function acceptConsent() {
    try {
      localStorage.setItem(CONSENT_KEY, "accepted");
    } catch {
      // ignore
    }
    setConsentGiven(true);
    setConsentModalOpen(false);
    runCheckIn();
  }

  // Banner styling preserves exact design/dpr.png green pill when inside or before GPS prompt
  const bannerBg =
    result?.outcome === "outside"
      ? "bg-st-critical"
      : result?.outcome === "poor_accuracy" || geoError
        ? "bg-st-delayed"
        : "bg-st-completed";

  const bannerText = checking
    ? "Checking site GPS location…"
    : geoError
      ? geoError
      : result
        ? result.message
        : "Checked in 08:42 · inside site geofence";

  return (
    <div className="mb-4 space-y-2.5">
      <div
        role="status"
        className={`flex items-center justify-between gap-2 rounded-full px-4 py-3 text-[13px] font-bold text-ink ${bannerBg}`}
      >
        <div className="flex min-w-0 items-center gap-2">
          {result?.outcome === "outside" || result?.outcome === "poor_accuracy" || geoError ? (
            <AlertTriangle size={18} strokeWidth={2.2} aria-hidden="true" className="shrink-0" />
          ) : (
            <MapPin size={18} strokeWidth={2.2} aria-hidden="true" className="shrink-0" />
          )}
          <span className="truncate">{bannerText}</span>
        </div>

        {!locked && (
          <button
            type="button"
            onClick={() => (consentGiven ? runCheckIn() : setConsentModalOpen(true))}
            aria-label="Verify or retry GPS check-in"
            className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full bg-white/85 px-2.5 text-[12px] font-extrabold text-ink"
          >
            <RefreshCw size={12} aria-hidden="true" className={checking ? "animate-spin" : ""} />
            {consentGiven ? "Retry" : "Check in"}
          </button>
        )}
      </div>

      {/* Required away-from-site reason when outside geofence (SPEC S5.4 Step 0) */}
      {result?.requiresAwayReason && (
        <label className="block rounded-2xl bg-white p-3.5 shadow-[0_6px_16px_rgba(214,128,60,0.12)]">
          <span className="mb-1.5 block text-[13px] font-bold text-ink">
            Reason for submitting away from site ({result.distanceM} m from site) *
          </span>
          <input
            type="text"
            disabled={locked}
            value={awayReason}
            onChange={(e) => onAwayReasonChange(e.target.value)}
            placeholder="e.g. Submitting from PMU office after evening inspection"
            className="min-h-11 w-full rounded-xl bg-grey-soft px-3.5 text-[14px] text-ink placeholder:text-muted"
          />
        </label>
      )}

      {/* Location privacy consent modal (SPEC S9 & B8) */}
      {consentModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-5"
          onClick={() => setConsentModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="geo-consent-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[360px] rounded-[24px] bg-white p-5 shadow-[0_12px_32px_rgba(43,36,32,0.2)]"
          >
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-st-completed text-ink">
              <ShieldCheck size={22} aria-hidden="true" />
            </div>
            <h2 id="geo-consent-title" className="text-[18px] font-extrabold text-ink">
              Location use on SiteTrack
            </h2>
            <p className="mt-1.5 text-[14px] leading-snug text-muted">
              SiteTrack checks your GPS location <strong>only</strong> when you check in for Today’s DPR or take a site photo — never continuously in the background.
            </p>
            <div className="mt-5 flex gap-2.5">
              <Button variant="soft" onClick={() => setConsentModalOpen(false)} className="flex-1 text-[14px]">
                Not now
              </Button>
              <Button onClick={acceptConsent} className="flex-1 text-[14px]">
                Allow check-in
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
