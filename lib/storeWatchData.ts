// lib/storeWatchData.ts: the server read behind the watchlist block
// (lib/storeWatchlist.ts): two weeks of deal sightings for one watched store,
// with the store's own wording. Read-only. Dec 30, 2026 (round 16).
import type { DealObs } from "./storeWatchlist";

const SLUG = /^[a-z0-9-]+$/;

/** Rows per request; the server may send fewer (its own cap), so paging follows the total it reports. */
const PAGE = 1000;
/** More sightings than this in 15 days means a read we can't trust whole: say it failed rather than show part. */
const MAX_ROWS = 8000;

export async function getWatchObs(slug: string, now = new Date()): Promise<DealObs[] | null> {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hnbjufmtmrhexmdrfubw.supabase.co").replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  if (!key || !SLUG.test(slug)) return null;
  // 15 days back covers "this week" and "last week" in Central time, whatever the hour.
  const from = new Date(now.getTime() - 15 * 864e5).toISOString().slice(0, 10);
  // Dec 30, 2026: a busy store (80-130 deals, one "seen" row per deal per day) passes 1,000 rows in 15 days.
  // The read used to stop at 1,000 oldest-first, so this week's rows were the ones lost and a watched store
  // could read "none found this week". Now it pages to the total the server reports, in a stable order.
  const base =
    `${url}/rest/v1/deal_observations?select=deal_id,observed_day,discount_pct,event,title&project_tag=eq.green` +
    `&listing_slug=eq.${slug}&observed_day=gte.${from}&order=observed_day.asc,deal_id.asc,event.asc,observed_at.asc,id.asc`;
  const out: DealObs[] = [];
  try {
    let total: number | null = null;
    while (total == null || out.length < total) {
      const r = await fetch(`${base}&limit=${PAGE}&offset=${out.length}`, {
        headers: { apikey: key, Authorization: `Bearer ${key}`, Prefer: "count=exact" },
        next: { revalidate: 3600 },
      });
      if (!r.ok) return null;
      const m = /\/(\d+)$/.exec(r.headers.get("content-range") || "");
      if (total == null) total = m ? Number(m[1]) : null;
      const rows = (await r.json()) as DealObs[];
      if (!Array.isArray(rows)) return null;
      out.push(...rows);
      if (total == null) return rows.length < PAGE ? out : null; // no total reported: trust only a short page
      if (total > MAX_ROWS) return null;
      if (!rows.length) return out.length >= total ? out : null;
    }
    return out;
  } catch {
    return null;
  }
}
