// lib/home/topPick.ts
// Pile: plumbing
// =============================================================================
// Today's top pick, one function for the homepage ticket and the daily phone
// alert (Dec 30, 2026). Before this the alert picked on its own: it skipped the
// "seen in the last two reads" rule and Deal of the Day, and (with no money
// labels loaded) the sold-out filter, so a phone could be sent a different deal
// than the homepage showed for that town, or a special the store shows sold out
// (Claude 2's code read; Claude 1 checked it in code).
// Order (homepage rules since round 13): open stores first; a deal seen in the
// last two reads wins when it doesn't send you farther; with no location, the
// pick is exactly today's Deal of the Day. Pure: no I/O.
// =============================================================================

import { pickOpenFirst, type GoldHome } from "./goldData";
import { preferRecent } from "../dealFreshness";
import { pickDealOfTheDay, regionPickAtSize, type LiveDeal } from "../dealOfTheDay";
import { bigLabel, bigMoney, type MoneyLike } from "../bigMoney";
import { cleanDealTitle, saveLabel, type ExDeal, type NearPick, type Origin } from "../exhale";
import { cheapestDealPick, EVERYDAY, type EverydaySize, type PickDeal } from "../cheapestDeal";

/** The pick, and when it's the dollar pick (Dec 30, 2026, rule A), what it was compared against. */
export type TopPick = NearPick & {
  cheapest?: { size: EverydaySize; count: number; stores: number; radius: number | null; older?: number };
  /** True when the pick is today's Deal of the Day (no location, or nothing near it). */
  dotd?: boolean;
};

/** The ticket's label for a pick, in words that say what it is: "Cheapest eighth deal near Peoria" for the dollar
 *  pick; otherwise "Biggest advertised discount near Peoria" (never "cheapest", never "top pick" for a percent race:
 *  GPT-1 and GPT-2, Dec 30). `where` is "near Peoria" / "near you" / "in Peoria". */
export function pickLabel(p: TopPick | null, where: string): string {
  if (p?.cheapest) {
    const e = EVERYDAY[p.cheapest.size].short;
    if (p.scope === "region") return `Cheapest ${e} deal · Central IL`;
    if (p.scope === "widened") return `Cheapest ${e} deal within ${p.cheapest.radius} mi`;
    return `Cheapest ${e} deal ${where}`;
  }
  if (p?.dotd) return "Deal of the Day · Central IL";
  if (p?.scope === "region") return "Biggest advertised discount · Central IL";
  if (p?.scope === "widened") return "Closest big discount";
  return `Biggest advertised discount ${where}`;
}

/** The homepage's pick at one everyday size (Dec 31, 2026: the 1g cart and 100mg edible rows under the ticket): the
 *  same reach as the eighth (nearest circle with one, a deal from the last two reads first in the same circle), and
 *  with no location (or nothing near) the Central IL order Deal of the Day uses. Null when nothing at the size is
 *  priced: that row isn't shown. */
export function pickAtSize(data: Pick<GoldHome, "all">, size: EverydaySize, origin: Origin | null, now: number = Date.now()): TopPick | null {
  const c = cheapestInSameCircle(pricedPool(data.all) as PickDeal[], size, origin, now);
  if (c && c.scope !== "region") return { deal: c.deal, miles: c.miles, scope: c.scope, cheapest: { size, count: c.count, stores: c.stores, radius: c.radius, older: c.older } };
  const r = regionPickAtSize(data.all.filter((d) => d.money?.kind !== "sold_out") as LiveDeal[], size, now);
  return r ? { deal: r.deal, miles: null, scope: "region", cheapest: { size, count: r.count, stores: r.stores, radius: null, older: r.older } } : null;
}

/** Every deal that isn't shown sold out. The dollar pick ranks all of them: the homepage's `pool` keeps only a few deals
 *  per store, biggest discount first, so a store's cheapest priced deal could be cut before it was compared (Claude 2's
 *  review, Dec 31, 2026: a $25 cart at a store with three bigger percent deals). */
function pricedPool<T extends { money?: { kind?: string } | null }>(all: T[]): T[] {
  return all.filter((d) => d.money?.kind !== "sold_out");
}

/** The cheapest deal at a size near `origin`, preferring one seen in the last two reads when it's in the SAME circle
 *  (same radius: "widened" covers several radii, and a fresher deal must never send someone farther). */
function cheapestInSameCircle(pool: PickDeal[], size: EverydaySize, origin: Origin | null, now: number) {
  const recentPool = preferRecent(pool, now);
  const cAll = cheapestDealPick(pool, size, origin);
  const cRecent = recentPool === pool ? cAll : cheapestDealPick(recentPool, size, origin);
  // The fresher pick carries how many priced deals in the same circle came from older reads (its count line says so).
  return cRecent && cAll && cRecent.scope === cAll.scope && cRecent.radius === cAll.radius
    ? (cRecent === cAll ? cAll : { ...cRecent, older: Math.max(0, cAll.count - cRecent.count) })
    : cAll;
}

export function pickTopDeal(data: Pick<GoldHome, "all" | "pool" | "open">, origin: Origin | null, now: number = Date.now()): TopPick | null {
  const recentPool = preferRecent(data.pool, now);
  // Dollars first (Dec 30, 2026; the four-way team's rule A, lib/cheapestDeal): the lowest Puff Price for an eighth
  // deal near the visitor, over every deal (not the per-store highlight pool). Mixed pages have no winner across
  // product types; the eighth leads as a layout choice and the label says so. A deal seen in the last two reads wins
  // when it's in the same circle.
  const c = cheapestInSameCircle(pricedPool(data.all) as PickDeal[], "eighth", origin, now);
  if (c && c.scope !== "region") return { deal: c.deal, miles: c.miles, scope: c.scope, cheapest: { size: "eighth", count: c.count, stores: c.stores, radius: c.radius, older: c.older } };
  // No priced eighth deal near the visitor: the older pick, labeled as what it is (pickLabel).
  const nearAll = c ? null : pickOpenFirst(data.pool, origin, data.open);
  const nearRecent = c ? null : recentPool === data.pool ? nearAll : pickOpenFirst(recentPool, origin, data.open);
  const near = nearRecent && nearAll && nearRecent.scope === nearAll.scope ? nearRecent : nearAll;
  if (near && near.scope !== "region") return near;
  // No location (or nothing near it): exactly today's Deal of the Day (Dec 31, 2026: the cheapest eighth deal in
  // Central IL, else the biggest advertised discount), so the homepage, /deal-of-the-day, its share images and the
  // daily post name the same deal.
  const dotd = pickDealOfTheDay(data.all.filter((d) => d.money?.kind !== "sold_out") as LiveDeal[], { now });
  if (dotd.status === "ok") {
    return {
      deal: dotd.pick,
      miles: null,
      scope: "region",
      dotd: true,
      cheapest: dotd.cheapest ? { size: "eighth", count: dotd.cheapest.count, stores: dotd.cheapest.stores, radius: null, older: dotd.cheapest.older } : undefined,
    };
  }
  if (c) return { deal: c.deal, miles: c.miles, scope: c.scope, cheapest: { size: "eighth", count: c.count, stores: c.stores, radius: c.radius, older: c.older } };
  return near;
}

type AlertDeal = ExDeal & { name?: string | null; money?: MoneyLike | null };

/** The phone alert's words for a pick: the deal, the store, and the ticket's own dollar figure and label
 *  (lib/bigMoney) when there is one. No figure = no dollar amount: never one made from a percent. */
export function alertText(deal: AlertDeal, city: string | null, pick?: TopPick | null): { title: string; body: string; money: string | null } {
  const title = cleanDealTitle(deal.deal_title);
  const save = saveLabel(deal as never);
  const big = bigMoney(deal);
  const money = big ? `${big.num} ${bigLabel(big)}` : null;
  const store = deal.name || "a store near you";
  return {
    // With the pick, its own label (the dollar pick or "Biggest advertised discount"); the old words only for callers
    // that pass no pick.
    title: pick ? pickLabel(pick, city ? `near ${city}` : "near you") : `Today's deal ${city ? `near ${city}` : "across Central IL"}`,
    body: `${save ? `${save} · ` : ""}${title} at ${store}${money ? ` · ${money}` : ""}`.slice(0, 180),
    money,
  };
}
