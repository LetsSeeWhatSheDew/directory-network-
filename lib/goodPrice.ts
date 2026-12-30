// lib/goodPrice.ts — "Is this a good price?" (week 1's free tool, Matthew
// Dec 29, 2026: "Split it evenly / Half on the store test, half on one new
// free tool a week"). Pure and browser-safe: the page builds GoodPriceTown
// rows on the server from today's menu reads; the tool compares a shopper's
// shelf price, tax in, with every store we read near their town.
// Same three sizes as lib/menuPrices RefUnit, written out so browser code never imports that server file.
export type RefUnit = "eighth" | "cart_1g" | "gummies_100mg";
import type { ThcTier } from "./taxRates";

export type GoodPriceStore = {
  otd: number;
  store: string;
  slug: string;
  city: string;
  /** The store's own menu page (lib/orderLink.ts, built on the server), or null. */
  order?: string | null;
  lat?: number | null;
  lng?: number | null;
};
export type GoodPriceRef = { otds: number[]; cheapest: GoodPriceStore | null };
export type GoodPriceTown = {
  slug: string;
  name: string;
  refs: Record<RefUnit, GoodPriceRef>;
  /** Licensed stores within 15 miles, read or not (0 when unknown). GPT-2 round 14: say "5 of the 10", not "5 of the 5". */
  allStores?: number;
};

export const GOOD_SIZES: ReadonlyArray<{ ref: RefUnit; label: string; word: string; one: string }> = [
  { ref: "eighth", label: "Eighth (3.5g flower)", word: "eighth", one: "an eighth" },
  { ref: "cart_1g", label: "1g vape cart", word: "1g cart", one: "a 1g cart" },
  { ref: "gummies_100mg", label: "100mg gummies", word: "100mg pack of gummies", one: "100mg of gummies" },
];

/** Illinois excise: 10% at 35% THC or under (nearly all flower), 25% over 35% (most carts), 20% for infused products like gummies. */
export function tierFor(ref: RefUnit, cartOver35 = true): ThcTier {
  if (ref === "gummies_100mg") return "edible";
  if (ref === "cart_1g") return cartOver35 ? "concentrate" : "flower";
  return "flower";
}

/** Round the way the page shows money (toFixed), so "$X less" always matches the numbers on screen (GPT-2, round 10: $44.275 showed $44.27 but subtracted as $44.28). */
export const cents = (n: number) => Number(n.toFixed(2));

/** One row per store (its cheapest at this size, tax in), cheapest first. */
export function townRef(
  items: ReadonlyArray<{ otd: number; storeName: string; listingSlug: string; city: string; order?: string | null; lat?: number | null; lng?: number | null }>
): GoodPriceRef {
  const sorted = [...items].filter((i) => Number.isFinite(i.otd) && i.otd > 0).sort((a, b) => a.otd - b.otd);
  const top = sorted[0];
  return {
    otds: sorted.map((i) => cents(i.otd)),
    cheapest: top
      ? { otd: cents(top.otd), store: top.storeName, slug: top.listingSlug, city: top.city, order: top.order ?? null, lat: top.lat ?? null, lng: top.lng ?? null }
      : null,
  };
}

export function median(xs: ReadonlyArray<number>): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return cents(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2);
}

export type GoodPriceVerdict = {
  /** Stores we read near the town at this size. */
  n: number;
  /** Stores whose cheapest is lower than the shopper's total (by a cent or more). */
  cheaper: number;
  median: number | null;
  cheapest: GoodPriceStore | null;
  /** The shopper's total minus the cheapest store's (0 when theirs is lowest). */
  over: number;
};

export function goodPriceVerdict(total: number, ref: GoodPriceRef): GoodPriceVerdict {
  const t = cents(total);
  const cheaper = ref.otds.filter((x) => x < t - 0.005).length;
  const over = ref.cheapest ? Math.max(0, cents(t - ref.cheapest.otd)) : 0;
  return { n: ref.otds.length, cheaper, median: median(ref.otds), cheapest: ref.cheapest, over };
}
