// lib/sameProduct.ts: "Same product near you" in the store market report
// (Dec 30, 2026; GPT-2's section-by-section review: the one addition most
// likely to change an owner's decision; all four agreed).
//
// For each product on this store's menu that a nearby store's menu also lists
// (matched by the menus' own product record, canonical_product_id: same brand,
// name and size; not maker SKU codes), this store's lowest listing against the
// lowest nearby one. The difference is in SHELF price, the number each store
// sets; the Puff Price beside it adds that store's own town taxes. Facts only:
// nothing here says what a store should charge. Pure; the report passes in the
// shelf rows (lib/brandShelf.ts getShelf) and the tax math (lib/otd menuOtd).
import type { ShelfRef, ShelfRow, ShelfStore } from "./brandReport";

export type SamePrice = {
  slug: string;
  store: string;
  city: string;
  checkedAt: string;
  pretax: number;
  regular: number;
  onSale: boolean;
  /** Puff Price: shelf price plus that store's town taxes (null when we have no rates). */
  otd: number | null;
};

export type SameLine = {
  productId: string;
  ref: ShelfRef;
  brand: string;
  product: string;
  mine: SamePrice;
  /** The lowest nearby shelf price for the same product (ties: store name order). */
  low: SamePrice;
  /** Nearby stores whose menus list it (this store not counted). */
  stores: number;
  /** mine.pretax - low.pretax, in dollars rounded to the cent: > 0 = a nearby store lists it for less. */
  diff: number;
};

export type SameResult = {
  /** The biggest differences first, at most `max`. */
  lines: SameLine[];
  /** How many of this store's products match a nearby menu (before the cut). */
  matched: number;
  /** How many of this store's products carry a product record at all. */
  mineListed: number;
};

const cents = (n: number) => Math.round(n * 100) / 100;

/** A cart the menu lists at 35% THC or under is taxed at 10%, not 25%; the
 *  price lists leave those out (lib/menuPrices), so this does too. */
const counted = (r: ShelfRow) => !(r.ref === "cart_1g" && r.thcPct != null && r.thcPct <= 35);

export function sameProductNear(
  rows: ShelfRow[],
  stores: ShelfStore[],
  mySlug: string,
  near: Set<string>,
  otdOf: (row: ShelfRow, store: ShelfStore) => number | null,
  max = 12
): SameResult {
  const storeBy = new Map(stores.map((s) => [s.slug, s]));
  if (!storeBy.has(mySlug)) return { lines: [], matched: 0, mineListed: 0 };
  const lowest = new Map<string, Map<string, ShelfRow>>(); // productId -> slug -> lowest row
  for (const r of rows) {
    if (!r.productId || !storeBy.has(r.slug) || !(r.slug === mySlug || near.has(r.slug)) || !(r.pretax > 0) || !counted(r)) continue;
    const m = lowest.get(r.productId) ?? new Map<string, ShelfRow>();
    const cur = m.get(r.slug);
    if (!cur || r.pretax < cur.pretax) m.set(r.slug, r);
    lowest.set(r.productId, m);
  }
  const price = (r: ShelfRow): SamePrice => {
    const s = storeBy.get(r.slug)!;
    return { slug: s.slug, store: s.store, city: s.city, checkedAt: s.checkedAt, pretax: r.pretax, regular: r.regular, onSale: r.onSale && r.pretax < r.regular, otd: otdOf(r, s) };
  };
  let mineListed = 0;
  const lines: SameLine[] = [];
  for (const [productId, m] of lowest) {
    const mine = m.get(mySlug);
    if (!mine) continue;
    mineListed++;
    const others = [...m.values()]
      .filter((r) => r.slug !== mySlug)
      .sort((a, b) => a.pretax - b.pretax || storeBy.get(a.slug)!.store.localeCompare(storeBy.get(b.slug)!.store));
    if (!others.length) continue;
    lines.push({
      productId,
      ref: mine.ref,
      brand: mine.brand,
      product: mine.product.replace(/\s+/g, " ").trim(),
      mine: price(mine),
      low: price(others[0]),
      stores: others.length,
      diff: cents(mine.pretax - others[0].pretax),
    });
  }
  lines.sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff) || b.stores - a.stores || a.product.localeCompare(b.product));
  return { lines: lines.slice(0, max), matched: lines.length, mineListed };
}

/** The difference column, in plain words. */
export function diffWords(diff: number, money: (n: number) => string): string {
  if (diff > 0) return `Nearby store is ${money(diff)} less`;
  if (diff < 0) return `You're ${money(-diff)} less`;
  return "Same shelf price";
}
