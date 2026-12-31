// lib/inferCategory.ts
// The daily scraper stores deals with category = NULL, so every category
// page and tile came up empty even when "30% off flower" was live. Infer the
// category from the deal text when the column is empty. Conservative: only
// clear keywords; anything ambiguous stays null (shows under "All deals").

export type DealCategory = "flower" | "edibles" | "vapes" | "concentrate";

const RULES: [DealCategory, RegExp][] = [
  ["vapes", /\b(vapes?|vape carts?|carts?|cartridges?|pods?|disposables?|all[- ]in[- ]ones?|aios?|reloads?)\b/i],
  ["concentrate", /\b(concentrates?|wax|shatter|rosin|resin|live resin|badder|budder|sugar|diamonds?|dabs?|crumble|hash)\b/i],
  ["edibles", /\b(edibles?|gumm(y|ies)|chocolates?|chews?|belts|mints?|beverages?|drinks?|seltzers?|baked goods?|tinctures?)\b/i],
  ["flower", /\b(flower|eighths?|ounces?|oz|quarters?|halves|half[- ]ounce|pre[- ]?rolls?|prerolls?|joints?|infused pre[- ]?rolls?|multi-?packs?|moon ?rocks?|smalls|shake|popcorn)\b/i],
];

// A bare gram size with no type word ("3.5g For $20!", SHARE) is flower, the way the tax rule reads it (lib/otd.ts
// SIZE_ONLY; Matthew, Dec 31, 2026: "List SHARE's eighths"): the flower page then lists it and names the same pick as
// Deal of the Day. Only when no type word matched: "1g Full Spectrum AIO" stays a vape.
const SIZE_ONLY = /\b\d+(\.\d+)?\s*(g|grams?)\b/i;
/** A saved category that names a product type; anything else ("other", a store's own label) is read from the words. */
const NAMES_TYPE = /flower|pre-?roll|edible|vape|concentrate/i;

export function inferCategory(...texts: Array<string | null | undefined>): DealCategory | null {
  const t = texts.filter(Boolean).join(" ");
  if (!t) return null;
  let hits = RULES.filter(([, re]) => re.test(t)).map(([c]) => c);
  // "live resin carts" is a vape, not a concentrate.
  if (hits.includes("vapes") && hits.includes("concentrate") && /\b(carts?|cartridges?|pods?|disposables?)\b/i.test(t)) {
    hits = hits.filter((c) => c !== "concentrate");
  }
  // The form wins over what it's made with: "Live Rosin Gummies", Kanha's "Rosin Belts" are edibles
  // (same rule as lib/otd.ts KIND, Dec 30, 2026). Not mints or chocolates: strain names use them
  // ("Kush Mints Live Resin" is a concentrate).
  if (hits.includes("edibles") && hits.includes("concentrate") && /\b(edibles?|gumm(y|ies)|chews?|belts|beverages?|drinks?|seltzers?|tinctures?)\b/i.test(t)) {
    hits = hits.filter((c) => c !== "concentrate");
  }
  // No type word but a gram size: flower, as the tax rule reads it.
  if (!hits.length && SIZE_ONLY.test(t)) return "flower";
  // One clear category only — "20% off vapes and edibles" stays null.
  return hits.length === 1 ? hits[0] : null;
}

export function effectiveCategory(d: {
  category?: string | null;
  title?: string | null;
  deal_title?: string | null;
  description?: string | null;
  deal_description?: string | null;
}): string | null {
  if (d.category && NAMES_TYPE.test(d.category)) return d.category;
  return inferCategory(d.title || d.deal_title, d.description || d.deal_description) ?? (d.category || null);
}
