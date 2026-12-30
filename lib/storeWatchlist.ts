// lib/storeWatchlist.ts: Market Watch's watchlist ($300 and up): up to 5 nearby
// stores a customer picks, called out by name in its Monday briefing and its
// monthly report (the plans page promise in lib/storePlans.ts).
//
// Dec 30, 2026 (round 16): GPT-1's delivery-time check found the promise had no
// code behind it (the Monday script only took the customer's own store). Picks
// are typed in by hand from what the customer tells Matthew (no accounts yet: a
// pilot of a few stores, like lib/storeTally.ts), kept in the customer's own
// order (GPT-1: so the order never looks like another PuffPrice ranking).
// Wording: GPT-1's block, facts only: the menu read and lowest listed prices,
// price moves only when it's the same product both weeks, and the deals seen.
// Pure: callers pass the reads.
import { REF_UNITS, REF_DEF, money, checkedLabel, cleanBrand, cleanProduct, type CheapestItem } from "./menuPrices";

export type StoreWatchlist = {
  /** master_listings slug of the paying store. */
  slug: string;
  /** The stores it picked, in its own order (slugs). */
  watch: string[];
  /** When the picks were typed in, YYYY-MM-DD; the newest entry for a store wins. */
  since: string;
};

/** One entry per store that picked its watchlist. Empty until the first store does. */
export const STORE_WATCHLISTS: StoreWatchlist[] = [];

export const WATCH_MAX = 5;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The store's picks: its newest entry, in its order, no repeats, never itself, at most 5. */
export function watchlistFor(slug: string, list: ReadonlyArray<StoreWatchlist> = STORE_WATCHLISTS): string[] {
  const entry = list
    .filter((w) => w.slug === slug && DAY.test(w.since) && Array.isArray(w.watch))
    .sort((a, b) => (a.since < b.since ? 1 : a.since > b.since ? -1 : 0))[0];
  if (!entry) return [];
  const out: string[] = [];
  for (const raw of entry.watch) {
    const s = String(raw || "").trim();
    if (!s || s === slug || out.includes(s)) continue;
    out.push(s);
    if (out.length === WATCH_MAX) break;
  }
  return out;
}

type Item = Pick<CheapestItem, "ref" | "listingSlug" | "brand" | "product" | "pretax" | "otd" | "checkedAt">;

// The brand once: many menus already start the name with it ("Cookies Cereal Milk Cart").
const productLabel = (i: Pick<Item, "brand" | "product">) => {
  const p = cleanProduct(i.product, i.brand) || i.product.replace(/\s+/g, " ").trim();
  const b = cleanBrand(i.brand);
  return b && !p.toLowerCase().startsWith(b.toLowerCase()) ? `${b} ${p}` : p;
};
const cents = (n: number) => Math.round(n * 100);

/** "Menu read Tue 8:01 PM. Lowest listed: eighth $18.00 on the shelf, $22.50 with tax (Graffiti Black Velvet Cookies); ..."
 *  null when the store's menu wasn't in the read (the caller says so; an old price is never shown as current). */
export function watchPriceLine(items: ReadonlyArray<Item>, slug: string): string | null {
  const mine = REF_UNITS.map((r) => items.find((i) => i.listingSlug === slug && i.ref === r)).filter((i): i is Item => !!i);
  if (!mine.length) return null;
  const newest = mine.map((i) => i.checkedAt).sort().pop()!;
  const parts = mine.map((i) => `${REF_DEF[i.ref].short} ${money(i.pretax)} on the shelf, ${money(i.otd)} with tax (${productLabel(i)})`);
  return `Menu read ${checkedLabel(newest)}. Lowest listed: ${parts.join("; ")}.`;
}

export const NOT_READ_LINE = "Menu not read in the last 36 hours: no current shelf prices shown.";

/** The same facts one size per line, for the Monday email on a phone (GPT-1, Dec 30):
 *  ["Menu read Mon 6:14 AM.", "Eighth: Graffiti Black Velvet Cookies, $18.00 on the shelf, $22.50 with tax", ...]. */
export function watchPriceRows(items: ReadonlyArray<Item>, slug: string): string[] | null {
  const mine = REF_UNITS.map((r) => items.find((i) => i.listingSlug === slug && i.ref === r)).filter((i): i is Item => !!i);
  if (!mine.length) return null;
  const newest = mine.map((i) => i.checkedAt).sort().pop()!;
  const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
  return [`Menu read ${checkedLabel(newest)}.`, ...mine.map((i) => `${cap(REF_DEF[i.ref].short)}: ${productLabel(i)}, ${money(i.pretax)} on the shelf, ${money(i.otd)} with tax`)];
}

/** Shelf-price changes since a week ago, only where the lowest listed item is the
 *  same product both weeks (GPT-1: a different cheapest product isn't a price cut).
 *  null when there's no week-ago read of this store to compare with. */
export function watchMoveLine(slug: string, nowItems: ReadonlyArray<Item>, weekItems: ReadonlyArray<Item>): string | null {
  const parts: string[] = [];
  let compared = 0;
  for (const r of REF_UNITS) {
    const n = nowItems.find((i) => i.listingSlug === slug && i.ref === r);
    const w = weekItems.find((i) => i.listingSlug === slug && i.ref === r);
    if (!n || !w) continue;
    if (productLabel(n).toLowerCase() !== productLabel(w).toLowerCase()) continue;
    compared++;
    if (cents(n.pretax) === cents(w.pretax)) continue;
    parts.push(`${REF_DEF[r].short}, ${productLabel(n)}: ${money(w.pretax)} to ${money(n.pretax)} on the shelf`);
  }
  if (parts.length) return `Shelf-price changes since a week ago (same product): ${parts.join("; ")}.`;
  // GPT-2 (Dec 30): say it covers only the products we could match, not every price on the menu.
  return compared ? "No shelf-price changes on the same products we could match between the two reads." : null;
}

/** A row of deal_observations: event is created / seen / changed / deactivated; title is the store's own wording. */
export type DealObs = { observed_day: string; deal_id: string | null; discount_pct: number | null; event?: string | null; title?: string | null };

/** Each deal's newest wording from its own observations. */
export function titlesFrom(obs: ReadonlyArray<DealObs>): (id: string) => string | undefined {
  const best = new Map<string, { day: string; title: string }>();
  for (const o of obs) {
    const t = String(o.title || "").trim();
    if (!o.deal_id || !t) continue;
    const cur = best.get(o.deal_id);
    if (!cur || o.observed_day >= cur.day) best.set(o.deal_id, { day: o.observed_day, title: t });
  }
  return (id) => best.get(id)?.title;
}

const shift = (day: string, n: number) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** This week = the 7 days ending `today` (YYYY-MM-DD, Central); last week = the 7 before.
 *  "Not seen this week" is what we know; it isn't proof a deal ended. */
export function dealChanges(obs: ReadonlyArray<DealObs>, today: string) {
  const weekStart = shift(today, -6);
  const lastStart = shift(today, -13);
  const thisWeek = new Map<string, DealObs[]>();
  const lastWeek = new Map<string, DealObs[]>();
  for (const o of obs) {
    // A "deactivated" row is our own retirement of the deal, not a sighting on the store's site.
    if (!o.deal_id || !DAY.test(o.observed_day) || o.observed_day > today || o.event === "deactivated") continue;
    const into = o.observed_day >= weekStart ? thisWeek : o.observed_day >= lastStart ? lastWeek : null;
    if (!into) continue;
    into.set(o.deal_id, [...(into.get(o.deal_id) ?? []), o]);
  }
  // Newest day first; on the same day the 'seen' row wins (it holds that day's latest values; GPT-2, Dec 30).
  const rank = (x: DealObs) => (x.event === "seen" ? 0 : 1);
  const latestPct = (xs: DealObs[]) => {
    const withPct = xs
      .filter((x) => x.discount_pct != null && Number(x.discount_pct) > 0)
      .sort((a, b) => (a.observed_day < b.observed_day ? 1 : a.observed_day > b.observed_day ? -1 : rank(a) - rank(b)));
    return withPct.length ? Math.round(Number(withPct[0].discount_pct)) : null;
  };
  const added = [...thisWeek.keys()].filter((id) => !lastWeek.has(id));
  const gone = [...lastWeek.keys()].filter((id) => !thisWeek.has(id));
  const changed: { id: string; before: number; now: number }[] = [];
  // The database marks a deal "changed" when its discount, price or wording moves (deal_observations trigger).
  // Without two different percents we can't say how, only that its wording or terms changed (GPT-2, Dec 30).
  const reworded: string[] = [];
  for (const [id, xs] of thisWeek) {
    const before = lastWeek.get(id);
    if (!before) continue;
    const a = latestPct(before);
    const b = latestPct(xs);
    if (a != null && b != null && a !== b) changed.push({ id, before: a, now: b });
    else if (xs.some((x) => x.event === "changed")) reworded.push(id);
  }
  return { added, changed, reworded, gone, seenThisWeek: thisWeek.size, seenLastWeek: lastWeek.size };
}

const MAX_TITLES = 3;

/** "2 first seen this week, 1 with a changed offer, ..." (the sample report, or deals with no title on file). */
function countParts(c: ReturnType<typeof dealChanges>): string[] {
  const n = [
    [c.added.length, "first seen this week"],
    [c.changed.length, "with a changed offer"],
    [c.reworded.length, "with changed wording or terms"],
    [c.gone.length, "not seen this week"],
  ] as const;
  return n.filter(([k]) => k > 0).map(([k, w]) => `${k} ${w}`);
}
const quote = (t: string) => {
  const s = t.replace(/\s+/g, " ").trim();
  return `\u201c${s.length > 60 ? `${s.slice(0, 59).trimEnd()}\u2026` : s}\u201d`;
};
const list = (titles: string[]) =>
  titles.length > MAX_TITLES ? `${titles.slice(0, MAX_TITLES).join(", ")} and ${titles.length - MAX_TITLES} more` : titles.join(", ");

/** "Deals: first seen this week “20% off Graffiti”; offer changed “Wax Wednesday” (seen at 20% off last week, 25% this week); not seen this week “BOGO carts”." */
export function watchDealLine(obs: ReadonlyArray<DealObs>, titleOf: (id: string) => string | undefined, today: string, countsOnly = false): string {
  const c = dealChanges(obs, today);
  // The public sample hides store names; a deal's own wording can name its store, so it shows counts.
  if (countsOnly) {
    const some = countParts(c);
    if (some.length) return `Deals: ${some.join(", ")} (sample: the store's own wording is hidden).`;
  }
  const t = (id: string) => titleOf(id);
  const named = (ids: string[]) => ids.map(t).filter((x): x is string => !!x).map(quote);
  const parts: string[] = [];
  const added = named(c.added);
  const gone = named(c.gone);
  const changed = c.changed.map((x) => (t(x.id) ? `${quote(t(x.id)!)} (seen at ${x.before}% off last week, ${x.now}% this week)` : null)).filter((x): x is string => !!x);
  const reworded = named(c.reworded);
  // GPT-2 (Dec 30): we know when we first saw a deal, not when the store started it.
  if (added.length) parts.push(`first seen this week ${list(added)}`);
  if (changed.length) parts.push(`offer changed ${list(changed)}`);
  if (reworded.length) parts.push(`wording or terms changed ${list(reworded)}`);
  if (gone.length) parts.push(`not seen this week ${list(gone)}`);
  if (parts.length) return `Deals: ${parts.join("; ")}.`;
  if (c.seenThisWeek) {
    // Changes we can count but can't name (no title on file): say how many, never "the same ones".
    // "Listed on PuffPrice", not "seen on the store's site" (Claude 2, Dec 30): the daily check re-stamps a deal
    // at a store we couldn't read for up to 48 h after its last real read, and each re-stamp is a 'seen' row.
    const counts = countParts(c);
    if (counts.length) return `Deals: ${c.seenThisWeek} listed on PuffPrice this week: ${counts.join(", ")}.`;
    return `Deals: ${c.seenThisWeek} listed on PuffPrice this week, the same ones as last week.`;
  }
  if (c.seenLastWeek) return `Deals: none listed on PuffPrice this week; ${c.seenLastWeek} ${c.seenLastWeek === 1 ? "was" : "were"} listed the week before. We can't confirm ${c.seenLastWeek === 1 ? "it" : "they"} ended.`;
  return "Deals: none listed on PuffPrice in the last two weeks.";
}

export type WatchBlock = { slug: string; name: string; price: string | null; priceRows: string[] | null; moves: string | null; deals: string };

/** One watched store: at most three lines under its name (GPT-1's four-line block). */
export function watchBlock(args: {
  slug: string;
  name: string;
  items: ReadonlyArray<Item>;
  weekItems: ReadonlyArray<Item>;
  /** null = the read failed: say so, never "none seen". */
  obs: ReadonlyArray<DealObs> | null;
  today: string;
  countsOnly?: boolean;
}): WatchBlock {
  const price = watchPriceLine(args.items, args.slug);
  return {
    slug: args.slug,
    name: args.name,
    price,
    priceRows: watchPriceRows(args.items, args.slug),
    moves: price ? watchMoveLine(args.slug, args.items, args.weekItems) : null,
    deals: args.obs ? watchDealLine(args.obs, titlesFrom(args.obs), args.today, args.countsOnly) : "Deals: we couldn't load this store's deal sightings for this report, so deal changes aren't shown.",
  };
}

/** The block as email lines: the name, the read time, one size per line, then moves and deals. */
export function watchBlockLines(b: WatchBlock): string[] {
  const rows = b.priceRows;
  const head = rows ? [rows[0], ...rows.slice(1).map((r) => `- ${r}`)] : [NOT_READ_LINE];
  return [`**${b.name}**`, ...head, ...(b.moves ? [`- ${b.moves}`] : []), `- ${b.deals}`];
}

/** Today's date in Central time, YYYY-MM-DD. */
export function centralDay(now: Date | number = Date.now()): string {
  return new Date(now).toLocaleDateString("en-CA", { timeZone: "America/Chicago" });
}
