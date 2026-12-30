// lib/brandReport.ts: the brand demo (Matthew Dec 29, 2026, from the strategic
// review: "Ask them to look at a real sample of their own products across
// your current 15 readable menus").
//
// Pure: takes the shelf rows we read (lib/brandShelf.ts) and answers, for one
// brand: which store menus list it, at what shelf price, what's on sale, where
// the same product is priced differently, and which menus we read don't list
// it. Only eighths, 1g carts and 100mg gummies (the sizes the menu reader
// saves). A menu listing is "seen on their online menu", never proof of stock,
// distribution or sales.

export type ShelfRef = "eighth" | "cart_1g" | "gummies_100mg";
export const SHELF_REFS: ShelfRef[] = ["eighth", "cart_1g", "gummies_100mg"];
export const SHELF_LABEL: Record<ShelfRef, string> = { eighth: "Eighths (3.5g)", cart_1g: "1g carts", gummies_100mg: "100mg gummies" };

export type ShelfStore = { slug: string; store: string; city: string; checkedAt: string; /** The store's own menu page we read. */ menuUrl?: string | null };

export type ShelfRow = {
  slug: string;
  ref: ShelfRef;
  /** canonical_brand_id: the brand as a slug ("rythm"). */
  brandId: string;
  /** The brand as this store's menu spells it. */
  brand: string;
  product: string;
  /** canonical_product_id: same brand + name + size across stores. */
  productId: string | null;
  regular: number;
  /** The shelf price before tax (the sale price when on sale). */
  pretax: number;
  onSale: boolean;
  /** The menu's THC % (carts, flower); null = none listed. Dec 30, 2026: the store
   *  report's same-product page leaves out carts listed at 35% or under (10% tax). */
  thcPct?: number | null;
  /** The menu page this row was read from (for the store's own menu link). */
  src?: string | null;
};

export type BrandSummary = {
  brandId: string;
  brand: string;
  stores: number;
  products: number;
  items: number;
  onSale: number;
  /** Exact products listed on 2+ / 3+ of the menus we read (comparisons a brand can check). */
  matched2: number;
  matched3: number;
  /** Widest gap between stores on one exact product, before tax. */
  maxGap: number;
};

/** One display name per brand: the spelling most stores use, tidied if it's all capitals. */
function displayName(spellings: string[]): string {
  const n = new Map<string, number>();
  for (const s of spellings) {
    const t = s.replace(/\s+/g, " ").trim();
    if (t) n.set(t, (n.get(t) || 0) + 1);
  }
  const best = [...n.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] || "";
  return best.length > 4 && best === best.toUpperCase() ? best.toLowerCase().replace(/(^|[\s-])([a-z])/g, (_m, p, c) => p + c.toUpperCase()) : best;
}

const usable = (r: ShelfRow) => !!r.brandId && r.brandId !== "unknown" && Number.isFinite(r.pretax) && r.pretax > 0;

/** Every brand on the menus we read, most stores first. */
export function tallyBrands(rows: ShelfRow[]): BrandSummary[] {
  type Acc = { names: string[]; stores: Set<string>; products: Set<string>; items: number; onSale: number; low: Map<string, Map<string, number>> };
  const by = new Map<string, Acc>();
  for (const r of rows) {
    if (!usable(r)) continue;
    const e: Acc = by.get(r.brandId) || { names: [], stores: new Set(), products: new Set(), items: 0, onSale: 0, low: new Map() };
    e.names.push(r.brand);
    e.stores.add(r.slug);
    e.products.add(r.productId || `${r.ref}|${r.product.toLowerCase()}`);
    e.items++;
    if (r.onSale) e.onSale++;
    if (r.productId) {
      const m = e.low.get(r.productId) || new Map<string, number>();
      m.set(r.slug, Math.min(m.get(r.slug) ?? Infinity, r.pretax));
      e.low.set(r.productId, m);
    }
    by.set(r.brandId, e);
  }
  return [...by.entries()]
    .map(([brandId, e]) => {
      const multi = [...e.low.values()].filter((m) => m.size >= 2);
      const gaps = multi.map((m) => Math.max(...m.values()) - Math.min(...m.values()));
      return {
        brandId,
        brand: displayName(e.names),
        stores: e.stores.size,
        products: e.products.size,
        items: e.items,
        onSale: e.onSale,
        matched2: multi.length,
        matched3: multi.filter((m) => m.size >= 3).length,
        maxGap: gaps.length ? Math.round(Math.max(...gaps) * 100) / 100 : 0,
      };
    })
    .sort((a, b) => b.stores - a.stores || b.items - a.items || a.brand.localeCompare(b.brand));
}

export type StorePrice = { slug: string; store: string; city: string; pretax: number; regular: number; onSale: boolean };

export type SameProduct = { productId: string; product: string; ref: ShelfRef; stores: StorePrice[]; low: number; high: number; spread: number };

export type BrandStoreLine = ShelfStore & { items: ShelfRow[]; onSale: number };

export type SizeLine = { ref: ShelfRef; items: number; stores: number; low: number; high: number; median: number };

export type Promo = { product: string; ref: ShelfRef; slug: string; store: string; city: string; pretax: number; regular: number; pctOff: number };

export type BrandReport = {
  brandId: string;
  brand: string;
  storesRead: ShelfStore[];
  listing: BrandStoreLine[];
  notListing: ShelfStore[];
  sameProduct: SameProduct[];
  sizes: SizeLine[];
  /** On-sale listings, deepest first. */
  promotions: Promo[];
  items: number;
  products: number;
  onSale: number;
  readFrom: string | null;
  readTo: string | null;
};

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** The report for one brand, or null when no menu we read lists it. */
export function buildBrandReport(rows: ShelfRow[], stores: ShelfStore[], brandId: string): BrandReport | null {
  const mine = rows.filter((r) => usable(r) && r.brandId === brandId);
  if (mine.length === 0) return null;
  const storeBy = new Map(stores.map((s) => [s.slug, s]));
  const read = [...stores].sort((a, b) => a.city.localeCompare(b.city) || a.store.localeCompare(b.store));

  const bySlug = new Map<string, ShelfRow[]>();
  for (const r of mine) if (storeBy.has(r.slug)) bySlug.set(r.slug, [...(bySlug.get(r.slug) || []), r]);
  const order = (a: ShelfRow, b: ShelfRow) => SHELF_REFS.indexOf(a.ref) - SHELF_REFS.indexOf(b.ref) || a.pretax - b.pretax || a.product.localeCompare(b.product);
  const listing: BrandStoreLine[] = [...bySlug.entries()]
    .map(([slug, items]) => ({ ...storeBy.get(slug)!, items: [...items].sort(order), onSale: items.filter((i) => i.onSale).length }))
    .sort((a, b) => b.items.length - a.items.length || a.city.localeCompare(b.city) || a.store.localeCompare(b.store));
  const notListing = read.filter((s) => !bySlug.has(s.slug));

  // Same product at two or more stores: the lowest listing per store, then the spread.
  const byProduct = new Map<string, Map<string, ShelfRow>>();
  for (const r of mine) {
    if (!r.productId || !storeBy.has(r.slug)) continue;
    const m = byProduct.get(r.productId) || new Map<string, ShelfRow>();
    const cur = m.get(r.slug);
    if (!cur || r.pretax < cur.pretax) m.set(r.slug, r);
    byProduct.set(r.productId, m);
  }
  const sameProduct: SameProduct[] = [...byProduct.entries()]
    .filter(([, m]) => m.size >= 2)
    .map(([productId, m]) => {
      const list = [...m.values()]
        .map((r) => ({ slug: r.slug, store: storeBy.get(r.slug)!.store, city: storeBy.get(r.slug)!.city, pretax: r.pretax, regular: r.regular, onSale: r.onSale }))
        .sort((a, b) => a.pretax - b.pretax || a.store.localeCompare(b.store));
      const first = [...m.values()][0];
      const low = list[0].pretax;
      const high = list[list.length - 1].pretax;
      return { productId, product: first.product.replace(/\s+/g, " ").trim(), ref: first.ref, stores: list, low, high, spread: Math.round((high - low) * 100) / 100 };
    })
    .sort((a, b) => b.spread - a.spread || b.stores.length - a.stores.length || a.product.localeCompare(b.product));

  const sizes: SizeLine[] = SHELF_REFS.flatMap((ref) => {
    const xs = mine.filter((r) => r.ref === ref && storeBy.has(r.slug));
    if (!xs.length) return [];
    const p = xs.map((r) => r.pretax);
    return [{ ref, items: xs.length, stores: new Set(xs.map((r) => r.slug)).size, low: Math.min(...p), high: Math.max(...p), median: median(p) }];
  });

  const promotions: Promo[] = mine
    .filter((r) => r.onSale && storeBy.has(r.slug))
    .map((r) => ({ product: r.product.replace(/\s+/g, " ").trim(), ref: r.ref, slug: r.slug, store: storeBy.get(r.slug)!.store, city: storeBy.get(r.slug)!.city, pretax: r.pretax, regular: r.regular, pctOff: Math.round((1 - r.pretax / r.regular) * 100) }))
    .sort((a, b) => b.pctOff - a.pctOff || a.store.localeCompare(b.store));

  const times = read.map((s) => s.checkedAt).filter(Boolean).sort();
  const counted = mine.filter((r) => storeBy.has(r.slug));
  return {
    brandId,
    brand: displayName(mine.map((r) => r.brand)),
    storesRead: read,
    listing,
    notListing,
    sameProduct,
    sizes,
    promotions,
    items: counted.length,
    products: new Set(counted.map((r) => r.productId || `${r.ref}|${r.product.toLowerCase()}`)).size,
    onSale: counted.filter((r) => r.onSale).length,
    readFrom: times[0] ?? null,
    readTo: times[times.length - 1] ?? null,
  };
}
