"use client";

import { useCallback, useEffect, useState } from "react";
import { isCentralILCity } from "../../lib/constants/regions";
import { nearestScopeCity, refinedCityLabel } from "../../lib/regionGeo";

// Only Central IL cities count as a "location" for PuffPrice. An IP lookup
// that lands on an ISP hub (Chicago, San Francisco…) or a GPS fix outside
// the region must NOT relabel the page "deals near <somewhere we don't
// cover>" — that was the #1 complaint pattern in Weedmaps reviews.
function inRegion(city: string | null | undefined): boolean {
  if (!city) return false;
  return isCentralILCity(city.trim().toLowerCase().replace(/\s+/g, "-"));
}

type Source = "gps" | "manual" | "ip";

type Loc = {
  city: string;
  source: Source;
};

const CITY_KEY = "cl_city";
const SRC_KEY = "cl_city_src";
const TS_KEY = "cl_city_ts";
const LAT_KEY = "cl_lat";
const LNG_KEY = "cl_lng";
const DECLINED_KEY = "cl_gps_declined";
const CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24h

// Read the pp_loc cookie that save() writes. Server components read this
// via lib/location.ts — keep shape in sync. Returns null if cookie missing
// or malformed.
function readCookieCity(): string | null {
  if (typeof document === "undefined") return null;
  try {
    const m = document.cookie.match(/(?:^|;\s*)pp_loc=([^;]+)/);
    if (!m) return null;
    const payload = JSON.parse(decodeURIComponent(m[1]));
    return typeof payload?.city === "string" && payload.city.trim() ? payload.city : null;
  } catch {
    return null;
  }
}

/** The saved pp_loc city with how it was found (gps / manual / ip). */
function readCookieLoc(): Loc | null {
  if (typeof document === "undefined") return null;
  try {
    const m = document.cookie.match(/(?:^|;\s*)pp_loc=([^;]+)/);
    if (!m) return null;
    const p = JSON.parse(decodeURIComponent(m[1]));
    if (typeof p?.city !== "string" || !p.city.trim()) return null;
    const source: Source = p.source === "gps" || p.source === "manual" ? p.source : "ip";
    return { city: p.city, source };
  } catch {
    return null;
  }
}

function clearCache() {
  try {
    sessionStorage.removeItem(CITY_KEY);
    sessionStorage.removeItem(SRC_KEY);
    sessionStorage.removeItem(TS_KEY);
    sessionStorage.removeItem(LAT_KEY);
    sessionStorage.removeItem(LNG_KEY);
  } catch {}
}

function readCached(): Loc | null {
  try {
    const city = sessionStorage.getItem(CITY_KEY);
    if (!city) return null;
    // Stale-cache check: if the timestamp is older than 24h, re-detect.
    // Timestamp is missing on caches written before this field was added —
    // treat those as stale too so stale IP detections get one chance to
    // upgrade to GPS.
    const tsRaw = sessionStorage.getItem(TS_KEY);
    const ts = tsRaw ? Number.parseInt(tsRaw, 10) : 0;
    if (!ts || Date.now() - ts > CACHE_MAX_AGE_MS) {
      clearCache();
      return null;
    }
    // Cookie reconciliation: if a fresher pp_loc cookie disagrees with
    // sessionStorage (server edge case: cookie set by a server action,
    // or user switched networks and IP detection ran elsewhere), trust
    // the cookie and drop the cache.
    const cookieCity = readCookieCity();
    if (cookieCity && cookieCity.toLowerCase() !== city.toLowerCase()) {
      clearCache();
      return null;
    }
    const src = (sessionStorage.getItem(SRC_KEY) as Source) || "ip";
    return { city, source: src };
  } catch {}
  return null;
}

function save(loc: Loc, lat?: number, lng?: number) {
  try {
    sessionStorage.setItem(CITY_KEY, loc.city);
    sessionStorage.setItem(SRC_KEY, loc.source);
    sessionStorage.setItem(TS_KEY, String(Date.now()));
    if (lat != null) sessionStorage.setItem(LAT_KEY, String(lat));
    if (lng != null) sessionStorage.setItem(LNG_KEY, String(lng));
  } catch {}
  // Mirror to a cookie so server components (RSC) can read the city
  // without sessionStorage. See lib/location.ts:getServerLocation.
  try {
    const payload: Record<string, string | number> = { city: loc.city, source: loc.source };
    if (lat != null) payload.lat = coarse(lat);
    if (lng != null) payload.lng = coarse(lng);
    const value = encodeURIComponent(JSON.stringify(payload));
    const maxAge = 30 * 24 * 60 * 60; // 30 days
    document.cookie = `pp_loc=${value}; path=/; max-age=${maxAge}; samesite=lax`;
  } catch {}
}

function applyPlaceholder(city: string) {
  if (typeof document === "undefined") return;
  const inputs = document.querySelectorAll<HTMLInputElement>(
    'input[type="search"][name="q"]'
  );
  inputs.forEach((el) => {
    el.setAttribute("placeholder", `Deals near ${city}, IL`);
  });
}

/** Abort a lookup that hasn't answered in GPS_WAIT_MS, so detection never hangs. */
function quickSignal(): AbortSignal | undefined {
  try {
    return typeof AbortSignal !== "undefined" && "timeout" in AbortSignal ? AbortSignal.timeout(GPS_WAIT_MS) : undefined;
  } catch {
    return undefined;
  }
}

/** About half a mile (2 decimal places). Dec 30, 2026: the exact GPS spot stays in this
 *  browser (sessionStorage); the pp_loc cookie, which goes to our server with every page, and
 *  the OpenStreetMap town lookup only ever get this rounded spot (/privacy says so). */
export function coarse(n: number): number {
  return Math.round(n * 100) / 100;
}

async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${coarse(lat)}&lon=${coarse(lng)}&format=json&zoom=12&addressdetails=1`,
      { headers: { "Accept-Language": "en" }, signal: quickSignal() }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const a = data?.address ?? {};
    return a.city || a.town || a.village || a.hamlet || a.county || null;
  } catch {
    return null;
  }
}

async function ipLookup(): Promise<{ city: string | null }> {
  try {
    const res = await fetch("/api/location", { cache: "no-store", signal: quickSignal() });
    if (!res.ok) return { city: null };
    const data = await res.json();
    return { city: data?.city || null };
  } catch {
    return { city: null };
  }
}

/** How long we wait for the browser's location answer before moving on. */
const GPS_WAIT_MS = 4000;

/**
 * GPS with a hard wait. getCurrentPosition's own timeout only starts once the
 * visitor answers the permission prompt, so an unanswered prompt (common on
 * desktop Chrome) would leave "Detecting location…" up forever. After
 * GPS_WAIT_MS we resolve "timeout" and move on; `late` still resolves if they
 * answer afterwards, so a later yes can upgrade the location.
 */
function requestGpsWithin(ms = GPS_WAIT_MS): {
  first: Promise<GeolocationPosition | null | "timeout">;
  late: Promise<GeolocationPosition | null>;
} {
  const late = requestGps();
  const first = Promise.race([
    late,
    new Promise<"timeout">((res) => setTimeout(() => res("timeout"), ms)),
  ]);
  return { first, late };
}

function requestGps(): Promise<GeolocationPosition | null> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(pos),
      () => resolve(null),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 10 * 60 * 1000 }
    );
  });
}

export default function LocationAware() {
  const [loc, setLoc] = useState<Loc | null>(null);
  const [busy, setBusy] = useState(false);
  const [outside, setOutside] = useState<string | null>(null);

  const commit = useCallback((next: Loc, lat?: number, lng?: number, forceOutside = false) => {
    if (forceOutside || !inRegion(next.city)) {
      // Out of region: remember nothing, keep the page on "Central Illinois".
      // Drop any older pp_loc cookie too, so server-rendered picks (the
      // homepage orb) agree with this chip instead of an old city.
      try {
        sessionStorage.removeItem(CITY_KEY);
      } catch {}
      try {
        document.cookie = "pp_loc=; path=/; max-age=0; samesite=lax";
      } catch {}
      setOutside(next.city);
      setLoc(null);
      try {
        window.dispatchEvent(new CustomEvent("cl:location-resolved", { detail: null }));
      } catch {}
      return;
    }
    setOutside(null);
    save(next, lat, lng);
    setLoc(next);
    applyPlaceholder(next.city);
    try {
      window.dispatchEvent(
        new CustomEvent("cl:location-resolved", { detail: next })
      );
    } catch {}
    try {
      const w = window;
      if (typeof w.gtag === "function") {
        w.gtag("event", "location_detected", { method: next.source, city: next.city });
      }
    } catch {}
  }, []);

  const finishUnresolved = useCallback(() => {
    try {
      window.dispatchEvent(
        new CustomEvent("cl:location-resolved", { detail: null })
      );
    } catch {}
  }, []);

  /**
   * Resolve a GPS fix from our own coordinates: inside/outside and the
   * nearest scope city come from lib/regionGeo, never from the reverse
   * geocode. Nominatim only refines the label afterwards (and only to a
   * nearby scope city), so a slow or failed lookup can't push a Peoria
   * user "outside Central Illinois".
   */
  const resolveGps = useCallback(
    async (lat: number, lng: number, isCancelled: () => boolean = () => false): Promise<boolean> => {
      const match = nearestScopeCity(lat, lng);
      if (!match) return false;
      if (!match.inside) {
        // Out of region by distance. Force the outside path even if the
        // geocoder returns a name that collides with a scope city
        // (Springfield, MO; Normal, AL...).
        const label = await reverseGeocode(lat, lng);
        if (isCancelled()) return true;
        commit({ city: label || "your area", source: "gps" }, lat, lng, true);
        return true;
      }
      commit({ city: match.name, source: "gps" }, lat, lng);
      const label = refinedCityLabel(lat, lng, await reverseGeocode(lat, lng));
      if (!isCancelled() && label && label !== match.name) {
        commit({ city: label, source: "gps" }, lat, lng);
      }
      return true;
    },
    [commit]
  );

  const useGps = useCallback(async () => {
    setBusy(true);
    try {
      const pos = await requestGps();
      if (!pos) {
        try {
          sessionStorage.setItem(DECLINED_KEY, "1");
        } catch {}
        return false;
      }
      const { latitude, longitude } = pos.coords;
      return await resolveGps(latitude, longitude);
    } finally {
      setBusy(false);
    }
  }, [resolveGps]);

  // Initial detection on mount
  useEffect(() => {
    let cancelled = false;

    (async () => {
      const cachedRaw = readCached();
      // A new tab has no session cache but may carry the pp_loc cookie the
      // server already rendered with (the homepage orb uses it). Start from
      // it so the chip and the orb agree from the first paint.
      const saved = cachedRaw ? null : readCookieLoc();
      const cached = cachedRaw && inRegion(cachedRaw.city) ? cachedRaw : saved && inRegion(saved.city) ? saved : null;
      if (cachedRaw && !cached) {
        try {
          sessionStorage.removeItem(CITY_KEY);
        } catch {}
      }
      if (cached) {
        // The tab remembers a city but the cookie is gone (expired, cleared,
        // or another tab removed it): write it back, or the server keeps
        // rendering the region-wide pick under a "near Peoria" label.
        if (cachedRaw && !readCookieCity()) {
          let lat: number | undefined;
          let lng: number | undefined;
          try {
            const a = Number.parseFloat(sessionStorage.getItem(LAT_KEY) || "");
            const b = Number.parseFloat(sessionStorage.getItem(LNG_KEY) || "");
            if (Number.isFinite(a) && Number.isFinite(b)) {
              lat = a;
              lng = b;
            }
          } catch {}
          save(cached, lat, lng);
        }
        if (!cancelled) {
          setLoc(cached);
          applyPlaceholder(cached.city);
          try {
            window.dispatchEvent(
              new CustomEvent("cl:location-resolved", { detail: cached })
            );
          } catch {}
        }
        // Silent GPS upgrade: if cached city came from an IP lookup,
        // attempt to quietly upgrade to GPS in the background. If GPS
        // resolves to a different city, commit() reconciles — hero card
        // and deal feed see the corrected city on the next event.
        if (cached.source === "ip") {
          let gpsDeclined = false;
          try {
            gpsDeclined = sessionStorage.getItem(DECLINED_KEY) === "1";
          } catch {}
          if (!gpsDeclined) {
            const pos = await requestGps();
            if (cancelled) return;
            if (pos) {
              const { latitude, longitude } = pos.coords;
              await resolveGps(latitude, longitude, () => cancelled);
            }
          }
        }
        return;
      }

      // Show "Detecting…" until we have a confirmed city. This prevents
      // the flash where an IP city (often Chicago via ISP hub) briefly
      // displays before GPS finishes resolving Peoria.
      if (!cancelled) setBusy(true);

      // Try GPS unless the user previously declined this session
      let gpsDeclined = false;
      try {
        gpsDeclined = sessionStorage.getItem(DECLINED_KEY) === "1";
      } catch {}

      if (!gpsDeclined) {
        const { first, late } = requestGpsWithin();
        const pos = await first;
        if (cancelled) return;
        if (pos === "timeout") {
          // No answer yet: don't hang. Fall through to the IP city / saved
          // city / "Set your city" below, and upgrade if they say yes later.
          late.then(async (p) => {
            if (cancelled || !p) return;
            const { latitude, longitude } = p.coords;
            await resolveGps(latitude, longitude, () => cancelled);
          });
        } else if (pos) {
          const { latitude, longitude } = pos.coords;
          setBusy(false);
          if (await resolveGps(latitude, longitude, () => cancelled)) return;
          if (cancelled) return;
        } else {
          try {
            sessionStorage.setItem(DECLINED_KEY, "1");
          } catch {}
        }
      }

      // Fall back to IP ONLY after GPS has failed / been denied.
      const { city } = await ipLookup();
      if (cancelled) return;
      setBusy(false);
      if (city) {
        commit({ city, source: "ip" });
      } else {
        // Nothing detected this time: fall back to the city this browser
        // already chose (the pp_loc cookie the server is reading), so the
        // chip and the server-rendered picks agree.
        const saved = readCookieLoc();
        if (saved && inRegion(saved.city)) commit(saved);
        else finishUnresolved();
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [commit, finishUnresolved, resolveGps]);

  // Manual-override shortcut: listen for the hero search submit and treat
  // the typed query as a city if it doesn't look like a dispensary name.
  useEffect(() => {
    const form = document.querySelector<HTMLFormElement>('form[action="/search"]');
    if (!form) return;
    const handler = () => {
      const input = form.querySelector<HTMLInputElement>('input[name="q"]');
      const value = input?.value?.trim();
      if (!value) return;
      // City heuristic: 1-3 words, no digits, <= 40 chars
      if (value.length <= 40 && !/\d/.test(value) && value.split(/\s+/).length <= 3) {
        const cityCase = value
          .split(/\s+/)
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
          .join(" ");
        save({ city: cityCase, source: "manual" });
      }
    };
    form.addEventListener("submit", handler);
    return () => form.removeEventListener("submit", handler);
  }, []);

  // The "Change location" link now opens the global CityPickerModal
  // instead of an inline text input. The modal is a much clearer UX
  // (4 primary city buttons + dropdown + GPS retry) and shares one
  // source of truth across the site. CityPickerHost listens for
  // `cl:open-city-picker` from anywhere.
  const openPicker = () => {
    try {
      window.dispatchEvent(new CustomEvent("cl:open-city-picker"));
    } catch {}
  };

  if (outside && !loc && !busy) {
    return (
      <div aria-live="polite" style={wrapperStyle}>
        <span>
          Looks like you&apos;re outside Central Illinois — showing the whole region ·{" "}
          <button type="button" onClick={openPicker} style={linkBtn}>
            pick a city
          </button>
        </span>
      </div>
    );
  }

  if (!loc && !busy) {
    // No location resolved AND no detection in flight — show a minimal
    // "Set your city" prompt so the location strip never silently
    // disappears.
    return (
      <button type="button" onClick={openPicker} style={linkBtn}>
        Pick your town
      </button>
    );
  }

  if (busy && !loc) {
    return (
      <div style={{ ...detectingStyle, alignItems: "center", gap: 8 }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- tiny decorative icon */}
        <img src="/brand/mascot/icons/binoculars.webp" alt="" aria-hidden="true" width={26} height={26} className="g-mini-medal" />
        Looking for deals near you…
      </div>
    );
  }

  if (!loc) return null;

  const approximate = loc.source === "ip";

  return (
    <div aria-live="polite" style={wrapperStyle}>
      <span>
        {approximate ? "Location approximate —" : "Showing deals near"}{" "}
        <span style={{ color: "var(--pp-signal)", fontWeight: 600 }}>{loc.city}</span>
        {approximate && (
          <>
            {" · "}
            <button
              type="button"
              onClick={useGps}
              disabled={busy}
              style={linkBtn}
            >
              click to update
            </button>
          </>
        )}
      </span>
      {!approximate && (
        <>
          {" "}
          <span aria-hidden="true" style={{ opacity: 0.35 }}>·</span>{" "}
          <button
            type="button"
            onClick={openPicker}
            style={linkBtn}
          >
            Not in {loc.city}? Change location
          </button>
        </>
      )}
    </div>
  );
}

const wrapperStyle: React.CSSProperties = {
  margin: 0,
  fontSize: ".8rem",
  fontFamily: "var(--font-body)",
  color: "var(--pp-signal)",
  fontWeight: 500,
  letterSpacing: ".01em",
  display: "flex",
  justifyContent: "flex-start",
  alignItems: "center",
  flexWrap: "wrap",
  gap: 4,
};

const detectingStyle: React.CSSProperties = {
  margin: 0,
  fontSize: ".8rem",
  fontFamily: "var(--font-body)",
  color: "var(--pp-muted)",
  fontWeight: 500,
  letterSpacing: ".01em",
  display: "flex",
  justifyContent: "flex-start",
  alignItems: "center",
  gap: 4,
};

const linkBtn: React.CSSProperties = {
  background: "transparent",
  border: "none",
  color: "var(--pp-signal)",
  textDecoration: "underline",
  cursor: "pointer",
  padding: 0,
  fontFamily: "var(--font-body)",
  fontSize: ".75rem",
};

// Inline form styles retired 2026-05-04 — manual city entry now goes
// through the CityPickerModal instead.
