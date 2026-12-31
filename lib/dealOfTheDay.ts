// lib/dealOfTheDay.ts — today's deal of the day, picked the same way on every
// surface (the /deal-of-the-day page, its share images, the daily share image,
// the "Deal of the day" social post, the homepage and /deals pages with no
// location, llms-full.txt and the MCP deal_of_the_day tool) so they always agree.
//
// Since Dec 31, 2026 (Matthew: "Match every surface / Deal of the Day, share
// images and social posts name the same dollar pick"; the rule is the four-way
// team's rule A, lib/cheapestDeal): the CHEAPEST EIGHTH DEAL in Central IL, by
// Puff Price (tax in, from the store's own menu or the deal's own words), among
// fresh deals open to every adult; a deal from the last two reads beats an older
// one; a tie goes to the newer read. Deals need `money` for this (withDealMoney,
// server only: getDealOfTheDay / readLiveDealsWithMoney load it). With no priced
// eighth deal, the older rule below leads, and every surface labels it
// "Biggest advertised discount", never "cheapest".
//
// The older rule (the fallback), in order:
//   1. Everyday deals only: a real amount off (lib/exhale amountOf), not
//      conditional (first-time, veterans, "up to"…) and not buy-several.
//      Same eligibility as the home page's "longest exhale".
//   2. Fresh: re-found on the store's own site within 7 days (the featured-
//      slot rule, lib/dealFreshness) and not past its end date.
//   3. Biggest saving wins. Percent-off deals compare by their percent;
//      a dollars-off deal is compared as a share of a typical basket for its
//      category (lib/dealScoring AVG_SPEND_BY_CATEGORY). That share is only
//      used to order deals; it is never shown as a number.
//   4. Fairness: a tie is broken by a daily rotation over the tied stores
//      (not alphabetically, not by how many deals a store posts), and the
//      runners-up are one per store (lib/storeCap). Nothing here can be paid for.
//
// HARD RULE: never invents a deal. Unreadable data → status "unknown";
// nothing eligible → status "none" with the true live count.

import { amountOf, isConditional, needsQuantity, productOf, storeWithCity, cleanDealTitle, type Amount, type ExDeal } from "./exhale";
import { isFreshFeatured, preferRecent } from "./dealFreshness";
import { AVG_SPEND_BY_CATEGORY } from "./dealScoring";
import { effectiveCategory } from "./inferCategory";
import { capPerStore, dealStoreKey } from "./storeCap";
import { rankAtSize, type EverydaySize, type PickDeal } from "./cheapestDeal";
import { bigMoney, type MoneyLike } from "./bigMoney";
import { otdFor, usd } from "./otd";
import { CENTRAL_IL_PUBLIC_CITIES } from "./constants/regions";
import { ctToday } from "./events";

export type LiveDeal = ExDeal & {
  deal_id: string;
  deal_description?: string | null;
  verified_at?: string | null;
  expires_at?: string | null;
  /** The deal's money label (lib/dealMoneyHome CardMoney), when loaded. Without it only the older rule can pick. */
  money?: (MoneyLike & NonNullable<PickDeal["money"]>) | null;
};

const REGION = CENTRAL_IL_PUBLIC_CITIES.map((c) => c.name);

// ── Pure selection ───────────────────────────────────────────────────────

/** Basket key for a dollars-off deal: flower / edibles / vapes / concentrate / all. */
function basketKey(d: LiveDeal): string {
  const c = String(effectiveCategory({ category: d.category, deal_title: d.deal_title, deal_description: d.deal_description }) || "").toLowerCase();
  if (/flower|pre-?roll/.test(c)) return "flower";
  if (/edible/.test(c)) return "edibles";
  if (/vape|cart/.test(c)) return "vapes";
  if (/concentrate|extract/.test(c)) return "concentrate";
  return "all";
}

/** A saving as a comparable percent. Ordering only, never displayed. */
export function comparablePercent(d: LiveDeal): number | null {
  const a = amountOf(d);
  if (!a) return null;
  if (a.kind === "percent") return a.value;
  const basket = AVG_SPEND_BY_CATEGORY[basketKey(d)] ?? AVG_SPEND_BY_CATEGORY.all;
  return Math.min(100, (a.value / basket) * 100);
}

/** FNV-1a: a stable, cheap hash for the daily tie rotation. */
export function rotationHash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function isLive(d: LiveDeal, now: number): boolean {
  if (!REGION.includes(String(d.city || ""))) return false;
  if (!d.expires_at) return true;
  const t = new Date(d.expires_at).getTime();
  return !Number.isFinite(t) || t > now;
}

export function isEligible(d: LiveDeal, now: number): boolean {
  return (
    isLive(d, now) &&
    !!amountOf(d) &&
    !isConditional(d) &&
    !needsQuantity(d) &&
    isFreshFeatured(d.verified_at, now)
  );
}

export type DotdPick = {
  status: "ok";
  day: string;
  pick: LiveDeal;
  /** The savings figure as the store states it; null for a set price ("Rythm 3.5g Flower $35"). */
  amount: Amount | null;
  /** Set when the pick is the cheapest eighth deal (the dollar pick): what it was compared against. */
  cheapest?: { size: "eighth"; count: number; stores: number; older?: number } | null;
  /** The dollar pick: the next-lowest eighth deals, one per store. Otherwise the next-biggest savings, one per store. */
  runnersUp: LiveDeal[];
  /** Live Central IL deals today (all kinds). */
  live: number;
  /** Deals that met every rule above. */
  eligible: number;
  /** Stores with at least one live deal. */
  stores: number;
};
export type DotdResult = DotdPick | { status: "none"; day: string; live: number; stores: number } | { status: "unknown"; day: string };

/** The dollar pick's pool: live, re-found on the store's own site within 7 days, not shown sold out, and one priced
 *  eighth open to every adult (lib/cheapestDeal rankAtSize). Deals from the last two reads first when there are any
 *  (lib/dealFreshness preferRecent, the homepage's rule), lowest Puff Price first. */
export function eighthDealsRanked<T extends LiveDeal>(deals: T[], now: number = Date.now()): T[] {
  return dealsRankedAtSize(deals, "eighth", now);
}

/** The same pool and order at any everyday size (Dec 31, 2026: the 1g cart and 100mg edible rows beside the eighth
 *  on mixed pages rank exactly like Deal of the Day). */
export function dealsRankedAtSize<T extends LiveDeal>(deals: T[], size: EverydaySize, now: number = Date.now()): T[] {
  return rankAtSize(preferRecent(sizePool(deals, size, now), now), size);
}

/** Every priced deal at the size that may take part (before the two-read rule). */
function sizePool<T extends LiveDeal>(deals: T[], size: EverydaySize, now: number): T[] {
  return rankAtSize(deals.filter((d) => isLive(d, now) && isFreshFeatured(d.verified_at, now) && d.money?.kind !== "sold_out"), size);
}

/** How many priced deals at the size the two-read rule left out (0 when none were, or none were recent). */
export function olderAtSize<T extends LiveDeal>(deals: T[], size: EverydaySize, ranked: T[], now: number = Date.now()): number {
  return Math.max(0, sizePool(deals, size, now).length - ranked.length);
}

/** The Central IL pick at one size, with what it was compared against; null when no deal at that size is priced. */
export function regionPickAtSize<T extends LiveDeal>(deals: T[], size: EverydaySize, now: number = Date.now()): { deal: T; count: number; stores: number; older: number } | null {
  const ranked = dealsRankedAtSize(deals, size, now);
  return ranked.length ? { deal: ranked[0], count: ranked.length, stores: new Set(ranked.map(dealStoreKey).filter(Boolean)).size, older: olderAtSize(deals, size, ranked, now) } : null;
}

/**
 * Pick today's deal. `deals` null means the data couldn't be read.
 * `day` (YYYY-MM-DD, Central) seeds the tie rotation.
 */
export function pickDealOfTheDay(deals: LiveDeal[] | null, opts: { now?: number; day?: string; runnersUp?: number } = {}): DotdResult {
  const now = opts.now ?? Date.now();
  const day = opts.day ?? ctToday(new Date(now));
  if (!deals) return { status: "unknown", day };
  const live = deals.filter((d) => isLive(d, now));
  const stores = new Set(live.map(dealStoreKey).filter(Boolean)).size;
  // Dollars first: the cheapest eighth deal (rule A). Runners-up are the next-lowest eighth deals, one per store.
  const eighths = eighthDealsRanked(live, now);
  if (eighths.length) {
    const pick = eighths[0];
    const pickStore = dealStoreKey(pick);
    return {
      status: "ok",
      day,
      pick,
      amount: amountOf(pick),
      cheapest: { size: "eighth", count: eighths.length, stores: new Set(eighths.map(dealStoreKey).filter(Boolean)).size, older: olderAtSize(live, "eighth", eighths, now) },
      runnersUp: capPerStore(eighths.filter((d) => dealStoreKey(d) !== pickStore), 1).kept.slice(0, opts.runnersUp ?? 3),
      live: live.length,
      eligible: eighths.length,
      stores,
    };
  }
  const eligiblePool = live.filter((d) => isEligible(d, now));
  if (!eligiblePool.length) return { status: "none", day, live: live.length, stores };
  // Seen in the last two reads first; older (up to 7 days) only when nothing was.
  const pool = preferRecent(eligiblePool, now);

  const ranked = [...pool].sort((a, b) => {
    const diff = comparablePercent(b)! - comparablePercent(a)!;
    if (Math.abs(diff) > 1e-9) return diff;
    // Tie: rotate daily across stores, then a stable id order.
    const ra = rotationHash(`${day}|${dealStoreKey(a)}`);
    const rb = rotationHash(`${day}|${dealStoreKey(b)}`);
    if (ra !== rb) return ra - rb;
    return String(a.deal_id).localeCompare(String(b.deal_id));
  });
  const pick = ranked[0];
  const pickStore = dealStoreKey(pick);
  // Runners-up: one per store, never the pick's store.
  const others = capPerStore(ranked.filter((d) => dealStoreKey(d) !== pickStore), 1).kept;
  return {
    status: "ok",
    day,
    pick,
    amount: amountOf(pick)!,
    cheapest: null,
    runnersUp: others.slice(0, opts.runnersUp ?? 3),
    live: live.length,
    eligible: eligiblePool.length,
    stores,
  };
}

// ── Display helpers (shared by the page, the image and the feeds) ───────

export type DotdCopy = {
  /** "30% off" / "$20 off"; null for a set price. */
  saving: string | null;
  /** The dollar figure the pick leads with when it has one (the ticket's own, lib/bigMoney): "$43.75" +
   *  "Puff Price · tax in" (+ "35% THC or under"), and the shelf price under it. */
  dollar: { num: string; label: string; thc: string | null; shelf: string | null } | null;
  /** What the pick is, in the words every surface uses: "Cheapest eighth deal" / "Biggest advertised discount". */
  label: string;
  /** One line for titles and captions: "$43.75 tax in" / "25% off". */
  headline: string;
  product: string;
  store: string;
  city: string | null;
  title: string;
  /** Out-the-door line when the deal states a real price; always labeled as an estimate. */
  otdEstimate: string | null;
};

export const usd0 = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;

/** The ticket's figure in a sentence, after the figure itself: "tax in (35% THC or under), from a $35 shelf price"
 *  or "before tax". Used by the social captions and the town/store search descriptions, so they say it one way. */
export function dollarWords(x: { label: string; thc: string | null; shelf: string | null }): string {
  const base = /tax in/i.test(x.label) ? (/each/i.test(x.label) ? "each, tax in" : "tax in") : /each/i.test(x.label) ? "each, before tax" : "before tax";
  const thc = x.thc ? ` (${x.thc})` : "";
  const shelf = x.shelf ? x.shelf.match(/\$[\d.]+/)?.[0] : null;
  return `${base}${thc}${shelf ? `, from a ${shelf} shelf price` : ""}`;
}

/** The dollar figure for a deal, from its money label: the same number and words as the ticket. */
export function dollarOf(d: LiveDeal): DotdCopy["dollar"] {
  const b = bigMoney(d);
  if (!b) return null;
  const shelf = d.money?.kind === "puff" || d.money?.kind === "same_price"
    ? d.money?.shelfPrice != null && d.money.shelfPrice > 0 ? `Shelf price · ${usd0(d.money.shelfPrice)} · before tax` : null
    : null;
  return { num: b.num, label: b.label, thc: b.thc, shelf };
}

export function dotdCopy(d: LiveDeal, cheapest = false): DotdCopy {
  const a = amountOf(d);
  const title = cleanDealTitle(d.deal_title);
  const o = otdFor({ ...d, deal_title: title });
  const dollar = dollarOf(d);
  const saving = a ? `${a.big} off` : null;
  return {
    saving,
    dollar,
    label: cheapest ? "Cheapest eighth deal" : "Biggest advertised discount",
    headline: cheapest && dollar ? `${dollar.num} ${dollar.label.includes("tax in") ? "tax in" : "before tax"}` : saving || title,
    product: productOf({ ...d, deal_title: title }),
    store: storeWithCity(d),
    city: d.city || null,
    title,
    otdEstimate: o ? `Puff Price ${usd(o.total)}, ${o.city} tax in${o.thcNote ? `, ${o.thcNote}` : ""}` : null,
  };
}

/** "Checked Sun 7:12 AM" in Central Time, or null. */
export function checkedLabel(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return null;
  return d.toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Chicago" });
}

// ── Read side ────────────────────────────────────────────────────────────

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hnbjufmtmrhexmdrfubw.supabase.co";
const ANON =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhuYmp1Zm10bXJoZXhtZHJmdWJ3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ3NzQ3MTksImV4cCI6MjA4MDM1MDcxOX0.-HzY9AayfTnAKAEwKNovWgFCxdYJkwEPptzR7DHj300";

const SELECT =
  "deal_id,deal_title,deal_description,category,city,name,slug,listing_slug,discount_value,discount_unit,discount_type,verified_at,expires_at,lat,lng";

/** Live Central IL deal rows, or null when the data can't be read (never a fake zero). */
export async function readLiveDeals(revalidate = 900): Promise<LiveDeal[] | null> {
  try {
    const r = await fetch(
      `${SUPABASE_URL}/rest/v1/active_deals_with_listings?select=${SELECT}&order=discount_value.desc.nullslast&limit=1000`,
      { headers: { apikey: ANON, Authorization: `Bearer ${ANON}` }, next: { revalidate, tags: ["deals"] } }
    );
    if (!r.ok) return null;
    const rows = await r.json();
    if (!Array.isArray(rows)) return null;
    return (rows as LiveDeal[]).filter((d) => REGION.includes(String(d.city || "")));
  } catch {
    return null;
  }
}

/** Live deals with their money labels (server only), or null when the deals can't be read. A failed money read
 *  leaves the deals without money, so only the older rule can pick: never a made-up price. */
export async function readLiveDealsWithMoney(revalidate = 900): Promise<LiveDeal[] | null> {
  const rows = await readLiveDeals(revalidate);
  if (!rows) return null;
  try {
    const { withDealMoney } = await import("./dealMoneyHome");
    return (await withDealMoney(rows)) as LiveDeal[];
  } catch {
    return rows;
  }
}

export async function getDealOfTheDay(): Promise<DotdResult> {
  return pickDealOfTheDay(await readLiveDealsWithMoney());
}
