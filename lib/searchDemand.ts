// lib/searchDemand.ts — how often Google showed PuffPrice's pages.
// Copied from Google Search Console (property sc-domain:puffprice.com, web
// search) through Windsor.ai on 2026-12-28. Not fetched live: Search Console
// has no public key we can ship. Refresh by hand (Windsor's free plan keeps 30
// days), keep the window and date honest, and never fill in a city that wasn't
// in the report.

export const SEARCH_WINDOW = { from: "Nov 29, 2026", to: "Dec 26, 2026", pulled: "Dec 28, 2026" };

/** Impressions for /city/<slug> in SEARCH_WINDOW. Missing = not in the pages report. */
export const CITY_IMPRESSIONS: Record<string, number> = {
  champaign: 470,
  pekin: 399,
  "east-peoria": 306,
  urbana: 286,
  springfield: 257,
  peoria: 135,
  bloomington: 28,
  normal: 25,
  "peoria-heights": 4,
};

/** Whole-site totals for the window, and the earlier copied window (Oct 12 – Nov 8)
 *  for comparison (the 4 weeks right before aren't kept on the free plan). */
export const SITE_SEARCH = {
  now: { impressions: 7115, clicks: 18, pagesShown: 150 },
  before: { from: "Oct 12, 2026", to: "Nov 8, 2026", impressions: 3370, clicks: 9, pagesShown: 69 },
};

/** Top deal searches PuffPrice appeared for in SEARCH_WINDOW, with impressions
 *  (store names and phone-number searches left out). */
export const TOP_SEARCHES: Array<[string, number]> = [
  ["dispensary deals", 101],
  ["vape cart deals near me", 98],
  ["dispensary deals near me", 94],
  ["weed deals near me", 76],
  ["edibles deals near me", 67],
  ["weed deals", 61],
  ["pre-roll deals near me", 57],
  ["cannabis deals near me", 48],
  ["cannabis vape deals near me", 48],
  ["weed deals springfield", 43],
];
