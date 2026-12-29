/**
 * Fast 2-Stage Progressive Iraqi GPS & Map Location Engine.
 * - Stage 0 (0ms): Warm session cache if < 90s old while refreshing silently.
 * - Stage 1 (~80–250ms): Instant OS-cached / Wi-Fi / Cell-tower lock (enableHighAccuracy: false).
 * - Stage 2 (parallel, up to 3.5s): High-accuracy GNSS watchPosition refinement until <= 20m.
 * - Zero false timeouts indoors when Stage 1 already succeeded.
 */

const CACHE_KEY = 'maazab_fast_gps_v1';
const CACHE_TTL_MS = 90_000;

let memoryFix = null;
const streetCache = new Map();

export function getWarmCachedGps() {
  const now = Date.now();
  if (memoryFix && now - memoryFix.timestamp < CACHE_TTL_MS) {
    return memoryFix;
  }
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      Number.isFinite(parsed.lat) &&
      Number.isFinite(parsed.lng) &&
      now - Number(parsed.timestamp || 0) < CACHE_TTL_MS
    ) {
      memoryFix = parsed;
      return parsed;
    }
  } catch {
    // ignore storage restrictions
  }
  return null;
}

function saveWarmGps(fix) {
  memoryFix = fix;
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(fix));
  } catch {
    // ignore storage restrictions
  }
}

export function locateFastGps({
  onFix,
  onError,
  refineDurationMs = 3500,
  targetAccuracyM = 20,
} = {}) {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    onError?.('المتصفح لا يدعم GPS — حدّد موقعك من الخريطة أو الصق رابط Google Maps', 0);
    return () => {};
  }

  let cancelled = false;
  let watchId = null;
  let refineTimer = null;
  let gotAnyFix = false;
  let bestAccuracy = Infinity;
  let lastEmittedLat = null;
  let lastEmittedLng = null;
  let coarseFinished = false;
  let highFinished = false;
  let lastErrCode = 0;

  const movedMeters = (lat1, lng1, lat2, lng2) => {
    if (lat1 === null || lng1 === null) return Infinity;
    const dLat = (lat2 - lat1) * 111320;
    const dLng = (lng2 - lng1) * 111320 * Math.cos((lat1 * Math.PI) / 180);
    return Math.hypot(dLat, dLng);
  };

  const stopWatch = () => {
    if (watchId !== null) {
      try {
        navigator.geolocation.clearWatch(watchId);
      } catch {
        // ignore
      }
      watchId = null;
    }
    if (refineTimer) {
      clearTimeout(refineTimer);
      refineTimer = null;
    }
  };

  const emitErrorIfNone = () => {
    if (cancelled || gotAnyFix || !coarseFinished || !highFinished) return;
    if (lastErrCode === 1) {
      onError?.('تم رفض صلاحية الموقع — فعّل الموقع من إعدادات المتصفح أو حرّك الدبوس على الخريطة', 1);
    } else {
      onError?.('إشارة الـ GPS ضعيفة داخل المبنى — حرّك الدبوس على الخريطة أو الصق رابط Google Maps', lastErrCode || 3);
    }
  };

  const acceptPosition = (pos, isHigh) => {
    if (cancelled || !pos?.coords) return;
    const lat = Number(pos.coords.latitude.toFixed(6));
    const lng = Number(pos.coords.longitude.toFixed(6));
    const accuracy = Math.max(1, Math.round(Number(pos.coords.accuracy) || 50));

    // Emit immediately if first fix, materially sharper, OR user moved > 20m
    const movedM = movedMeters(lastEmittedLat, lastEmittedLng, lat, lng);
    if (!gotAnyFix || accuracy < bestAccuracy - 4 || movedM > 20) {
      gotAnyFix = true;
      bestAccuracy = Math.min(bestAccuracy, accuracy);
      lastEmittedLat = lat;
      lastEmittedLng = lng;
      const fix = {
        lat,
        lng,
        accuracy,
        isRefined: Boolean(isHigh || accuracy <= 35),
        timestamp: Date.now(),
      };
      saveWarmGps(fix);
      onFix?.(fix);
    }

    if (isHigh && accuracy <= targetAccuracyM) {
      highFinished = true;
      stopWatch();
    }
  };

  // Stage 0: Instant 0ms warm cache hit (still refreshes silently in background)
  const warm = getWarmCachedGps();
  if (warm) {
    gotAnyFix = true;
    bestAccuracy = warm.accuracy || 45;
    lastEmittedLat = warm.lat;
    lastEmittedLng = warm.lng;
    onFix?.({ ...warm, fromCache: true });
  }

  // Stage 1: Instant coarse/network/OS-cache lock (~80-250ms indoors!)
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      coarseFinished = true;
      acceptPosition(pos, false);
    },
    (err) => {
      coarseFinished = true;
      if (err?.code) lastErrCode = err.code;
      if (err?.code === 1) {
        // Permission denied — no need to wait for high-accuracy watch
        highFinished = true;
        stopWatch();
      }
      emitErrorIfNone();
    },
    { enableHighAccuracy: false, maximumAge: 300_000, timeout: 2500 }
  );

  // Stage 2: Parallel high-accuracy GNSS precision stream (auto-stops after 3.5s or <= 20m)
  try {
    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        acceptPosition(pos, true);
      },
      (err) => {
        if (err?.code) lastErrCode = err.code;
        highFinished = true;
        stopWatch();
        emitErrorIfNone();
      },
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 7000 }
    );
  } catch {
    highFinished = true;
    emitErrorIfNone();
  }

  refineTimer = setTimeout(() => {
    highFinished = true;
    stopWatch();
    emitErrorIfNone();
  }, refineDurationMs);

  return () => {
    cancelled = true;
    stopWatch();
  };
}

function validCoords(lat, lng) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
}

/**
 * 0ms client-side coordinate extractor for full Google Maps, Waze, Apple Maps,
 * WhatsApp shared location snippets, and raw "lat, lng" pairs.
 * Returns null for shortened links (e.g. maps.app.goo.gl/...) so caller falls back to server resolver.
 */
export function extractCoordsClientSide(rawText) {
  const str = String(rawText || '').trim();
  if (!str) return null;

  const rawPair = str.match(/^\s*(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})\s*$/);
  if (rawPair) return validCoords(Number(rawPair[1]), Number(rawPair[2]));

  const patterns = [
    /@(-?\d{1,2}\.\d{3,}),(-?\d{1,3}\.\d{3,})/,
    /!3d(-?\d{1,2}\.\d{3,})!4d(-?\d{1,3}\.\d{3,})/,
    /[?&](?:q|ll|destination|center|query)=(-?\d{1,2}\.\d{3,})(?:,|%2C)(-?\d{1,3}\.\d{3,})/i,
    /\/(?:place|search|dir)\/[^/?#]*?(-?\d{1,2}\.\d{3,}),(-?\d{1,3}\.\d{3,})/,
  ];

  for (const re of patterns) {
    const m = str.match(re);
    if (m) {
      const ok = validCoords(Number(m[1]), Number(m[2]));
      if (ok) return ok;
    }
  }
  return null;
}

/**
 * Non-blocking Arabic street/landmark hint for Baghdad coordinates (cached, 2.5s timeout).
 */
export async function reverseGeocodeStreetAr(coords) {
  if (!coords || !Number.isFinite(coords.lat) || !Number.isFinite(coords.lng)) return '';
  const key = `${coords.lat.toFixed(4)},${coords.lng.toFixed(4)}`;
  if (streetCache.has(key)) return streetCache.get(key);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${coords.lat}&lon=${coords.lng}&zoom=18&accept-language=ar`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return '';
    const data = await res.json();
    const a = data?.address || {};
    const parts = [
      a.road || a.pedestrian || a.residential || data?.name || '',
      a.neighbourhood || a.quarter || a.suburb || '',
    ]
      .map((s) => String(s || '').trim())
      .filter((s, idx, arr) => s && arr.indexOf(s) === idx);
    const label = parts.slice(0, 2).join(' · ').slice(0, 90);
    streetCache.set(key, label);
    return label;
  } catch {
    return '';
  } finally {
    clearTimeout(timer);
  }
}
