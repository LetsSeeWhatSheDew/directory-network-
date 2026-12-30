// lib/scraper/dealCost.ts
// =============================================================================
// A deal's REAL cost, out the door, or no number at all.
//
// Why (Matthew, Dec 30, 2026): "cost would be fine too, but... that's not
// there either", "i want them right, accurate, not fake". The Dec 30 audit
// found a real price on the store's own page for 277 of 368 deals; the cards
// showed none. This decides, for one deal at one store, whether a real cost can
// be stated, and what it is.
//
// A cost is given only when ALL of these hold; otherwise `ok: false` and the
// reason, in plain words:
//   1. The deal names exactly ONE product-size on the store's own menu: the
//      product's full name (and its brand, when it has one) are in the deal's
//      own words, and a size in the deal's words must be that size.
//   2. The price is the store's own: the plain price in the deal's own words,
//      or the sale price the store's menu shows for that product. If both are
//      there and differ, no number (we don't pick one).
//   3. The deal isn't a bundle ("2 for $50", BOGO, buy N): that price needs
//      more than one item.
//   4. The tax rate comes from the product's type (and THC %, for flower and
//      pre-rolls, when the menu lists it; when it doesn't, taxTierByType's rule
//      and a thcNote on the card); the store's town fixes local tax.
// A percent off a menu price that the menu itself doesn't show discounted is
// NOT worked out here: the store hasn't shown that number, so neither do we.
//
// The caller passes the store's products seen in its latest menu read (e.g.
// store_products.last_seen_at within 36 hours), so a stale price never counts.
// Pure: no I/O.
// =============================================================================

import { calculateOutTheDoor, type ThcTier } from "../taxRates";
import { ratesFor, THC_OVER, THC_UNDER } from "../otd";
import { sizeFrom, type StoreProduct } from "./storeProducts";
import type { StatedPrice } from "./dealDetail";

export type DealCost =
  | {
      ok: true;
      pretax: number;
      outTheDoor: number;
      tier: ThcTier;
      /** The THC the tax was figured at when the menu doesn't list it (taxTierByType), else null. */
      thcNote: string | null;
      city: string;
      source: "deal_words" | "menu_sale" | "menu_special";
      product: { product_key: string; name: string; brand: string | null; size_text: string | null };
    }
  | { ok: false; reason: string; matches: number };

const norm = (s: string | null | undefined) =>
  String(s || "")
    .toLowerCase()
    .replace(/[\u2122\u00ae]/g, "")
    .replace(/['\u2019]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9.%$/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const hasPhrase = (hay: string, needle: string) => !!needle && ` ${hay} `.includes(` ${needle} `);

/** A multi-buy or bundle price in the deal's words ("2 for $50", BOGO, buy N, mix & match). */
export const BUNDLE = /\b\d+\s*(?:for|\/)\s*\$\s?\d|\bbogo\b|\bb\dg\d\b|\bbuy\s+(?:\d|one|two|three)\b|\bmix\s*(?:&|and|n)\s*match\b|\bbundle\b|\bany\s+\d+\b/i;

const INFUSED = /infused|[ck]aviar|moon ?rock|kief|hash|diamond/;

/** The Illinois tier for one product, or null when its type or THC doesn't settle it. */
export function taxTierOf(p: Pick<StoreProduct, "category" | "subcategory" | "name" | "thc_text">): ThcTier | null {
  const what = `${p.category || ""} ${p.subcategory || ""}`.toLowerCase();
  const name = (p.name || "").toLowerCase();
  if (/edible|gumm|chocolate|beverage|drink|tincture|topical|capsule|lozenge|baked|candy|chew/.test(what)) return "edible";
  if (/vape|vapor|cart|concentrate|extract|dab|wax|resin|rosin|shatter|badder|budder|sauce|diamond/.test(what)) return "concentrate";
  if (/flower|pre-?roll|preroll|joint|bud/.test(what)) {
    if (INFUSED.test(name)) return null; // infused pre-rolls / flower are usually >35%: not certain
    const m = String(p.thc_text || "").match(/(\d{1,2}(?:\.\d+)?)(?:-(\d{1,2}(?:\.\d+)?))?%/);
    if (!m) return null; // THC not listed: ≤35% or not isn't certain
    const hi = Number(m[2] ?? m[1]);
    return hi > 35 ? "concentrate" : "flower";
  }
  return null;
}

/**
 * Matthew's rule (Dec 30, 2026, "By product type"): the tier by the product's type when the menu
 * doesn't settle it. Flower and plain pre-rolls with no THC listed are taxed at 35% THC or under;
 * infused pre-rolls and moon rocks with no THC listed are taxed as over 35%. Either way `thcNote`
 * says so on the card, since the THC isn't known. Edibles and carts are settled by type (taxTierOf).
 * null = the type itself isn't known.
 */
export function taxTierByType(p: Pick<StoreProduct, "category" | "subcategory" | "name" | "thc_text">): { tier: ThcTier; thcNote: string | null } | null {
  const known = taxTierOf(p);
  if (known) return { tier: known, thcNote: null };
  const what = `${p.category || ""} ${p.subcategory || ""}`.toLowerCase();
  if (!/flower|pre-?roll|preroll|joint|bud/.test(what)) return null;
  const m = String(p.thc_text || "").match(/(\d{1,2}(?:\.\d+)?)(?:-(\d{1,2}(?:\.\d+)?))?%/);
  if (m) return { tier: Number(m[2] ?? m[1]) > 35 ? "concentrate" : "flower", thcNote: null }; // infused, THC listed
  return INFUSED.test((p.name || "").toLowerCase()) ? { tier: "concentrate", thcNote: THC_OVER } : { tier: "flower", thcNote: THC_UNDER };
}

/** The real out-the-door cost of one deal at one store, or why there isn't one. */
export function dealRealCost(opts: {
  storeText: string;
  finePrint?: string | null;
  statedPrices?: StatedPrice[];
  products: StoreProduct[];
  city: string;
  storeSlug?: string | null;
}): DealCost {
  const words = `${opts.storeText} ${opts.finePrint || ""}`;
  if (BUNDLE.test(words)) return { ok: false, reason: "a bundle price: it needs more than one item", matches: 0 };
  const text = norm(words);
  const want = sizeFrom(words);
  const matches = opts.products.filter((p) => {
    const name = norm(p.name);
    if (name.length < 3 || !hasPhrase(text, name)) return false;
    const brand = norm(p.brand);
    const brandNamed = !!brand && (name.includes(brand) || hasPhrase(text, brand));
    if (brand && !brandNamed) return false;
    // A short name ("LFG") is only exact together with its brand.
    if (name.length < 6 && !brandNamed) return false;
    if (want.grams != null && p.grams != null && Math.abs(p.grams - want.grams) > 0.01) return false;
    if (want.mg != null && p.mg_total != null && Math.abs(p.mg_total - want.mg) > 0.01) return false;
    if ((want.grams != null && p.grams == null && p.mg_total == null) || (want.mg != null && p.mg_total == null && p.grams == null)) return false;
    return true;
  });
  const keys = new Set(matches.map((m) => m.product_key));
  if (!keys.size) return { ok: false, reason: "no product on the store's menu is named in the deal", matches: 0 };
  if (keys.size > 1) return { ok: false, reason: `the deal fits ${keys.size} menu items (sizes or products), not one`, matches: keys.size };
  const p = matches[0];
  if (p.in_stock === false) return { ok: false, reason: "the menu shows that item out of stock", matches: 1 };

  const stated = (opts.statedPrices || []).filter((x) => x.role !== "regular" && !/ for |off/.test(x.text));
  const statedSale = stated.find((x) => x.role === "sale") ?? (stated.length === 1 ? stated[0] : null);
  const menuSale = p.price_sale != null && !BUNDLE.test(p.sale_note || "") ? p.price_sale : null;
  let pretax: number;
  let source: "deal_words" | "menu_sale";
  if (statedSale && menuSale != null && Math.abs(statedSale.amount - menuSale) >= 0.01) {
    return { ok: false, reason: `the deal says $${statedSale.amount.toFixed(2)} but the menu shows $${menuSale.toFixed(2)}`, matches: 1 };
  }
  if (statedSale) {
    if (p.price_regular != null && statedSale.amount > p.price_regular + 0.005) {
      return { ok: false, reason: `the deal's $${statedSale.amount.toFixed(2)} is above the menu's regular $${p.price_regular.toFixed(2)}`, matches: 1 };
    }
    pretax = statedSale.amount;
    source = "deal_words";
  } else if (menuSale != null) {
    pretax = menuSale;
    source = "menu_sale";
  } else {
    return { ok: false, reason: "the store doesn't show the deal price for that item", matches: 1 };
  }
  const typed = taxTierByType(p);
  if (!typed) return { ok: false, reason: "the item's product type isn't known, so its tax rate isn't", matches: 1 };
  const { tier, thcNote } = typed;
  const rates = ratesFor(opts.city, opts.storeSlug);
  if (!rates) return { ok: false, reason: `no tax rates on file for ${opts.city}`, matches: 1 };
  const outTheDoor = Math.round(calculateOutTheDoor(pretax, tier, rates).outTheDoor * 100) / 100;
  return {
    ok: true, pretax, outTheDoor, tier, thcNote, city: opts.city, source,
    product: { product_key: p.product_key, name: p.name, brand: p.brand, size_text: p.size_text },
  };
}

// -----------------------------------------------------------------------------
// The store's own link from a deal to its items: the menu marks each item with
// the special's name (Dutchie specialName, Joint/Sweed promo names, Jane
// special_title, Cresco applied_special.title). On Dec 30 the full-menu read
// found, e.g., NOXX's "50% Off Dr. Greenthumb 3.5g Flower" on exactly one item
// (LFG 1/8oz, $49 → $24.50) and Cookies Peoria Heights' "40% OFF PUMPKIN BITES"
// on exactly one item (Bubby's Baked 5pk 100mg, $25 → $15) — the same items
// the audit found by hand on the stores' special pages.
// -----------------------------------------------------------------------------

export type PricedItem = {
  product_key: string; name: string; brand: string | null; size_text: string | null;
  pretax: number; outTheDoor: number; tier: ThcTier;
  /** Set when the THC the tax was figured at isn't on the menu (taxTierByType). */
  thcNote: string | null;
};

export type SpecialItems = {
  /** Items the menu lists under this special (in stock or not known to be out). */
  count: number;
  /** Those items as the menu gives them, priced or not. */
  items: StoreProduct[];
  /** Of those, items with a sale price and a tax rate by type (these are the ones priced). */
  priced: PricedItem[];
  cheapest: PricedItem | null;
  priciest: PricedItem | null;
};

/** Every menu item the store lists under the deal's own special name, each with its real cost. */
export function itemsUnderSpecial(opts: { dealName: string; products: StoreProduct[]; city: string; storeSlug?: string | null }): SpecialItems {
  const want = norm(opts.dealName);
  const empty: SpecialItems = { count: 0, items: [], priced: [], cheapest: null, priciest: null };
  if (want.length < 6) return empty;
  const items = opts.products.filter((p) => p.in_stock !== false && (p.sale_note || "").split(" · ").some((n) => norm(n) === want));
  if (!items.length) return empty;
  const rates = ratesFor(opts.city, opts.storeSlug);
  const priced: PricedItem[] = [];
  for (const p of items) {
    const typed = taxTierByType(p);
    if (!rates || !typed || p.price_sale == null) continue;
    const { tier, thcNote } = typed;
    priced.push({
      product_key: p.product_key, name: p.name, brand: p.brand, size_text: p.size_text, pretax: p.price_sale, tier, thcNote,
      outTheDoor: Math.round(calculateOutTheDoor(p.price_sale, tier, rates).outTheDoor * 100) / 100,
    });
  }
  const byOtd = [...priced].sort((a, b) => a.outTheDoor - b.outTheDoor);
  return { count: items.length, items, priced, cheapest: byOtd[0] ?? null, priciest: byOtd[byOtd.length - 1] ?? null };
}

/**
 * The deal's real cost: first through the store's own special name on its menu
 * (exactly one item listed under it), then through the deal's own words
 * (dealRealCost). Several items under the special = no single number; the
 * caller can show itemsUnderSpecial's range, which is the store's own prices.
 */
export function dealCostFromMenu(opts: {
  dealName: string;
  storeText: string;
  finePrint?: string | null;
  statedPrices?: StatedPrice[];
  products: StoreProduct[];
  city: string;
  storeSlug?: string | null;
}): DealCost & { special?: SpecialItems } {
  const special = itemsUnderSpecial(opts);
  if (special.count === 1 && special.priced.length === 1) {
    const it = special.priced[0];
    return {
      ok: true, pretax: it.pretax, outTheDoor: it.outTheDoor, tier: it.tier, thcNote: it.thcNote, city: opts.city, source: "menu_special",
      product: { product_key: it.product_key, name: it.name, brand: it.brand, size_text: it.size_text }, special,
    };
  }
  if (special.count > 1) return { ok: false, reason: `the store lists ${special.count} items on this special`, matches: special.count, special };
  return dealRealCost(opts);
}
