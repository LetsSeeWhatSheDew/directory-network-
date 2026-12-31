// lib/storeMeta.ts: the search title and description for a store page.
// Search Console (Dec 1-30, 2026): store-name searches are PuffPrice's biggest
// pool. "cloud 9 dispensary", "cloud 9 springfield il" and their variants had
// ~900 impressions at positions 6-10 and 1 click; "bloom wellness northbrook",
// "puffers pekin" and "nuera pekin hours" ranked 5-30 with none. The old title
// ("Cloud9 Springfield — Deals, Hours & Directions") gave a searcher no reason
// to pick us over the store's own site. Lead with the town + IL, today's deal
// count, and the best everyday deal in the description. Pure, so it's tested.
// Dec 31, 2026 (Matthew: "Titles name the pick"): when the page's ticket is a priced deal (storeCheapestDeal), the
// title names it by its shelf price ("$24.50 Eighth Before Tax") and the description gives its Puff Price with every
// label; no priced deal keeps the count title and the biggest-percent description.
import { bestEveryday, pickFigure, pickWords } from "./cityMeta";
import { EVERYDAY, storeCheapestDeal, type PickDeal } from "./cheapestDeal";
import { nameWithCity } from "./dispensarySchema";
import type { ExDeal } from "./exhale";

const TITLE_MAX = 60; // the layout appends " | PuffPrice"

function fit(candidates: string[]): string {
  return candidates.find((t) => t.length <= TITLE_MAX) ?? candidates[candidates.length - 1];
}

export function storeMeta(name: string, city: string | null, deals: ExDeal[], formerly: string | null = null): { title: string; description: string } {
  const who = nameWithCity(name, city);
  const where = city ? `${who}, IL` : who;
  const n = deals.length;
  const isDispensary = /dispensar/i.test(name);
  const kind = isDispensary ? "" : " Dispensary";
  const cheap = storeCheapestDeal(deals as PickDeal[]);
  const fig = cheap ? pickFigure(cheap.pick.deal, cheap.size) : null;
  const words = cheap ? pickWords(cheap.pick.deal, null) : null;
  const figTitle = cheap && fig && words
    ? [
        `${where}${kind}: ${fig} & Hours`,
        `${where}: ${fig} & Hours`,
        `${where}${kind}: ${fig}`,
        `${where}: ${fig}`,
        `${who}: ${fig}`,
      ].find((t) => t.length <= TITLE_MAX) ?? null
    : null;
  const title = figTitle ? figTitle : n > 0
    ? fit([
        `${where}${kind}: ${n} Deal${n === 1 ? "" : "s"} Today & Hours`,
        `${where}: ${n} Deal${n === 1 ? "" : "s"} Today & Hours`,
        `${where}: Deals Today & Hours`,
        `${who}: Deals & Hours`,
      ])
    : fit([
        `${where}${kind}: Hours, Prices & Directions`,
        `${where}: Hours, Prices & Directions`,
        `${who}: Hours & Directions`,
      ]);
  const b = bestEveryday(deals);
  const at = !city ? "" : name.toLowerCase().includes(city.toLowerCase()) ? ", IL" : ` in ${city}, IL`;
  const was = formerly ? ` (formerly ${formerly})` : "";
  const lead = figTitle && cheap && words
    ? `Cheapest ${EVERYDAY[cheap.size].short} deal at ${name}${was}${at} with a price we can check: ${words}. `
    : b ? `${b.a.big} off today at ${name}${was}${at}. ` : `${name}${was}${at}. `;
  const count = n > 0
    ? `${n} deal${n === 1 ? "" : "s"} posted on the store's own site, checked several times a day. `
    : "No deal listed on PuffPrice right now. ";
  return { title, description: `${lead}${count}Today's hours, phone and directions. Nobody pays to rank.` };
}
