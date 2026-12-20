// lib/newDeals.ts — "New since yesterday".
//
// A deal's first-seen time is deals.created_at: the scrapers insert a row the
// first time they see a deal (store + normalised title) and only patch it on
// later runs, so created_at never moves (lib/scraper/cil-deal-scraper.ts).
// A deal that drops off and comes back reuses its old row, so it is NOT
// counted as new. A store rewording a deal's title does count as new, because
// to the scraper it is a different deal.
//
// The active_deals_with_listings view doesn't expose created_at, so this
// reads it from public.deals (anon can read active rows) and joins on id.
// Fail-soft: any error → empty map, and the UI shows no count or badges.

export const NEW_WINDOW_HOURS = 24;

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hnbjufmtmrhexmdrfubw.supabase.co";
const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhuYmp1Zm10bXJoZXhtZHJmdWJ3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ3NzQ3MTksImV4cCI6MjA4MDM1MDcxOX0.-HzY9AayfTnAKAEwKNovWgFCxdYJkwEPptzR7DHj300";

/** True when a deal was first seen within the last NEW_WINDOW_HOURS. */
export function isNewDeal(firstSeen: string | null | undefined, now = Date.now()): boolean {
  if (!firstSeen) return false;
  const t = new Date(firstSeen).getTime();
  if (!Number.isFinite(t)) return false;
  const age = now - t;
  return age >= -5 * 60_000 && age <= NEW_WINDOW_HOURS * 3600_000;
}

/** The deals (of `deals`) first seen inside the window, newest first. */
export function pickNew<T extends { deal_id: string }>(deals: T[], firstSeen: Record<string, string>, now = Date.now()): T[] {
  return deals
    .filter((d) => isNewDeal(firstSeen[d.deal_id], now))
    .sort((a, b) => (firstSeen[b.deal_id] || "").localeCompare(firstSeen[a.deal_id] || ""));
}

/**
 * id → first-seen ISO time, for active green deals first seen in the window.
 * The lower bound is rounded down to 10 minutes so the request URL (and its
 * cache entry) stays stable; callers re-check with isNewDeal.
 */
export async function getNewDealTimes(): Promise<Record<string, string>> {
  try {
    const tenMin = 10 * 60_000;
    const since = new Date(Math.floor((Date.now() - NEW_WINDOW_HOURS * 3600_000) / tenMin) * tenMin).toISOString();
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/deals?select=id,created_at&project_tag=eq.green&is_active=eq.true&created_at=gte.${encodeURIComponent(since)}&limit=1000`,
      {
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
        next: { revalidate: 3600, tags: ["deals"] },
      },
    );
    if (!res.ok) return {};
    const rows = (await res.json()) as Array<{ id: string; created_at: string | null }>;
    if (!Array.isArray(rows)) return {};
    const out: Record<string, string> = {};
    const now = Date.now();
    for (const r of rows) if (r.id && r.created_at && isNewDeal(r.created_at, now)) out[r.id] = r.created_at;
    return out;
  } catch {
    return {};
  }
}
