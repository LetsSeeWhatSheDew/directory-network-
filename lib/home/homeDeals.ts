// lib/home/homeDeals.ts
// Pile: plumbing
// The homepage's deals with their money labels and menu totals, loaded one way for the homepage and the daily
// phone alert (Dec 30, 2026), so both see the same pool: the sold-out filter in getGoldHome reads `money`,
// which only this step attaches. Server only (the money step reads private menu rows with the service key).
import { getGoldHome, type GoldHome } from "./goldData";
import { withMenuTotals } from "../menuDealTotals";
import { withDealMoney } from "../dealMoneyHome";

export function getHomeDeals(): Promise<GoldHome> {
  return getGoldHome(async (ds) => withDealMoney(await withMenuTotals(ds)));
}
