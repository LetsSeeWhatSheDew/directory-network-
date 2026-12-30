// lib/otd.ts — out-the-door prices: what a deal really costs at the register.
// Only for deals that state a real price in their own words ("$120 OZ",
// "2 for $60 … concentrate"). Percent deals have no shelf price, so they get
// no dollar figure — never a guess. Tax math is lib/taxRates (each tax on the
// shelf price; none is charged on the excise — corrected Dec 30, 2026).
// Product type decides the excise tier; if we can't tell the type, no number.

import { CITY_TAX_RATES, calculateOutTheDoor, STATE_EXCISE_RATES, storeRates, TAX_RATES_LAST_UPDATED, type ThcTier, type CityTaxRates } from "./taxRates";

export type PriceParse = { price: number; qty: number; each: number | null; kind: "flower" | "vape" | "concentrate" | "edible" | "preroll" | null; label: string };

// Infused flower (usually over 35% THC → 25%): taxed like a concentrate, and its total says "over 35% THC".
// The live check of Dec 30, 2026 found "Kaviar 1g Moonrock" and "Good Green 1g Infused Multipacks" read
// as plain flower: moon rocks and Kaviar are infused on their own; a multipack is a pack of pre-rolls.
const INF_ALONE = /\b(moon ?rocks?|[ck]aviar)\b/i;
const INF_PREROLL = /\b(infused|diamond|[ck]aviar|moon ?rocks?)\b[^$]*\b(pre[- ]?rolls?|joints?|blunts?)\b|\b(pre[- ]?rolls?|joints?)\b[^$]*\b(infused|diamond|[ck]aviar)\b/i;
const INF_MULTIPACK = /\binfused\b[^$]*\bmulti-?packs?\b|\bmulti-?packs?\b[^$]*\binfused\b/i;
const KIND: Array<[RegExp, PriceParse["kind"]]> = [
  [INF_ALONE, "concentrate"],
  [INF_PREROLL, "concentrate"],
  [/\b(pre[- ]?rolls?|joints?|blunts?)\b/i, "preroll"],
  // "Rove 1g Reload" is Rove's refill cart (Dec 30 live check: it was read as flower from its "1g").
  [/\b(vapes?|carts?|cartridges?|pods?|tanks?|disposables?|all[- ]in[- ]ones?|aios?|reloads?)\b/i, "vape"],
  // The form wins over what it's made with: "Live Rosin Gummies" is an infused product (20%), not a concentrate
  // (Dec 30, 2026); so are Kanha's "Rosin Belts" (gummy belts; the Dec 30 live check had them at 25%).
  // Chocolates and mints stay below: strain names use them ("Kush Mints Live Resin").
  [/\b(edibles?|gumm(y|ies)|chews?|belts|drinks?|beverages?|tinctures?|capsules?|tablets?|softgels?|lozenges?)\b/i, "edible"],
  [INF_MULTIPACK, "concentrate"],
  [/\b(concentrates?|rosin|resin|wax|shatter|badder|budder|dabs?|diamonds?|rso|fso|sauce|crumble|distillates?|hash|kief)\b/i, "concentrate"],
  [/\bmulti-?packs?\b/i, "preroll"],
  [/\b(chocolates?|mints?)\b/i, "edible"],
  // Oils, syringes and applicators are extracts (FSO/RSO), taxed by THC: over 35% = 25%. After the edible
  // lines, so a tincture oil stays an infused product. Before the gram rule, which once read "1g Full Spectrum
  // Oil" as flower at 10% (Claude 2's find, Dec 30, 2026).
  [/\b(oils?|syringes?|applicators?)\b/i, "concentrate"],
  // "oz" only as a word: the brand Ozone read as ounces of flower ("2/$100 or $60ea Ozone, ... VapinApe,
  // Cookies, and Daze Off" is 2g vapes on NOXX's own page; Dec 30, 2026 live check).
  [/\b(oz\b|ounces?|flower|eighths?|quarters?|halves|half[- ]oz\b)/i, "flower"],
];
// A bare size ("1g") says flower only when the deal's category doesn't name its type: "1g Full Spectrum
// AIO" listed under vapes was taxed as flower (found live Dec 30, 2026, after the THC words made it show).
const SIZE_ONLY = /\b\d+(\.\d+)?\s*(g|grams?)\b/i;

const WORDNUM: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5 };

export function parsePrice(title: string, category?: string | null): PriceParse | null {
  const t = String(title || "").replace(/\s+Shop Now\b.*$/i, "").trim();
  // A ceiling, not a price. "under" only before a price: the brand Under The Lights is not a ceiling
  // ("4/$80 or $30 Under The Lights & Hustler's Ambition 1g Cart", NOXX, Dec 30, 2026).
  if (/\bor less\b|\bunder\s*\$\s*\d|\bstarting at\b|\bfrom \$/i.test(t)) return null;
  if (/%/.test(t)) return null; // percent deals have no shelf price
  // Dollar-off, spend thresholds and BOGO aren't a shelf price either.
  if (/\$\s*\d+(\.\d+)?\s*off\b|\b(save|spend|up to|orders? (of|over)|bogo|b\d+g\d+|get \w+ free)\b|\$\s*\d+(\.\d+)?\s*\+/i.test(t)) return null;
  // "Buy 3, Get 1 for $0.05": the penny price is for the free item, not a shelf price (Dec 27, 2026).
  if (/\bbuy\s+(\d+|one|two|three|four|five)\b[^$]{0,20}?\bget\b/i.test(t)) return null;
  // "2 for $60", "Two 14g Flower for $120", "3 for $27"
  // The count can't be a weight or a decimal ("3.5g for $25", "7 grams for $50").
  let m = t.match(/\b(?<![\d.])(\d+|one|two|three|four|five)(?!\.\d|\s*(?:g|grams?|mg|oz)\b)\s+for\s*\$\s*(\d+(?:\.\d{1,2})?)/i)
    || t.match(/\b(?<![\d.])(\d+|one|two|three|four|five)(?!\.\d|\s*(?:g|grams?|mg|oz)\b)\b[^$]{0,40}?\bfor\s*\$\s*(\d+(?:\.\d{1,2})?)/i);
  let qty = 1, price: number | null = null;
  if (m) {
    qty = Number(m[1]) || WORDNUM[m[1].toLowerCase()] || 1;
    price = Number(m[2]);
  } else {
    m = t.match(/\$\s*(\d+(?:\.\d{1,2})?)/);
    if (m) price = Number(m[1]);
    const q = t.match(/\b(\d+)\s*\/\s*\$/); // "2/$30"
    if (q) qty = Number(q[1]);
  }
  if (price == null || !(price >= 1) || price > 1000) return null; // under $1 is a promo add-on, never a shelf price
  let kind: PriceParse["kind"] = null;
  const cat = (category || "").toLowerCase();
  if (/flower/.test(cat)) kind = "flower";
  else if (/vape/.test(cat)) kind = "vape";
  else if (/concentrate/.test(cat)) kind = "concentrate";
  else if (/edible/.test(cat)) kind = "edible";
  for (const [re, k] of KIND) { if (re.test(t)) { kind = k; break; } }
  if (!kind && SIZE_ONLY.test(t)) kind = "flower";
  return { price, qty, each: qty > 1 ? Math.round((price / qty) * 100) / 100 : null, kind, label: t };
}


export function tierOf(kind: PriceParse["kind"]): ThcTier | null {
  if (kind === "flower" || kind === "preroll") return "flower";
  if (kind === "vape" || kind === "concentrate") return "concentrate";
  if (kind === "edible") return "edible";
  return null;
}

/** The tax tier for a menu item's canonical_category (lib/menuPrices REF_DEF). */
export function tierOfCategory(cat: string | null | undefined): ThcTier | null {
  const c = String(cat || "").toLowerCase();
  if (c === "flower") return "flower";
  if (c === "vape") return "concentrate";
  if (c === "edible") return "edible";
  return null;
}

/** A menu item's Puff Price, figured now from its shelf price with today's
 *  tax rule and the store's own rates. Menu reads save a total too, but reads
 *  before Dec 30, 2026 used the old rule (the excise taxed), so pages refigure
 *  it here and every store sits on the same math. Falls back to the saved
 *  total only when the town has no rates in our table. */
export function menuOtd(
  pretax: number | null | undefined,
  tier: ThcTier | null | undefined,
  city: string | null | undefined,
  storeSlug?: string | null,
  saved?: number | null
): number | null {
  const p = Number(pretax);
  const rates = ratesFor(city, storeSlug);
  if (p > 0 && tier && rates) return Math.round(calculateOutTheDoor(p, tier, rates).outTheDoor * 100) / 100;
  const s = Number(saved);
  return saved != null && s > 0 ? s : null;
}

/** Tax rates for a city; pass the store's slug to correct for a store that
 *  sits outside its city's business district (lib/taxRates STORE_LOCAL_SALES_TAX). */
export function ratesFor(city: string | null | undefined, storeSlug?: string | null): CityTaxRates | null {
  const c = String(city || "").trim().toLowerCase();
  const rates = CITY_TAX_RATES.find((r) => r.city.toLowerCase() === c) || null;
  return rates ? storeRates(rates, storeSlug) : null;
}

/** Matthew's rule (Dec 30, 2026, "By product type"): a posted-price deal gets a Puff Price by its product
 *  type. Edibles have one tax; carts and dabs are taxed as over 35% THC; flower and plain pre-rolls are
 *  taxed at 35% THC or under, and infused pre-rolls as over 35%, and the total carries these words,
 *  since the THC isn't known (over 35% pays the 25% excise, 35% or under 10%). */
export const THC_UNDER = "35% THC or under";
export const THC_OVER = "over 35% THC";
const isInfusedFlower = (words: string) => INF_ALONE.test(words) || INF_PREROLL.test(words) || INF_MULTIPACK.test(words);

/** The tax tier for a deal by its product type, and the THC words its total carries (Matthew's rule
 *  above). `words` = the deal's own words, read for infused pre-rolls. null = the type isn't known. */
export function tierByKind(kind: PriceParse["kind"], words: string): { tier: ThcTier; thcNote: string | null } | null {
  const tier = tierOf(kind);
  if (!tier) return null;
  return { tier, thcNote: tier === "flower" ? THC_UNDER : kind === "concentrate" && isInfusedFlower(words) ? THC_OVER : null };
}

export type Otd = {
  shelf: number;          // the deal's stated price
  qty: number;            // "2 for $60" → 2
  total: number;          // out the door, rounded to cents
  each: number | null;    // per item when qty > 1
  tax: number;            // total tax dollars
  rate: number;           // effective tax rate on the shelf price (0.33 = 33%)
  tier: ThcTier;
  kind: NonNullable<PriceParse["kind"]>;
  city: string;
  excise: number;
  /** The THC the tax was figured at, which the deal doesn't state (THC_UNDER / THC_OVER), else null. */
  thcNote: string | null;
};

type MenuOtdLike = { low: number; high: number; items: number; checkedAt: string; cheapest?: { name: string; weight: string | null; brand: string } };
type DealLike = { menu_otd?: MenuOtdLike | null; deal_title?: string | null; title?: string | null; category?: string | null; city?: string | null; discount_unit?: string | null; discount_type?: string | null; slug?: string | null; listing_slug?: string | null };

/** Out-the-door price for a deal with a stated price, in the store's city. */
export function otdFor(d: DealLike, cityOverride?: string | null): Otd | null {
  const title = d?.deal_title || d?.title || "";
  if (String(d?.discount_unit || "").toLowerCase() === "dollars" && d?.discount_type !== "fixed_price") return null; // "$10 off"
  const p = parsePrice(title, d?.category);
  if (!p || !p.kind) return null;
  const typed = tierByKind(p.kind, title);
  const rates = ratesFor(cityOverride || d?.city, d?.listing_slug || d?.slug);
  if (!typed || !rates) return null;
  const { tier, thcNote } = typed;
  const r = calculateOutTheDoor(p.price, tier, rates);
  const total = Math.round(r.outTheDoor * 100) / 100;
  return {
    shelf: p.price,
    qty: p.qty,
    total,
    each: p.qty > 1 ? Math.round((total / p.qty) * 100) / 100 : null,
    tax: Math.round(r.totalTax * 100) / 100,
    rate: r.effectiveRate,
    tier,
    kind: p.kind,
    city: rates.taxTown ?? rates.city,
    excise: Math.round(r.cannabisExcise * 100) / 100,
    thcNote,
  };
}

/** Effective tax on the shelf price in a city, by tier (for "tax here" lines). */
export function cityTaxRates(city: string | null | undefined): Record<ThcTier, number> | null {
  const rates = ratesFor(city);
  if (!rates) return null;
  const out = {} as Record<ThcTier, number>;
  (Object.keys(STATE_EXCISE_RATES) as ThcTier[]).forEach((t) => (out[t] = calculateOutTheDoor(100, t, rates).effectiveRate));
  return out;
}

/** What a deal is for (flower, vape, edible…) from its own words and category,
 *  without needing a price. Same rules as parsePrice. null = can't tell. */
export function kindOf(title: string | null | undefined, category?: string | null): PriceParse["kind"] {
  const t = String(title || "");
  for (const [re, k] of KIND) if (re.test(t)) return k;
  const cat = (category || "").toLowerCase();
  if (/flower|pre-?roll/.test(cat)) return /pre-?roll/.test(cat) ? "preroll" : "flower";
  if (/vape/.test(cat)) return "vape";
  if (/concentrate/.test(cat)) return "concentrate";
  if (/edible/.test(cat)) return "edible";
  return SIZE_ONLY.test(t) ? "flower" : null;
}

/**
 * Out the door for a percent-off deal, without knowing the shelf price
 * (Dec 27, 2026). Illinois taxes the price you actually pay, so a 50%-off vape
 * in East Peoria (33.3% tax) rings up at 0.5 x 1.333 = 66.7% of the tag. We
 * say it as "a $10 tag rings up about $6.67". When we can't tell the product
 * type (a storewide deal), it's a range over flower, vape and edible tax.
 * null: not a plain percent deal ("up to", dollars off, bundles), or no city.
 */
export type PayShare = {
  pct: number;            // the discount, 50 = 50% off
  low: number;            // dollars at the register per $10 on the tag (cheapest tier)
  high: number;           // same, priciest tier (= low when the type is known)
  tier: ThcTier | null;   // null = product type unknown, so low..high is a range
  city: string;
  taxLow: number;         // effective tax rate(s) used, 0.333 = 33.3%
  taxHigh: number;
};

type PctDealLike = DealLike & { discount_value?: number | string | null };

export function payShareFor(d: PctDealLike, cityOverride?: string | null): PayShare | null {
  const title = d?.deal_title || d?.title || "";
  const unit = String(d?.discount_unit || "").toLowerCase();
  const type = String(d?.discount_type || "").toLowerCase();
  const v = Number(d?.discount_value);
  if (!(unit === "percent" || (!unit && type === "percentage"))) return null;
  if (!Number.isFinite(v) || v <= 0 || v >= 100) return null;
  if (/\bup to\b/i.test(title)) return null; // the ceiling, not what most items get
  const rates = ratesFor(cityOverride || d?.city, d?.listing_slug || d?.slug);
  if (!rates) return null;
  const tier = tierOf(kindOf(title, d?.category));
  const tiers: ThcTier[] = tier ? [tier] : ["flower", "edible", "concentrate"];
  const taxes = tiers.map((t) => calculateOutTheDoor(100, t, rates).effectiveRate);
  const per10 = (tax: number) => Math.round((1 - v / 100) * (1 + tax) * 10 * 100) / 100;
  const taxLow = Math.min(...taxes);
  const taxHigh = Math.max(...taxes);
  return { pct: v, low: per10(taxLow), high: per10(taxHigh), tier, city: rates.taxTown ?? rates.city, taxLow, taxHigh };
}

const money2 = (n: number) => `$${n.toFixed(2)}`;

/** "$10 tag → $6.67 out the door" (or "$6.40–$7.00" when the type is unknown). */
export function payShareText(ps: PayShare): string {
  const amt = ps.low === ps.high ? money2(ps.low) : `${money2(ps.low)}–${money2(ps.high)}`;
  return `$10 tag → ${amt} out the door`;
}

/** The pieces of an out-the-door tag: the big number and a short note.
 *  Priced deal: "$17.18" (note "$8.59 each" for multi-buys, else "tax in").
 *  Percent deal: null (no price posted, so no total; Dec 27, 2026).
 *  null when we'd have to guess. */
export type OtdParts = { value: string; note: string; kind: "total" | "menu"; city: string; item?: string };

/** "Ogeez! Peg's Pink Lemonade Gummies 100mg" for the item a brand-wide total is for. */
export function cheapestLabel(c: { name: string; weight: string | null; brand: string }): string {
  const name = c.name.toLowerCase().includes(c.brand.toLowerCase()) ? c.name : `${c.brand} ${c.name}`;
  return c.weight && !name.toLowerCase().includes(c.weight.toLowerCase()) ? `${name} ${c.weight}` : name;
}

/** A percent deal priced from the store's own menu (lib/menuDealTotals.ts). */
function menuValue(m: MenuOtdLike): string {
  return m.cheapest || m.high - m.low >= 0.01 ? `from ${usd(m.low)}` : usd(m.low);
}

export function otdParts(d: PctDealLike, cityOverride?: string | null): OtdParts | null {
  const o = otdFor(d, cityOverride);
  if (o) return { value: usd(o.total), note: `${o.each ? `${usd(o.each)} each` : "tax in"}${o.thcNote ? ` · ${o.thcNote}` : ""}`, kind: "total", city: o.city };
  // Percent deals post no price: a tag only when the store's own menu prices
  // the named product (Dec 28); otherwise none (Matthew Dec 27: "Real Totals please").
  if (d?.menu_otd) return { value: menuValue(d.menu_otd), note: d.menu_otd.cheapest ? "cheapest item · tax in" : "tax in · store's menu", kind: "menu", item: d.menu_otd.cheapest ? cheapestLabel(d.menu_otd.cheapest) : undefined, city: ratesFor(cityOverride || d.city, d.listing_slug || d.slug)?.city || cityOverride || d.city || "Illinois" };
  return null;
}

/** The Out-the-Door Price for machines (open feed, AI data server), Dec 27,
 *  2026. Same numbers and words as the site's tag. Priced deals keep the
 *  original keys (line, shelf_price, quantity, total, each, tax). null when
 *  we'd have to guess, which includes every percent deal: until Dec 30, 2026 a
 *  percent deal got "Each $10 on the tag rings up about $X" (kind "per_10_tag"),
 *  a dollar figure made from a percent, which the site's money rule forbids
 *  (Claude 2's code read). The site never showed it; the feed and the AI server
 *  now match the site. */
export type OtdJson = {
  name: "Out-the-Door Price";
  kind: "total";
  line: string;
  city: string;
  shelf_price?: number; quantity?: number; total?: number; each?: number | null; tax?: number;
  tax_rates_checked: string;
  how_it_works: string;
};

export function otdJson(d: PctDealLike, siteUrl: string, cityOverride?: string | null): OtdJson | null {
  const base = { name: "Out-the-Door Price" as const, tax_rates_checked: TAX_RATES_LAST_UPDATED, how_it_works: `${siteUrl}/out-the-door` };
  const o = otdFor(d, cityOverride);
  if (o) {
    return {
      ...base, kind: "total", city: o.city,
      line: `About ${usd(o.total)} out the door in ${o.city}${o.each ? ` (${usd(o.each)} each)` : ""}, including ${Math.round(o.rate * 1000) / 10}% tax${o.thcNote ? `, ${o.thcNote}` : ""}`,
      shelf_price: o.shelf, quantity: o.qty, total: o.total, each: o.each, tax: o.tax,
    };
  }
  // A percent deal posts no price, so no total (the deal's own discount fields still go out as they are).
  return null;
}

/** One short out-the-door line for any deal card: the real total when the deal
 *  states a price, else null (percent deals post no price). */
export function otdShort(d: PctDealLike, cityOverride?: string | null): string | null {
  const o = otdFor(d, cityOverride);
  if (o) return `${o.each ? `Puff Price ${usd(o.total)} · ${usd(o.each)} each` : `Puff Price ${usd(o.total)}, tax in`}${o.thcNote ? `, ${o.thcNote}` : ""}`;
  if (d?.menu_otd) return d.menu_otd.cheapest ? `Puff Price ${menuValue(d.menu_otd)}, tax in (${cheapestLabel(d.menu_otd.cheapest)}, store's menu)` : `Puff Price ${menuValue(d.menu_otd)}, tax in (store's menu)`;
  return null;
}

export function usd(n: number): string {
  return Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`;
}

export const KIND_LABEL: Record<NonNullable<PriceParse["kind"]>, string> = {
  flower: "Flower", preroll: "Pre-rolls", vape: "Vapes", concentrate: "Concentrates", edible: "Edibles",
};

/** "$120" / "2 for $60" — the stated price, for a card that has no Save pill. */
export function priceChip(d: { deal_title?: string | null; title?: string | null; category?: string | null; discount_unit?: string | null; discount_type?: string | null }): string | null {
  if (String(d?.discount_unit || "").toLowerCase() === "dollars" && d?.discount_type !== "fixed_price") return null;
  const p = parsePrice(d?.deal_title || d?.title || "", d?.category);
  if (!p) return null;
  return p.qty > 1 ? `${p.qty} for ${usd(p.price)}` : usd(p.price);
}
