// lib/storePlans.ts: the two paid plans for dispensaries (three until Dec 30, 2026; see PLANS).
// Matthew, Dec 29, 2026: "the 99 is too low - let's have 3 Tiers 150/300/550",
// "simplistic, but heavily detailed information on what each Tier is".
// One source for /for-dispensaries/plans, the For Dispensaries page and the
// market report's offer box. Every line here must be something we deliver
// today, by code or by hand; nothing about ranking is ever for sale.

export type PlanId = "watch" | "intelligence";

export type Plan = {
  id: PlanId;
  name: string;
  price: number;
  /** The promise, 3-5 words. */
  promise: string;
  /** One line: what you get. */
  oneLine: string;
  bestFor: string;
  locations: string;
  /** "Everything in X, plus:" (none for the first plan). */
  plus?: string;
  includes: string[];
  /** What you'll know after reading it. */
  know: string;
  /** How and when it arrives. */
  delivery: string;
  /** The plan we point most single stores to. */
  pick?: boolean;
};

// Dec 30, 2026 (Matthew: "I don't think this is robust enough for it to have three tiers... change it from three
// down to two... the 30 minutes a quarter... should be a part of it no matter what"). Four-way round: GPT-1 (sales)
// $300 + $550; GPT-2 (QA) would keep $150 + $300; Claude 1 decided $300 + $550: the thin $150 plan goes, the free
// first report is the low-risk first step, and Market Watch keeps everything built today (Monday briefing,
// watchlist, same-product matches). The quarterly call is in both. New features are listed as COMING, not sold as live.
export const PLANS: Plan[] = [
  {
    id: "watch",
    name: "Market Watch",
    price: 300,
    promise: "Know where you stand, every week.",
    oneLine: "Your private market report every month, a Monday briefing on the stores you watch, and a call with us every quarter.",
    bestFor: "One store that wants to know where its prices and deals stand, and hear when nearby stores change.",
    locations: "1 store",
    includes: [
      "A private report for your store every month, as a link and a PDF",
      "The stores we track within 15 miles of yours (miles between town centers), and which of their menus we could read",
      "Which deals we saw on nearby stores' own sites, their listed discounts, and on how many days we saw them",
      "Your cheapest eighth, 1g cart and 100mg gummies against each nearby store's cheapest, any brand, with each store's own town tax, where we can read the menu",
      "Same-product matches: the same menu-listed product (same brand, name and size) at your store and nearby stores, where the menus let us match it",
      "A short briefing every Monday morning: who's cheapest near you that morning, and what changed since last week",
      "A watchlist of up to 5 nearby stores you pick, called out by name in every briefing and report",
      "Deals first seen, changed or no longer seen at the stores you watch",
      "30 days of deal history now; 60- and 90-day views as our history builds",
      "Your page on PuffPrice: views and taps to open your own online menu, get directions, call you or visit your website",
      "The Google searches PuffPrice showed up for, and how many times",
      "A 30-minute call with us every quarter to go over it together",
    ],
    know: "Where your prices and deals sit against the stores near you, and what changed this week.",
    delivery: "Monthly report in the first week; the briefing every Monday morning, by email; a call each quarter.",
    pick: true,
  },
  {
    id: "intelligence",
    name: "Market Intelligence",
    price: 550,
    promise: "See all your stores at once.",
    oneLine: "Everything in Market Watch for up to 3 of your stores, plus one combined summary and one custom question answered each month.",
    bestFor: "Owners with two or three stores in Central Illinois, or one store that wants its own question answered every month.",
    locations: "Up to 3 stores",
    plus: "Everything in Market Watch, for each store, plus:",
    includes: [
      "A report, a Monday briefing and a watchlist for each store, up to 3",
      "Each store compared with its own nearby stores",
      "One summary across your stores: where each one is ahead of or behind its local market",
      "Your own stores side by side, where they carry the same size or the same product",
      "One custom question a month, answered from the menus and deals we read",
      "The quarterly call covers all your stores",
    ],
    know: "How each of your stores stacks up in its own market, and where they differ.",
    delivery: "Reports and the summary in the first week; briefings every Monday; a call each quarter.",
  },
];

/** Coming to both plans at no extra cost. Built from the whole-menu reads that started Dec 30, 2026 (Claude 2's
 *  feasibility read, GPT-2's wording). Not sold as live: each one joins the report once it works on real menus. */
export const COMING: { what: string; detail: string }[] = [
  { what: "Changes at the stores you watch", detail: "Menu-listed price changes, and products marked sold out or no longer listed, on products you also carry. We started saving these on December 30, 2026. Menus don't show units or real stock." },
  { what: "Your whole menu, priced", detail: "Every product and size on your menu against the same menu-listed product nearby, on the menus we can read. Matching across different menu systems is partial at first." },
  { what: "What they list that you don't", detail: "Brands and products on nearby menus we read in full that we didn't find on yours, and the reverse. A missing listing doesn't prove a store doesn't carry it." },
  { what: "Nearby deals in the stores' own words", detail: "Each deal's wording, plus any conditions and end date the store gives." },
  { what: "Which days stores post deals", detail: "The weekdays we've seen nearby stores post each kind of deal, from our day-by-day log since April. It shows what we saw, not a promised schedule." },
];
export const COMING_NOTE = "Each one joins your report once it works on real menus, at no extra cost. We'll tell you when.";

/** The side-by-side table. true = included, false = not, a string = included with a limit. */
export const PLAN_TABLE: { row: string; cells: [boolean | string, boolean | string] }[] = [
  { row: "Stores covered", cells: ["1", "Up to 3"] },
  { row: "Private monthly report (link + PDF)", cells: [true, "Each store"] },
  { row: "Stores we track within 15 miles", cells: [true, "Each store"] },
  { row: "Nearby deals: what, how deep, how often", cells: [true, true] },
  { row: "Shelf prices with tax: eighth, 1g cart, gummies", cells: [true, true] },
  { row: "Same-product price matches", cells: ["Where we can match", "Where we can match"] },
  { row: "Monday briefing by email", cells: [true, "Each store"] },
  { row: "Watchlist of stores you pick", cells: ["Up to 5", "Up to 5 each"] },
  { row: "Deal history (what we saw)", cells: ["30, 60, 90 days*", "30, 60, 90 days*"] },
  { row: "Price changes vs a week ago", cells: ["Near you + stores you watch", "Each store"] },
  { row: "Your PuffPrice page: views; menu, directions, phone and website taps", cells: [true, true] },
  { row: "Call with us", cells: ["30 min a quarter", "30 min a quarter"] },
  { row: "One summary across your stores", cells: [false, true] },
  { row: "Custom question each month", cells: [false, "1"] },
];
export const PLAN_TABLE_NOTE = "* 60 and 90 days as our history builds.";

/** True of every plan. */
export const EVERY_PLAN: string[] = [
  "Your first report is free: one private report, once per owner group, for the store you pick, like the sample. No paid plan starts unless you ask for one.",
  "A 30-minute call with us every quarter, to go over your reports together.",
  "Nobody pays to rank, including subscribers. Paying never changes where your deals show up, or anyone else's.",
  "We say what we could read. If we could read 5 of 10 nearby menus, the report says 5 of 10.",
  "Every number says where it came from and when we read it.",
  "Send us the page on your site that shows a fix. We check it and correct what it confirms, usually within one business day.",
  "Your report is private: anyone with an active private link can open it, so share it only with people you choose.",
  "Month to month, billed by invoice. No long-term contract: a short service agreement is signed before the first invoice. Cancel any time with the notice it sets.",
  "Shoppers never pay, and never need an account.",
];

/** What no plan includes, said plainly so nobody buys the wrong thing. */
export const NO_PLAN: { what: string; why: string }[] = [
  { what: "Another store's sales, units sold or stock", why: "A menu listing doesn't prove it's on the shelf, and menus don't show sales." },
  { what: "Anyone's costs or margins", why: "We only see posted prices." },
  { what: "Instant alerts", why: "We read each store's own site several times a day, not minute by minute." },
  { what: "Menus we can't read", why: "Some load in ways we can't read yet. Your report names them." },
  { what: "A promise of more customers", why: "We show what happened on PuffPrice. We don't promise traffic." },
  { what: "Better placement on PuffPrice", why: "Not for sale, at any price." },
];

export const PLANS_FROM = Math.min(...PLANS.map((p) => p.price));
