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
import { pickDealOfTheDay, type LiveDeal } from "../dealOfTheDay";
import { bigLabel, bigMoney, type MoneyLike } from "../bigMoney";
import { cleanDealTitle, saveLabel, type ExDeal, type NearPick, type Origin } from "../exhale";

export function pickTopDeal(data: Pick<GoldHome, "all" | "pool" | "open">, origin: Origin | null, now: number = Date.now()): NearPick | null {
  const nearAll = pickOpenFirst(data.pool, origin, data.open);
  const recentPool = preferRecent(data.pool, now);
  const nearRecent = recentPool === data.pool ? nearAll : pickOpenFirst(recentPool, origin, data.open);
  const near = nearRecent && nearAll && nearRecent.scope === nearAll.scope ? nearRecent : nearAll;
  if (near?.scope !== "region") return near;
  // No location (or nothing near it): the same deal as the Deal of the Day page, same tie rotation.
  const dotd = pickDealOfTheDay(data.all.filter((d) => d.money?.kind !== "sold_out") as LiveDeal[], { now });
  return dotd.status === "ok" ? { deal: dotd.pick, miles: null, scope: "region" } : near;
}

type AlertDeal = ExDeal & { name?: string | null; money?: MoneyLike | null };

/** The phone alert's words for a pick: the deal, the store, and the ticket's own dollar figure and label
 *  (lib/bigMoney) when there is one. No figure = no dollar amount: never one made from a percent. */
export function alertText(deal: AlertDeal, city: string | null): { title: string; body: string; money: string | null } {
  const title = cleanDealTitle(deal.deal_title);
  const save = saveLabel(deal as never);
  const big = bigMoney(deal);
  const money = big ? `${big.num} ${bigLabel(big)}` : null;
  const store = deal.name || "a store near you";
  return {
    title: `Today's top pick ${city ? `near ${city}` : "across Central IL"}`,
    body: `${save ? `${save} · ` : ""}${title} at ${store}${money ? ` · ${money}` : ""}`.slice(0, 180),
    money,
  };
}
