// lib/cheapestDeal.ts
// Pile: plumbing
// =============================================================================
// The top pick in dollars (Dec 30, 2026). Matthew, on /deals/flower near
// Peoria: "why doesnt this have dollar amounts for ALL of the Stores? How do you
// make that comparison without the data?" He picked "rank the top pick in
// dollars; four-way team checks the rule first". All four (GPT-1, GPT-2,
// Claude 2, Claude 1) chose rule A: the lowest Puff Price for ONE everyday size,
// never a race across sizes or product types:
//   flower  -> an eighth (3.5g of flower; not pre-rolls, ground flower, shake,
//              trim or infused flower)
//   vapes   -> a 1g cart (not disposables or all-in-ones)
//   edibles -> 100mg
// Only deals that are open to every adult, aren't a multi-buy, have one Puff
// Price (tax in, from the store's own menu or its own words) and a size from
// the menu's own size or a size in the deal's own words. Claude 1's call on the
// one split: the pick stays a DEAL and its label says "deal" (Claude 2); the
// ChatGPT pair wanted regular menu prices in the race, so the page says it when
// any menu we read lists a lower one (the caller adds that line).
// Order: nearest circle that has one (lib/exhale NEAR_STEPS), then the lowest
// Puff Price, then the closer store, then the newer read. Open or closed doesn't
// change the order (GPT-2: "cheapest" must be true; the ticket shows the hours).
// Nothing at the size priced -> null, and the caller keeps today's pick under a
// label that never says "cheapest". Pure: no I/O.
// =============================================================================

import { isConditional, milesTo, needsQuantity, NEAR_STEPS, type ExDeal, type Origin } from "./exhale";
import { kindOf } from "./otd";

export type EverydaySize = "eighth" | "cart_1g" | "edible_100mg";

export const EVERYDAY: Record<EverydaySize, { short: string; plural: string; anyMenu: string }> = {
  eighth: { short: "eighth", plural: "eighths", anyMenu: "eighth" },
  cart_1g: { short: "1g cart", plural: "1g carts", anyMenu: "1g cart" },
  edible_100mg: { short: "100mg edible", plural: "100mg edibles", anyMenu: "100mg gummies" },
};

/** The everyday size a deal page compares, from its category slug. "all" leads with the eighth (the team's
 *  mixed-page call: no winner across types; flower first is a layout choice, labeled). */
export function sizeForCategory(category: string): EverydaySize | null {
  if (category === "flower" || category === "all") return "eighth";
  if (category === "vapes") return "cart_1g";
  if (category === "edibles") return "edible_100mg";
  return null;
}

type Size = { grams: number | null; mg: number | null } | null | undefined;
export type PickDeal = ExDeal & {
  money?: { kind: string; puffPrice?: number | null; size?: Size; readAt?: string | null } | null;
};

const NOT_AN_EIGHTH = /\b(ground|shake|trim|pre[- ]?rolls?|joints?|blunts?|infused|moon ?rocks?|kaviar|caviar)\b/i;
const NOT_A_CART = /\b(disposables?|all[- ]in[- ]ones?|aios?|ready[- ]to[- ]use|pens?)\b/i;
const close = (a: number | null | undefined, b: number) => a != null && Math.abs(a - b) < 0.01;
const cents = (n: number) => Math.round(n * 100);

/** True when the deal is one priced item at that everyday size. */
export function fitsSize(d: PickDeal, size: EverydaySize): boolean {
  const m = d.money;
  if (!m || m.puffPrice == null || !m.size) return false;
  if (m.kind !== "puff" && m.kind !== "same_price") return false;
  const title = d.deal_title || d.title || "";
  const kind = kindOf(title, d.category);
  if (size === "eighth") return kind === "flower" && close(m.size.grams, 3.5) && !NOT_AN_EIGHTH.test(title);
  if (size === "cart_1g") return kind === "vape" && close(m.size.grams, 1) && !NOT_A_CART.test(title);
  return kind === "edible" && m.size.mg != null && Math.abs(m.size.mg - 100) < 0.5;
}

export type CheapestPick = {
  deal: PickDeal;
  miles: number | null;
  scope: "near" | "widened" | "region";
  /** The circle the pick came from, in miles (null for the region). */
  radius: number | null;
  /** Priced deals at that size in that circle, and the stores they're at. */
  count: number;
  stores: number;
  /** Priced deals at that size in that circle left out because a deal from the last two reads goes first
   *  (lib/dealFreshness preferRecent). The count line says so (Matthew, Dec 31, 2026: "Say what it counts"). */
  older?: number;
};

const slugOf = (d: ExDeal) => d.listing_slug || d.slug || d.name || "";
const readOf = (d: PickDeal) => d.money?.readAt || d.verified_at || "";

/** Every deal that can take part at that size (one priced item, open to every adult, not a multi-buy), lowest Puff
 *  Price first, a tie to the newer read. No distance: the Central IL order (Deal of the Day, its runners-up). */
export function rankAtSize<T extends PickDeal>(deals: T[], size: EverydaySize): T[] {
  return deals
    .filter((d) => fitsSize(d, size) && !isConditional(d) && !needsQuantity(d))
    .sort((x, y) => cents(x.money!.puffPrice!) - cents(y.money!.puffPrice!) || readOf(y).localeCompare(readOf(x)));
}

/** The lowest Puff Price at one everyday size near the visitor, or null when no deal at that size has one. */
export function cheapestDealPick<T extends PickDeal>(deals: T[], size: EverydaySize, origin: Origin | null | undefined): (Omit<CheapestPick, "deal"> & { deal: T }) | null {
  const eligible = rankAtSize(deals, size);
  if (!eligible.length) return null;
  const rows = eligible.map((d) => ({ d, m: origin ? milesTo(d, origin) : null }));
  const order = (x: { d: T; m: number | null }, y: { d: T; m: number | null }) =>
    cents(x.d.money!.puffPrice!) - cents(y.d.money!.puffPrice!) ||
    (x.m ?? Infinity) - (y.m ?? Infinity) ||
    readOf(y.d).localeCompare(readOf(x.d));
  const done = (list: typeof rows, scope: CheapestPick["scope"], radius: number | null) => {
    const sorted = [...list].sort(order);
    return { deal: sorted[0].d, miles: sorted[0].m, scope, radius, count: list.length, stores: new Set(list.map((x) => slugOf(x.d))).size };
  };
  if (rows.some((x) => x.m != null)) {
    for (const [i, r] of NEAR_STEPS.entries()) {
      const inRange = rows.filter((x) => x.m != null && x.m <= r);
      if (inRange.length) return done(inRange, i === 0 ? "near" : "widened", r);
    }
    return null; // priced ones exist, but none within the widest circle: not "near" anything
  }
  return done(rows, "region", null);
}

/** The town's dollar pick (Dec 31, 2026: the town page's ticket, its share image and the town social post use this
 *  one function, so they name the same deal): the lowest Puff Price for an eighth deal at a store in that town. The
 *  town is the circle, so distance never breaks a tie (some rows carry a store point, some only the town's): the
 *  newer read does. */
export function townCheapestDeal<T extends PickDeal>(deals: T[], city: string, size: EverydaySize = "eighth"): (Omit<CheapestPick, "deal"> & { deal: T }) | null {
  const t = city.toLowerCase();
  const ranked = rankAtSize(deals.filter((d) => String(d.city || "").toLowerCase() === t), size);
  if (!ranked.length) return null;
  return { deal: ranked[0], miles: null, scope: "near", radius: null, count: ranked.length, stores: new Set(ranked.map(slugOf)).size };
}

/** A store page's ticket (Dec 30, 2026; Claude 2): its cheapest eighth deal, else its cheapest 1g cart deal, else
 *  its cheapest 100mg edible deal (the first size with a priced deal). The page and its search title both call this. */
export const STORE_SIZES: readonly EverydaySize[] = ["eighth", "cart_1g", "edible_100mg"];
export function storeCheapestDeal<T extends PickDeal>(deals: T[]): { size: EverydaySize; pick: Omit<CheapestPick, "deal"> & { deal: T } } | null {
  for (const size of STORE_SIZES) {
    const pick = cheapestDealPick(deals, size, null);
    if (pick) return { size, pick };
  }
  return null;
}

/** "Lowest of 6 priced eighth deals at 3 stores near you." / "The one priced eighth deal near you." */
export function countLine(p: Pick<CheapestPick, "count" | "stores" | "older">, size: EverydaySize, where: string): string {
  const e = EVERYDAY[size];
  // When deals from the last two reads went first, say what was counted and how many priced deals are from older
  // reads (Matthew, Dec 31, 2026: "Say what it counts"; the live cart row said "The one 1g cart deal in Central IL"
  // while four older NOXX carts were priced lower).
  const older = p.older && p.older > 0 ? p.older : 0;
  const reads = older ? " from our last two reads" : "";
  const tail = older ? `; ${older} more from older reads` : "";
  if (p.count === 1) return `The one ${e.short} deal ${where}${reads} with a price we can check${tail}.`;
  // One store's own page ("at this store"; "here" kept for older callers) doesn't count stores.
  const at = where === "here" || where === "at this store" ? "" : ` at ${p.stores} store${p.stores === 1 ? "" : "s"}`;
  return `Lowest of ${p.count} priced ${e.short} deals${at} ${where}${reads}${tail}.`;
}
