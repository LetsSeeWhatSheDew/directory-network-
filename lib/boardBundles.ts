// lib/boardBundles.ts
// Pile: plumbing
// =============================================================================
// A store's bundle under its single-pack price on the /cheapest board.
//
// Why (Matthew, Dec 30, 2026, "Yes, after tonight" + "urgent"): NOXX East Peoria
// sells 100mg gummies "5/$49 or $12ea"; the board compares one pack per store,
// so a shopper saw only $13.45 there. The board keeps ranking one pack (that's
// what anyone can buy), and when the same store's posted bundle on that same
// size comes to less each, the row says so: "or $13.18 each in a bundle" over
// "5 for $49 + tax". The money words follow the site's rule: the store's offer
// is before tax ("+ tax"), the each-price is the Puff Price, tax in, figured
// the way every deal total is (lib/otd.ts otdFor: each tax on the shelf price,
// at the store's own address rates).
//
// A bundle counts for a size only when the deal's own words name that size and
// nothing else: an eighth = "3.5g" (or "eighth", "1/8") of flower, no other
// weight, no pre-rolls, multipacks or infused flower; a 1g cart = "1g" and
// "cart"/"cartridge", no other weight, no disposables, all-in-ones or pods (the
// board leaves those out too); 100mg gummies = "100mg" and "gummies", no other
// mg amount. "Mix & Match Any 2 for $100" names no size and never counts.
// Pure: no I/O (the server read is lib/boardBundlesData.ts).
// =============================================================================

import { otdFor, parsePrice } from "./otd";
import type { CheapestBoard, CheapestItem, RefUnit } from "./menuPrices";

export type BundleDeal = { id: string; listing_slug: string; title: string; category?: string | null };

export type BoardBundle = {
  dealId: string;
  /** The deal's title as the store posted it. */
  title: string;
  qty: number;
  /** The store's bundle price, before tax. */
  shelf: number;
  /** Tax in, the whole bundle and each. */
  total: number;
  each: number;
  /** "35% THC or under" when the bundle is flower and its THC isn't listed, else null. */
  thcNote: string | null;
  /** "5 for $49" */
  offer: string;
};

const GRAMS = /(?<![\w.])(\d+(?:\.\d+)?)\s*(?:g|grams?)\b/gi;
const MGS = /(?<![\w.])(\d+(?:\.\d+)?)\s*mg\b/gi;
const OUNCE = /\b(oz|ounces?|quarters?|halves|half[- ]oz)\b/i;

const amounts = (words: string, re: RegExp) => [...words.matchAll(re)].map((m) => Number(m[1]));
const onlyThis = (list: number[], n: number) => list.length > 0 && list.every((x) => Math.abs(x - n) < 0.001);

/** Does this deal's own wording name exactly this board size? */
export function namesSize(ref: RefUnit, title: string): boolean {
  const t = String(title || "");
  if (ref === "eighth") {
    if (OUNCE.test(t)) return false;
    if (/\b(pre[- ]?rolls?|prerolls?|joints?|blunts?|multi-?packs?|infused|moon ?rocks?|[ck]aviar)\b/i.test(t)) return false;
    const g = amounts(t, GRAMS);
    if (g.length) return onlyThis(g, 3.5);
    return /\beighths?\b|\b1\/8\b/i.test(t);
  }
  if (ref === "cart_1g") {
    if (/\b(disposables?|aios?|all[- ]in[- ]ones?|pods?)\b/i.test(t)) return false;
    if (!/\b(carts?|cartridges?)\b/i.test(t)) return false;
    return onlyThis(amounts(t, GRAMS), 1);
  }
  // gummies_100mg
  if (!/\bgumm(y|ies)\b/i.test(t)) return false;
  return onlyThis(amounts(t, MGS), 100);
}

const KIND_FOR: Record<RefUnit, string> = { eighth: "flower", cart_1g: "vape", gummies_100mg: "edible" };

function whole(n: number): string {
  const r = Math.round(n * 100) / 100;
  return Number.isInteger(r) ? `$${r}` : `$${r.toFixed(2)}`;
}

/** One deal as a bundle on this size at this store, or null. */
export function asBundle(ref: RefUnit, deal: BundleDeal, it: Pick<CheapestItem, "city" | "listingSlug">): BoardBundle | null {
  const title = String(deal.title || "");
  if (!namesSize(ref, title)) return null;
  const p = parsePrice(title, deal.category);
  if (!p || p.qty < 2 || p.kind !== KIND_FOR[ref]) return null;
  const o = otdFor({ title, category: deal.category, listing_slug: it.listingSlug }, it.city);
  if (!o || o.qty !== p.qty || o.each == null) return null;
  return { dealId: deal.id, title, qty: o.qty, shelf: o.shelf, total: o.total, each: o.each, thcNote: o.thcNote, offer: `${o.qty} for ${whole(o.shelf)}` };
}

/** The store's bundle on this size that comes to the least each, only when it's under the row's one-pack Puff Price. */
export function bundleFor(ref: RefUnit, deals: BundleDeal[], it: Pick<CheapestItem, "city" | "listingSlug" | "otd">): BoardBundle | null {
  let best: BoardBundle | null = null;
  for (const d of deals) {
    if (d.listing_slug !== it.listingSlug) continue;
    const b = asBundle(ref, d, it);
    if (b && b.each < it.otd - 0.005 && (!best || b.each < best.each)) best = b;
  }
  return best;
}

/** Every row's bundle, keyed `${ref}|${listingSlug}` like the board's usual-price map. */
export function boardBundles(board: CheapestBoard, deals: BundleDeal[]): Record<string, BoardBundle> {
  const out: Record<string, BoardBundle> = {};
  const bySlug = new Map<string, BundleDeal[]>();
  for (const d of deals) bySlug.set(d.listing_slug, [...(bySlug.get(d.listing_slug) || []), d]);
  for (const ref of Object.keys(board.byRef) as RefUnit[]) {
    for (const it of board.byRef[ref]) {
      const b = bundleFor(ref, bySlug.get(it.listingSlug) || [], it);
      if (b) out[`${ref}|${it.listingSlug}`] = b;
    }
  }
  return out;
}
