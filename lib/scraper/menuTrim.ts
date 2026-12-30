// Keep the menu price history without keeping every copy of it.
//
// Matthew, Dec 30 2026: "capture everything that we can and then we save that
// data ... keep less data or less history would be good". The browser reader
// reads every store's menu 6 times a day (GitHub starts runs hours late, so
// more slots keep deals fresh), and every read was kept forever: 607,725
// menu_items rows on Dec 30, 71% of them older same-day copies that nothing
// reads, with the free database at 441 MB of 500 MB.
//
// What the site reads (checked Dec 30): the newest good read per store within
// 36-72 hours (menuPrices, priceBoard, brandShelf, menuDealTotals), and for the
// 30-day "usual price" lines ONE read per store per Central-time day - the
// newest good one (lib/menuHistory.ts readDailySnapshots). brand-tally looks
// 21 days back, newest read per store.
//
// The rule, so every day stays on record and nothing the site reads changes:
//   - every read from the last KEEP_ALL_DAYS (3) days is kept whole;
//   - before that, per store and Central-time day, the newest good ("ok") read
//     is kept - the very read menuHistory picks; a day with no good read keeps
//     its newest read of any kind;
//   - the other reads of that day lose their menu_items rows. The menu_snapshots
//     row stays (when it ran, status, how many items), so the record that a
//     read happened is never lost.
// Every price and stock change is also kept from Dec 30 on in
// store_product_changes, and the raw answers in the page copies.
//
// The code trims reads 3-33 days old after each run (bounded, so it never
// grows); the one-time backlog before that is
// sql/maintenance/2026-12-30-trim-menu-copies.sql (same rule, Matthew runs it,
// then VACUUM FULL gives the space back).

import { chicagoDay } from "../usualPrice";

export const KEEP_ALL_DAYS = 3;
export const LOOKBACK_DAYS = 33;
const DAY = 86_400_000;

export type SnapRow = { id: string; dispensary_id: string; scraped_at: string; status: string };

/** Newest first; on the same instant the smaller id first (menuHistory's order). */
function newestFirst(a: SnapRow, b: SnapRow): number {
  const ta = Date.parse(a.scraped_at), tb = Date.parse(b.scraped_at);
  if (ta !== tb) return tb - ta;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * The reads whose menu_items rows can go: older than keepAllDays, and not the
 * one read kept for that store and Central-time day. Pure.
 */
export function readsToTrim(snaps: SnapRow[], now: Date, keepAllDays = KEEP_ALL_DAYS): SnapRow[] {
  const cutoff = now.getTime() - keepAllDays * DAY;
  const groups = new Map<string, SnapRow[]>();
  for (const s of snaps) {
    const t = Date.parse(s.scraped_at);
    if (!s.id || !s.dispensary_id || !Number.isFinite(t)) continue; // unknown shape: never trimmed
    const key = `${s.dispensary_id}|${chicagoDay(s.scraped_at)}`;
    const g = groups.get(key) || [];
    g.push(s);
    groups.set(key, g);
  }
  const out: SnapRow[] = [];
  for (const g of groups.values()) {
    g.sort(newestFirst);
    const keep = g.find((s) => s.status === "ok") ?? g[0];
    for (const s of g) {
      if (s === keep) continue;
      if (Date.parse(s.scraped_at) >= cutoff) continue; // the last 3 days stay whole
      out.push(s);
    }
  }
  return out.sort(newestFirst);
}

export type TrimTotals = {
  reads: number;      // reads looked at (the lookback window)
  candidates: number; // reads whose rows may go
  rowsRemoved: number;
  calls: number;
  countUnknown?: boolean; // the database didn't report how many rows a delete removed
  stopped?: string;   // why it stopped early (time, error); the next run carries on
  skipped?: string;   // why it didn't run at all
};

type Env = { supabaseUrl: string; serviceKey: string };

/**
 * Removes the menu_items rows of reads 3-33 days old that aren't the day's kept
 * read (see the rule above). Never throws; bounded by budgetMs; a stop part-way
 * is safe (each call removes whole reads) and the next run carries on.
 */
export async function trimOldMenuItems(
  env: Env,
  opts: { budgetMs: number; now?: Date; keepAllDays?: number; lookbackDays?: number; fetchImpl?: typeof fetch } = { budgetMs: 60_000 }
): Promise<TrimTotals> {
  const f = opts.fetchImpl ?? fetch;
  const now = opts.now ?? new Date();
  const until = Date.now() + Math.max(0, opts.budgetMs);
  const totals: TrimTotals = { reads: 0, candidates: 0, rowsRemoved: 0, calls: 0 };
  const base = `${env.supabaseUrl.replace(/\/$/, "")}/rest/v1`;
  const H = { apikey: env.serviceKey, Authorization: `Bearer ${env.serviceKey}` };
  const timeLeft = () => until - Date.now();
  try {
    // 1. Every read in the lookback window (a day half outside it only loses its
    //    oldest reads from view, which then simply aren't trimmed).
    const since = new Date(now.getTime() - (opts.lookbackDays ?? LOOKBACK_DAYS) * DAY).toISOString();
    const snaps: SnapRow[] = [];
    for (let page = 0; page < 50; page++) {
      if (timeLeft() < 2000) { totals.stopped = "out of time while listing reads"; return totals; }
      const r = await f(
        `${base}/menu_snapshots?select=id,dispensary_id,scraped_at,status&scraped_at=gte.${encodeURIComponent(since)}` +
          `&order=scraped_at.desc,id.asc&limit=1000&offset=${page * 1000}`,
        { headers: H, signal: AbortSignal.timeout(20_000) }
      );
      totals.calls++;
      if (!r.ok) { totals.skipped = `couldn't list reads (HTTP ${r.status})`; return totals; }
      const rows = (await r.json()) as SnapRow[];
      snaps.push(...rows);
      if (rows.length < 1000) break;
    }
    totals.reads = snaps.length;
    const trim = readsToTrim(snaps, now, opts.keepAllDays ?? KEEP_ALL_DAYS);
    totals.candidates = trim.length;
    // 2. Delete by store + read ids (index menu_items_disp_snapshot_idx), newest
    //    reads first: those just past 3 days are the ones that still hold rows.
    const byStore = new Map<string, string[]>();
    for (const s of trim) byStore.set(s.dispensary_id, [...(byStore.get(s.dispensary_id) || []), s.id]);
    const batches: { store: string; ids: string[] }[] = [];
    for (const [store, ids] of byStore) for (let i = 0; i < ids.length; i += 40) batches.push({ store, ids: ids.slice(i, i + 40) });
    // Interleave stores so a stop part-way still trims every store's newest days.
    batches.sort((a, b) => byStore.get(a.store)!.indexOf(a.ids[0]) - byStore.get(b.store)!.indexOf(b.ids[0]));
    for (const b of batches) {
      if (timeLeft() < 3000) { totals.stopped = "out of time — the rest go next run"; break; }
      const r = await f(
        `${base}/menu_items?dispensary_id=eq.${encodeURIComponent(b.store)}&snapshot_id=in.(${b.ids.map(encodeURIComponent).join(",")})`,
        { method: "DELETE", headers: { ...H, Prefer: "return=minimal,count=exact" }, signal: AbortSignal.timeout(Math.min(30_000, Math.max(3000, timeLeft()))) }
      );
      totals.calls++;
      if (!r.ok) { totals.stopped = `delete refused (HTTP ${r.status}) — stopped; nothing else touched`; break; }
      const n = Number((r.headers.get("content-range") || "").split("/")[1]);
      if (Number.isFinite(n)) totals.rowsRemoved += n;
      else totals.countUnknown = true;
    }
  } catch (e) {
    totals.stopped = `stopped: ${(e as Error).message.slice(0, 120)}`;
  }
  return totals;
}

export function describeTrim(t: TrimTotals): string {
  if (t.skipped) return `old menu copies: not trimmed — ${t.skipped}`;
  return (
    `old menu copies: ${t.rowsRemoved}${t.countUnknown ? "+ (some counts not reported)" : ""} rows removed from ${t.candidates} extra same-day reads ` +
    `(${t.reads} reads in the last ${LOOKBACK_DAYS} days; the last ${KEEP_ALL_DAYS} days and one read per store per day kept)` +
    (t.stopped ? ` · ${t.stopped}` : "")
  );
}
