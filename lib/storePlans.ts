// lib/storePlans.ts: the three paid plans for dispensaries.
// Matthew, Dec 29, 2026: "the 99 is too low - let's have 3 Tiers 150/300/550",
// "simplistic, but heavily detailed information on what each Tier is".
// One source for /for-dispensaries/plans, the For Dispensaries page and the
// market report's offer box. Every line here must be something we deliver
// today, by code or by hand; nothing about ranking is ever for sale.

export type PlanId = "snapshot" | "watch" | "intelligence";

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

export const PLANS: Plan[] = [
  {
    id: "snapshot",
    name: "Market Snapshot",
    price: 150,
    promise: "Know where you stand.",
    oneLine: "Your private market report, every month.",
    bestFor: "One store that wants a clear monthly read on the stores around it.",
    locations: "1 store",
    includes: [
      "A private report for your store every month, as a link and a PDF",
      "The stores we track within 15 miles of yours (miles between town centers), and which of their menus we could read",
      "Which deals we saw on nearby stores' own sites, their listed discounts, and on how many days we saw them",
      "Your cheapest eighth, 1g cart and 100mg gummies against each nearby store's cheapest, any brand, with each store's own town tax, where we can read the menu",
      "Price moves near you this week",
      "Your page on PuffPrice: views and taps to open your own online menu, get directions, call you or visit your website",
      "The Google searches PuffPrice showed up for, and how many times",
      "What stands out, in plain words, and how many nearby menus we could read",
    ],
    know: "Where your prices and deals sit against the stores near you this month.",
    delivery: "By email in the first week of each month.",
  },
  {
    id: "watch",
    name: "Market Watch",
    price: 300,
    promise: "Know what's changing.",
    oneLine: "The monthly report, plus a Monday briefing on the stores you watch.",
    bestFor: "A store whose owner or manager wants to hear about changes every week, not once a month.",
    locations: "1 store",
    plus: "Everything in Market Snapshot, plus:",
    includes: [
      "A short briefing every Monday morning: who's cheapest near you that morning, and what changed since last week",
      "A watchlist of up to 5 nearby stores you pick, called out by name in every briefing and report",
      "Deals first seen, changed or no longer seen at the stores you watch",
      "30 days of deal history now; 60- and 90-day views as our history builds",
      "Same-product matches: the same menu-listed product (same brand, name and size) at your store and nearby stores, where the menus let us match it",
      "A short note on what changed and why it may be worth a look",
    ],
    know: "What changed around you this week, and which nearby stores are moving.",
    delivery: "Monthly report in the first week; the briefing every Monday morning, by email.",
    pick: true,
  },
  {
    id: "intelligence",
    name: "Market Intelligence",
    price: 550,
    promise: "See all your stores at once.",
    // GPT-1 round 14: a skeptical owner shouldn't have to guess what the extra $250 over Market Watch buys.
    oneLine: "Everything in Market Watch for up to 3 of your stores, plus one combined summary, one custom question answered each month and a 30-minute call every quarter.",
    bestFor: "Owners with two or three stores in Central Illinois.",
    locations: "Up to 3 stores",
    plus: "Everything in Market Watch, for each store, plus:",
    includes: [
      "A report, a Monday briefing and a watchlist for each store, up to 3",
      "Each store compared with its own nearby stores",
      "One summary across your stores: where each one is ahead of or behind its local market",
      "Your own stores side by side, where they carry the same size or the same product",
      "One custom question a month, answered from the menus and deals we read",
      "A 30-minute call every quarter to go over it together",
    ],
    know: "How each of your stores stacks up in its own market, and where they differ.",
    delivery: "Reports and the summary in the first week; briefings every Monday; a call each quarter.",
  },
];

/** The side-by-side table. true = included, false = not, a string = included with a limit. */
export const PLAN_TABLE: { row: string; cells: [boolean | string, boolean | string, boolean | string] }[] = [
  { row: "Stores covered", cells: ["1", "1", "Up to 3"] },
  { row: "Private monthly report (link + PDF)", cells: [true, true, "Each store"] },
  { row: "Stores we track within 15 miles", cells: [true, true, "Each store"] },
  { row: "Nearby deals: what, how deep, how often", cells: [true, true, true] },
  { row: "Shelf prices with tax: eighth, 1g cart, gummies", cells: [true, true, true] },
  { row: "Your PuffPrice page: views; menu, directions, phone and website taps", cells: [true, true, true] },
  { row: "Deal history (what we saw)", cells: ["30 days", "30, 60, 90 days*", "30, 60, 90 days*"] },
  { row: "Price changes vs a week ago", cells: ["Near you", "Near you + stores you watch", "Each store"] },
  { row: "Monday briefing by email", cells: [false, true, "Each store"] },
  { row: "Watchlist of stores you pick", cells: [false, "Up to 5", "Up to 5 each"] },
  { row: "Same-product price matches", cells: [false, "Where we can match", "Where we can match"] },
  { row: "One summary across your stores", cells: [false, false, true] },
  { row: "Custom question each month", cells: [false, false, "1"] },
  { row: "Call with us", cells: [false, false, "30 min a quarter"] },
];
export const PLAN_TABLE_NOTE = "* 60 and 90 days as our history builds.";

/** True of every plan. */
export const EVERY_PLAN: string[] = [
  "Your first report is free: one private Market Snapshot report, once per owner group, for the store you pick, like the sample, which may include clearly labeled previews of higher-plan features. No paid plan starts unless you ask for one.",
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
