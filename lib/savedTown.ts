// The town this phone picked (Dec 29, 2026, "one town everywhere"). The pp_loc
// cookie is set by the town picker and GPS (lib/location.ts reads it on the
// server); this reads it in the browser. No imports on purpose: client code.
export type SavedTown = { city: string; lat: number | null; lng: number | null };

export function readSavedTown(): SavedTown | null {
  try {
    const m = document.cookie.match(/(?:^|;\s*)pp_loc=([^;]+)/);
    const v = m ? JSON.parse(decodeURIComponent(m[1])) : null;
    if (typeof v?.city !== "string" || !v.city.trim()) return null;
    return { city: v.city.trim(), lat: typeof v.lat === "number" ? v.lat : null, lng: typeof v.lng === "number" ? v.lng : null };
  } catch {
    return null;
  }
}

/** The saved town if it is one of `options` (matched without case), else null. */
export function savedTownIn(options: readonly string[]): string | null {
  const t = readSavedTown();
  if (!t) return null;
  return options.find((o) => o.toLowerCase() === t.city.toLowerCase()) || null;
}
