// lib/storeIntel.ts (server only): what a store learns from PuffPrice that it
// can't see anywhere else (Dec 28, 2026, Matthew: "Build for stores").
//   * getStoreActivity: shoppers who looked at the store on PuffPrice, from the
//     first-party events table (store_view, deal_view, taps). Counts only; no
//     IPs or ids leave this file. Bots and Do Not Track are never stored.
//   * competitorMoves: price changes by stores within 15 miles over the last
//     7 days, compared with this store's own cheapest eighth / cart / gummies,
//     out the door. From the same menu reads as /cheapest. Pure, so tested.
import { REF_DEF, REF_UNITS, getCheapestBoard, getStoreBestsAt, money, type RefUnit, type StoreBest } from "./menuPrices";
import { cityCenter, milesBetween } from "./cityProfiles";

export const MOVE_RADIUS = 15; // miles, city center to city center (same as the market report)
const MIN_DROP = 1; // dollars: smaller wiggles aren't news

// ---------------------------------------------------------------- activity
export type ActivityWindow = { storeViews: number; dealViews: number; taps: number; directions: number; calls: number; website: number; orders: number; browsers: number };
export type StoreActivity = { last30: ActivityWindow; prior30: ActivityWindow } | null;

const TAPS = new Set(["directions_tap", "call_tap", "website_tap", "order_tap", "deal_tap"]);

export function tallyEvents(rows: { event_type: string; metadata?: { vid?: string } | null }[]): ActivityWindow {
  const w: ActivityWindow = { storeViews: 0, dealViews: 0, taps: 0, directions: 0, calls: 0, website: 0, orders: 0, browsers: 0 };
  const vids = new Set<string>();
  for (const r of rows) {
    if (r.metadata?.vid) vids.add(r.metadata.vid);
    if (r.event_type === "store_view") w.storeViews++;
    else if (r.event_type === "deal_view") w.dealViews++;
    if (TAPS.has(r.event_type)) w.taps++;
    if (r.event_type === "directions_tap") w.directions++;
    if (r.event_type === "call_tap") w.calls++;
    // Dec 29, 2026: order taps (to the store's own online menu) count on their own.
    if (r.event_type === "website_tap") w.website++;
    if (r.event_type === "order_tap") w.orders++;
  }
  w.browsers = vids.size;
  return w;
}

export async function getStoreActivity(slug: string, now = new Date()): Promise<StoreActivity> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key || !/^[a-z0-9-]+$/.test(slug)) return null;
  const d = (days: number) => new Date(now.getTime() - days * 864e5).toISOString();
  const read = async (from: string, to: string) => {
    const out: { event_type: string; metadata?: { vid?: string } | null }[] = [];
    for (let off = 0; off < 20000; off += 1000) {
      const r = await fetch(
        `${url}/rest/v1/events?select=event_type,metadata&project_tag=eq.green&listing_id=eq.${slug}&created_at=gte.${from}&created_at=lt.${to}&limit=1000&offset=${off}`,
        { headers: { apikey: key, Authorization: `Bearer ${key}` }, next: { revalidate: 3600 } }
      );
      if (!r.ok) throw new Error(`events ${r.status}`);
      const page = await r.json();
      out.push(...page);
      if (page.length < 1000) break;
    }
    return out;
  };
  try {
    const [a, b] = await Promise.all([read(d(30), now.toISOString()), read(d(60), d(30))]);
    return { last30: tallyEvents(a), prior30: tallyEvents(b) };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- moves
export type Move = {
  ref: RefUnit;
  store: string;
  slug: string;
  city: string;
  before: number | null; // their cheapest a week ago (null = not on their menu then)
  now: number;
  product: string;
  /** The product that was their cheapest a week ago (null when unknown). Dec 30,
   *  2026 (GPT-2): a lower "lowest listed" price can be a different product
   *  becoming the cheapest, so the line says which it is. */
  beforeProduct?: string | null;
  mine: number | null; // this store's cheapest now
  undercut: boolean; // they're now below you and weren't a week ago
};

type Best = Pick<StoreBest, "ref" | "listingSlug" | "storeName" | "city" | "citySlug" | "otd" | "product" | "brand">;

/** Moves near `slug` between two reads. Undercuts first, then the biggest drops. */
export function competitorMoves(slug: string, storeCity: string, nowBests: Best[], weekBests: Best[], max = 6): Move[] {
  const center = cityCenter(storeCity);
  if (!center) return [];
  const near = (b: Best) => {
    const c = cityCenter(b.citySlug) ?? cityCenter(b.city);
    return !!c && milesBetween(center, c) <= MOVE_RADIUS;
  };
  const key = (b: Best) => `${b.ref}|${b.listingSlug}`;
  const label = (b: Best) => [b.brand, b.product].filter(Boolean).join(" ").trim() || b.product;
  const before = new Map(weekBests.map((b) => [key(b), b.otd]));
  const beforeLabel = new Map(weekBests.map((b) => [key(b), label(b)]));
  const mineNow = new Map(nowBests.filter((b) => b.listingSlug === slug).map((b) => [b.ref, b.otd]));
  const mineBefore = new Map(weekBests.filter((b) => b.listingSlug === slug).map((b) => [b.ref, b.otd]));
  const moves: Move[] = [];
  for (const b of nowBests) {
    if (b.listingSlug === slug || !near(b) || !REF_UNITS.includes(b.ref)) continue;
    const was = before.get(key(b)) ?? null;
    const mine = mineNow.get(b.ref) ?? null;
    const wasMine = mineBefore.get(b.ref) ?? mine;
    const dropped = was != null && was - b.otd >= MIN_DROP;
    const undercut = mine != null && b.otd < mine && (was == null || wasMine == null || was >= wasMine);
    if (!dropped && !undercut) continue;
    const product = label(b);
    moves.push({ ref: b.ref, store: b.storeName, slug: b.listingSlug, city: b.city, before: was, now: b.otd, product, beforeProduct: beforeLabel.get(key(b)) ?? null, mine, undercut });
  }
  moves.sort((a, b) => Number(b.undercut) - Number(a.undercut) || (b.before ?? b.now) - b.now - ((a.before ?? a.now) - a.now) || a.now - b.now);
  return moves.slice(0, max);
}

/** One plain line per move, for the report and the Monday email. */
export function moveLine(m: Move): string {
  const what = REF_DEF[m.ref].short;
  // Dec 29, 2026: the cheapest listed item at a size, a week apart; not always
  // the same product, so say "lowest listed", never "cut their price".
  const dropped = m.before != null && m.before - m.now >= MIN_DROP;
  const change = dropped
    ? `lowest listed ${what} went from ${money(m.before!)} to ${money(m.now)} with tax`
    : `lowest listed ${what} is now ${money(m.now)} with tax`;
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const which =
    dropped && m.beforeProduct
      ? same(m.beforeProduct, m.product)
        ? `${m.product}, the same product both weeks`
        : `now ${m.product}; a different product was their cheapest a week ago`
      : m.product;
  // Dec 30, 2026 (GPT-2): "your lowest listed eighth", so it never reads as the same product as theirs.
  const vs = m.mine != null ? (m.now < m.mine ? `, ${money(m.mine - m.now)} under your lowest listed ${what} (${money(m.mine)})` : `; your lowest listed ${what} is ${money(m.mine)}`) : "";
  return `${m.store} (${m.city}): ${change} (${which})${vs}.`;
}

/** Moves near `slug`, and the week-ago bests they came from (Dec 30, 2026: the
 *  watchlist block reuses them, so the heavy week-ago read happens once). */
export async function getMovesAndWeek(slug: string, storeCity: string, now = new Date()): Promise<{ moves: Move[] | null; week: StoreBest[] }> {
  try {
    const [board, week] = await Promise.all([getCheapestBoard(), getStoreBestsAt(new Date(now.getTime() - 7 * 864e5))]);
    if (!board.stores || week.length === 0) return { moves: null, week }; // no read to compare: say so, don't guess
    const nowBests = REF_UNITS.flatMap((r) => board.byRef[r]);
    return { moves: competitorMoves(slug, storeCity, nowBests, week), week };
  } catch {
    return { moves: null, week: [] };
  }
}

export async function getCompetitorMoves(slug: string, storeCity: string, now = new Date()): Promise<Move[] | null> {
  return (await getMovesAndWeek(slug, storeCity, now)).moves;
}
