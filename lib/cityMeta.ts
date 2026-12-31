// lib/cityMeta.ts: the search title and description for a city page, led by
// that city's best everyday deal (a plain percent or dollars off, not a
// first-time/veteran/"up to" deal, not a buy-several deal). Search Console
// (Oct 12-Nov 8, 2026): city pages were shown 2,500+ times and almost never
// clicked with a generic "Peoria Dispensary Deals Today" title. A real number
// in the result is the change. Pure, so it's unit tested.
// Dec 31, 2026 (Matthew: "Titles name the pick / Town and store search titles name the ticket's deal; percent stays
// when nothing is priced"): when the page's ticket is a priced deal (lib/cheapestDeal), the title names it by its
// shelf price before tax ("$35 Eighth Before Tax"; a flower Puff Price has to say "35% THC or under", which doesn't
// fit in ~60 characters) and the description gives the Puff Price with its full label. No priced deal: the
// biggest-percent title below, unchanged.
import { amountOf, isConditional, needsQuantity, storeName, productOf, cleanDealTitle, type ExDeal } from "./exhale";
import { townCheapestDeal, type EverydaySize, type PickDeal } from "./cheapestDeal";
import { dollarOf, dollarWords, usd0, type LiveDeal } from "./dealOfTheDay";

const TITLE_MAX = 60; // the layout appends " | PuffPrice"; Google shows ~60

// "$10 off any purchase over $75", "orders of $100+": a minimum spend, not an everyday saving.
const MIN_SPEND = /\b(over|above|of|spend(ing)?|min(imum)?)\s+\$\s?\d+|\$\s?\d+\s*\+|\$\s?\d+\s+or\s+more/i;

export function bestEveryday(deals: ExDeal[]) {
  let top: { d: ExDeal; a: NonNullable<ReturnType<typeof amountOf>> } | null = null;
  for (const d of deals) {
    const a = amountOf(d);
    if (!a || a.upTo || isConditional(d) || needsQuantity(d) || MIN_SPEND.test(`${d.deal_title || ""} ${d.title || ""}`)) continue;
    if (a.kind === "percent" && a.value < 10) continue;
    // Compare percent with percent first; a dollars-off deal only leads if no percent deal exists.
    if (!top || (a.kind === top.a.kind ? a.value > top.a.value : a.kind === "percent")) top = { d, a };
  }
  return top;
}

// First candidate that fits; the last one regardless.
function fit(candidates: string[]): string {
  return candidates.find((t) => t.length <= TITLE_MAX) ?? candidates[candidates.length - 1];
}

const SIZE_WORD: Record<EverydaySize, string> = { eighth: "Eighth", cart_1g: "1g Cart", edible_100mg: "100mg Edible" };

/** The ticket's deal in a title: "$35 Eighth Before Tax" (its shelf price); with no shelf price, "$44.80 1g Cart,
 *  Tax In" when its Puff Price needs no THC words. Null when neither fits honestly: the caller keeps its old title. */
export function pickFigure(d: PickDeal, size: EverydaySize): string | null {
  const m = d.money as ({ kind: string; shelfPrice?: number | null } | null | undefined);
  if (!m) return null;
  if ((m.kind === "puff" || m.kind === "same_price" || m.kind === "shelf") && m.shelfPrice != null && m.shelfPrice > 0) {
    return `${usd0(m.shelfPrice)} ${SIZE_WORD[size]} Before Tax`;
  }
  const dl = dollarOf(d as LiveDeal);
  return dl && /tax in/i.test(dl.label) && !dl.thc ? `${dl.num} ${SIZE_WORD[size]}, Tax In` : null;
}

/** "Rythm 3.5g Flower $35 at Trinity on University, $43.75 tax in (35% THC or under), from a $35 shelf price" —
 *  the ticket's deal and its figure with every label it carries on the page. */
export function pickWords(d: PickDeal, where: string | null): string | null {
  const dl = dollarOf(d as LiveDeal);
  if (!dl) return null;
  const what = cleanDealTitle(d.deal_title || d.title || "").replace(/[.\s]+$/, "");
  return `${what}${where ? ` at ${where}` : ""}, ${dl.num} ${dollarWords(dl)}`;
}

/** Store name without the town it's in ("NOXX East Peoria" in East Peoria -> "NOXX"). */
function shortStore(d: ExDeal, city: string): string {
  return storeName(d).replace(new RegExp(`\\s*${city}\\s*$`, "i"), "").trim() || storeName(d);
}

export function cityMeta(city: string, deals: ExDeal[], listingCount: number): { title: string; description: string } {
  const n = listingCount;
  const stores = `${n} ${city}, IL dispensar${n === 1 ? "y" : "ies"}`;
  // The town page's ticket: its cheapest eighth deal (the same function, so title and ticket never differ).
  const cheap = townCheapestDeal(deals as PickDeal[], city);
  const fig = cheap ? pickFigure(cheap.deal, "eighth") : null;
  const words = cheap ? pickWords(cheap.deal, storeName(cheap.deal)) : null;
  if (cheap && fig && words) {
    const store = shortStore(cheap.deal, city);
    return {
      title: fit([
        `${city}, IL Dispensary Deals Today: ${fig} at ${store}`,
        `${city}, IL Dispensary Deals Today: ${fig}`,
        `${city}, IL Dispensary Deals: ${fig}`,
        `${city} Dispensary Deals Today: ${fig}`,
        `${city} Dispensary Deals: ${fig}`,
      ]),
      description: `Cheapest eighth deal in ${city} with a price we can check: ${words}. ${deals.length} deal${deals.length === 1 ? "" : "s"} across ${stores}, checked on each store's own site. Nobody pays to rank.`,
    };
  }
  const b = bestEveryday(deals);
  if (!b) {
    return {
      title: fit([`${city}, IL Dispensary Deals Today`, `${city} Dispensary Deals Today`]),
      description: deals.length > 0
        ? `${deals.length} deal${deals.length === 1 ? "" : "s"} today across ${stores}, checked this morning on each store's own site. Hours, who's open now, and how to order ahead.`
        : `All ${stores}: hours, who's open now, order-ahead options, and deals as soon as a store posts one.`,
    };
  }
  const store = shortStore(b.d, city);
  const off = `${b.a.big} Off`;
  // ", IL" first: Search Console (Nov 15-Dec 14) shows "[town] il dispensary"
  // searches, and Springfield competes with Missouri and Massachusetts.
  const title = fit([
    `${city}, IL Dispensary Deals Today: ${off} at ${store}`,
    `${city}, IL Dispensary Deals Today: ${off}`,
    `${city} Dispensary Deals Today: ${off}`,
    `${city} Dispensary Deals: ${off} Today`,
  ]);
  // The store's own wording can repeat the percent ("iC Collective Live Resin
  // Vapes 55% Off"): drop it there so the description doesn't say it twice.
  const what = productOf(b.d)
    .replace(/[.\s]+$/, "")
    .replace(new RegExp(`\\s*[-–—:|]?\\s*(up to\\s+)?${b.a.big.replace(/[$%.]/g, (c) => `\\${c}`)}\\s*off\\b\\s*`, "i"), " ")
    .trim();
  const lead = `${b.a.big} off${what && what.length <= 50 ? ` ${what.charAt(0).toLowerCase() + what.slice(1)}` : ""} at ${storeName(b.d)} today.`;
  const description = `${lead} ${deals.length} deal${deals.length === 1 ? "" : "s"} across ${stores}, checked this morning on each store's own site. Nobody pays to rank.`;
  return { title, description };
}
