// lib/menuHistory.ts
// =============================================================================
// SERVER ONLY (reads the service key). Each store's usual shelf price for an
// eighth, a 1g cart and 100mg of gummies over the last 30 days, from the menu
// reader's own history (menu_snapshots + menu_items). The maths is in
// lib/usualPrice.ts; this file only reads.
//
// Why it reads the tables, not latest_menu_items: that view times out at
// today's table size (see lib/menuPrices.ts readRowsBySnapshot). PostgREST
// aggregates are off on this project, so there is no min() per day either.
// Instead, per store:
//   1. menu_snapshots (small): the newest good read of each Central-time day.
//   2. per reference size, one request for those snapshots' rows sorted by
//      price, cheapest first, via the (dispensary_id, snapshot_id) index.
//      The cheapest row per snapshot is that day's floor. If the 1,000-row
//      page fills before some day shows up, that day gets its own small
//      request (capped), and a day still missing is left out, never guessed.
//
// HARD RULE: any read error → no usual price for that store, so the page
// shows no comparison. Never a guess.
// =============================================================================

import { REF_DEF, REF_UNITS, type CheapestBoard, type RefUnit } from "./menuPrices";
import {
  USUAL_WINDOW_DAYS,
  chicagoDay,
  compareToUsual,
  dailyFloors,
  usualPrice,
  type Usual,
  type UsualComparison,
} from "./usualPrice";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hnbjufmtmrhexmdrfubw.supabase.co";
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY || "";

const PAGE = 1000;
const CONCURRENCY = 6;
const MAX_GAP_FILLS = 8; // extra one-day requests per store and size
const DAY = 86_400_000;
const REVALIDATE = 3600; // history moves slowly; one read an hour is plenty

/** Key used everywhere: `${ref}|${listingSlug}`. */
export const usualKey = (ref: RefUnit, slug: string) => `${ref}|${slug}`;

type Snap = { id: string; dispensary_id: string; scraped_at: string };
type ItemRow = { snapshot_id: string; price_pretax: number | null; price_out_the_door: number | null; raw_price: number | null; slug: string | null };

async function get<T>(path: string): Promise<T | null> {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` },
      next: { revalidate: REVALIDATE, tags: ["menu-prices", "menu-history"] },
    });
    if (!r.ok) return null;
    const j = await r.json();
    return Array.isArray(j) ? (j as T) : null;
  } catch {
    return null;
  }
}

async function pool<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await fn(items[k]);
      }
    })
  );
  return out;
}

/** The newest good snapshot of each Central-time day, per store. */
async function readDailySnapshots(): Promise<Map<string, Snap[]> | null> {
  // Cutoff rounded to the hour so the cached URL is stable for an hour.
  const since = new Date(Math.floor((Date.now() - (USUAL_WINDOW_DAYS + 1) * DAY) / 3600_000) * 3600_000).toISOString();
  const all: Snap[] = [];
  for (let page = 0; page < 10; page++) {
    const rows = await get<Snap[]>(
      `menu_snapshots?select=id,dispensary_id,scraped_at&status=eq.ok&scraped_at=gte.${encodeURIComponent(since)}` +
        `&order=scraped_at.desc,id.asc&limit=${PAGE}&offset=${page * PAGE}`
    );
    if (!rows) return null;
    all.push(...rows);
    if (rows.length < PAGE) break;
  }
  const byStore = new Map<string, Map<string, Snap>>();
  for (const s of all) {
    if (!s?.id || !s.dispensary_id) continue;
    const day = chicagoDay(s.scraped_at);
    const days = byStore.get(s.dispensary_id) || new Map<string, Snap>();
    if (!days.has(day)) days.set(day, s); // newest first, so the first seen wins
    byStore.set(s.dispensary_id, days);
  }
  return new Map([...byStore.entries()].map(([d, days]) => [d, [...days.values()]]));
}

const ITEM_SELECT =
  "select=snapshot_id,price_pretax,price_out_the_door,raw_price,slug:raw_payload->>listing_slug" +
  "&price_out_the_door=not.is.null&canonical_product_id=not.is.null";

/** The same validity checks the board applies to today's rows. */
function valid(r: ItemRow, ref: RefUnit): boolean {
  const p = Number(r.price_pretax), otd = Number(r.price_out_the_door), reg = Number(r.raw_price);
  const [lo, hi] = REF_DEF[ref].band;
  return p >= lo && p <= hi && otd > p && reg >= p;
}

async function readStoreRef(
  dispensaryId: string,
  snaps: Snap[],
  ref: RefUnit
): Promise<{ slug: string | null; rows: { at: string; pretax: number }[] } | null> {
  const [lo, hi] = REF_DEF[ref].band;
  const base =
    `menu_items?${ITEM_SELECT}&dispensary_id=eq.${dispensaryId}` +
    `&raw_payload->>puffprice_ref=eq.${ref}&price_pretax=gte.${lo}&price_pretax=lte.${hi}`;
  const atOf = new Map(snaps.map((s) => [s.id, s.scraped_at]));
  const rows = await get<ItemRow[]>(`${base}&snapshot_id=in.(${snaps.map((s) => s.id).join(",")})&order=price_pretax.asc,snapshot_id.asc&limit=${PAGE}`);
  if (!rows) return null;
  const floor = new Map<string, number>(); // snapshot → cheapest valid price
  let slug: string | null = null;
  for (const r of rows) {
    if (!slug && r.slug) slug = r.slug;
    if (!valid(r, ref) || floor.has(r.snapshot_id)) continue;
    floor.set(r.snapshot_id, Number(r.price_pretax));
  }
  if (rows.length >= PAGE) {
    // The page filled up: a day missing from it may just be a pricier day.
    const missing = snaps.filter((s) => !floor.has(s.id)).slice(0, MAX_GAP_FILLS);
    const fills = await pool(missing, 3, (s) => get<ItemRow[]>(`${base}&snapshot_id=eq.${s.id}&order=price_pretax.asc&limit=5`));
    fills.forEach((f, i) => {
      const r = (f || []).find((x) => valid(x, ref));
      if (r) floor.set(missing[i].id, Number(r.price_pretax));
    });
  }
  return {
    slug,
    rows: [...floor.entries()].map(([id, pretax]) => ({ at: atOf.get(id) || "", pretax })).filter((r) => r.at),
  };
}

/**
 * Usual pre-tax price per `${ref}|${slug}`, for every store with enough
 * history. `today` is the Central day each store's board price was read; the
 * usual price leaves that day out. Empty map on any failure or without the
 * service key.
 */
export async function getUsualPrices(todayBySlug: Map<string, string> = new Map()): Promise<Map<string, Usual>> {
  const out = new Map<string, Usual>();
  if (!SERVICE) return out;
  const daily = await readDailySnapshots();
  if (!daily || daily.size === 0) return out;
  const jobs = [...daily.entries()].flatMap(([d, snaps]) => REF_UNITS.map((ref) => ({ d, snaps, ref })));
  const results = await pool(jobs, CONCURRENCY, (j) => readStoreRef(j.d, j.snaps, j.ref));
  const fallbackToday = chicagoDay(new Date().toISOString());
  results.forEach((res, i) => {
    if (!res?.slug) return;
    const { ref } = jobs[i];
    const u = usualPrice(dailyFloors(res.rows), todayBySlug.get(res.slug) || fallbackToday);
    if (u) out.set(usualKey(ref, res.slug), u);
  });
  return out;
}

/** Comparisons for every row on a board (only where history allows one). */
export async function getBoardComparisons(board: CheapestBoard): Promise<Record<string, UsualComparison>> {
  const today = new Map<string, string>();
  for (const ref of REF_UNITS) for (const it of board.byRef[ref]) today.set(it.listingSlug, chicagoDay(it.checkedAt));
  if (today.size === 0) return {};
  const usual = await getUsualPrices(today).catch(() => new Map<string, Usual>());
  const out: Record<string, UsualComparison> = {};
  for (const ref of REF_UNITS) {
    for (const it of board.byRef[ref]) {
      const c = compareToUsual(it, usual.get(usualKey(ref, it.listingSlug)));
      if (c) out[usualKey(ref, it.listingSlug)] = c;
    }
  }
  return out;
}
