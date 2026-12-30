// lib/productFinder.ts: "Find this product" (Dec 30, 2026; GPT-1's pick for the
// next free shopper tool, all four agreed: "Where can I get the thing I already
// want for less?"). One Stop answers the whole list at any brand; this answers
// one product: the same brand, name and size on the menus we read, lowest Puff
// Price first.
//
// Pure and browser-safe (no server imports): the server page builds the data
// with buildFinder() from the shelf rows (lib/brandShelf.ts getShelf), passing
// in the tax math, the store-menu links and the product-name cleaner; the
// browser tool searches it with searchFinder().
//
// Matching is the menus' own product record (canonical_product_id: same brand,
// name and size), the same rule as the store report's "Same product near you"
// page. Not maker SKU codes. Carts listed at 35% THC or under are left out
// (taxed at 10%, not 25%), as on every price list.

export type FinderRef = "eighth" | "cart_1g" | "gummies_100mg";
export const FINDER_REFS: FinderRef[] = ["eighth", "cart_1g", "gummies_100mg"];
export const FINDER_LABEL: Record<FinderRef, string> = { eighth: "Eighth (3.5g)", cart_1g: "1g cart", gummies_100mg: "100mg gummies" };

export type FinderStore = { slug: string; name: string; city: string; readAt: string };

export type FinderListing = {
  /** Index into FinderData.stores. */
  s: number;
  /** Shelf price before tax (the sale price when on sale). */
  p: number;
  /** The menu's regular price. */
  r: number;
  sale: boolean;
  /** Puff Price: shelf price plus that store's town taxes; null when we have no rates. */
  otd: number | null;
  /** The store's own online menu (built on the server); null = no link. */
  href: string | null;
  /** A cart whose menu lists no THC (figured at the over-35% rate). */
  noThc?: boolean;
};

export type FinderProduct = { id: string; ref: FinderRef; brand: string; name: string; l: FinderListing[] };

export type FinderTown = { slug: string; name: string; /** Store indexes within 15 miles. */ near: number[]; /** Licensed stores within 15 miles, read or not. */ allStores: number };

export type FinderData = { stores: FinderStore[]; products: FinderProduct[]; towns: FinderTown[] };

/** The slice of a shelf row this needs (lib/brandReport ShelfRow fits). */
export type FinderRow = {
  slug: string;
  ref: FinderRef;
  brand: string;
  product: string;
  productId: string | null;
  regular: number;
  pretax: number;
  onSale: boolean;
  thcPct?: number | null;
  src?: string | null;
};

const counted = (r: FinderRow) => !(r.ref === "cart_1g" && r.thcPct != null && r.thcPct <= 35);
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Every product that two or more of the menus we read list, each store's lowest listing once. */
export function buildFinder(
  rows: FinderRow[],
  stores: FinderStore[],
  deps: {
    otdOf: (row: FinderRow, store: FinderStore) => number | null;
    hrefOf: (row: FinderRow) => string | null;
    clean: (product: string, brand: string) => string;
  },
): Omit<FinderData, "towns"> {
  const idx = new Map(stores.map((s, i) => [s.slug, i]));
  const lowest = new Map<string, Map<string, FinderRow>>();
  for (const r of rows) {
    if (!r.productId || !idx.has(r.slug) || !(r.pretax > 0) || !counted(r) || !FINDER_LABEL[r.ref]) continue;
    const m = lowest.get(r.productId) ?? new Map<string, FinderRow>();
    const cur = m.get(r.slug);
    if (!cur || r.pretax < cur.pretax) m.set(r.slug, r);
    lowest.set(r.productId, m);
  }
  const products: FinderProduct[] = [];
  for (const [id, m] of lowest) {
    if (m.size < 2) continue;
    const list = [...m.values()];
    const first = list[0];
    const l: FinderListing[] = list
      .map((r) => {
        const s = idx.get(r.slug)!;
        const otd = deps.otdOf(r, stores[s]);
        return {
          s,
          p: round2(r.pretax),
          r: round2(Math.max(r.regular, r.pretax)),
          sale: r.onSale && r.pretax < r.regular,
          otd: otd == null ? null : round2(otd),
          href: deps.hrefOf(r),
          ...(r.ref === "cart_1g" && r.thcPct == null ? { noThc: true } : {}),
        };
      })
      .sort((a, b) => (a.otd ?? Infinity) - (b.otd ?? Infinity) || a.p - b.p || stores[a.s].name.localeCompare(stores[b.s].name));
    const brand = (first.brand || "").replace(/\s+/g, " ").trim();
    const counts = new Map<string, number>();
    for (const r of list) {
      const n = deps.clean(r.product, r.brand || brand).replace(/\s+/g, " ").trim() || r.product.replace(/\s+/g, " ").trim();
      counts.set(n, (counts.get(n) ?? 0) + 1);
    }
    const name = [...counts.entries()].sort((x, y) => y[1] - x[1] || x[0].length - y[0].length || x[0].localeCompare(y[0]))[0][0];
    // The name as most of the menus spell it; ties go to the shortest one.
    products.push({ id, ref: first.ref, brand, name, l });
  }
  products.sort((a, b) => b.l.length - a.l.length || a.brand.localeCompare(b.brand) || a.name.localeCompare(b.name));
  return { stores, products };
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9.]+/g, " ")
    .trim();

/** Shelf-price spread across the listings (max - min), to the cent. */
export function spread(l: FinderListing[]): number {
  if (l.length < 2) return 0;
  const ps = l.map((x) => x.p);
  return round2(Math.max(...ps) - Math.min(...ps));
}

export type FinderHit = { product: FinderProduct; listings: FinderListing[]; spread: number };

/**
 * Search by brand or product name (every word must appear), one size or any,
 * near one town or anywhere. With no words: the products near you that the
 * most menus list, biggest shelf-price spread first (so the first screen shows
 * why it matters). Listings outside the town are dropped; a product needs at
 * least one listing left (two with no words, so the default list compares).
 */
export function searchFinder(data: FinderData, q: string, ref: FinderRef | null, townSlug: string | null): FinderHit[] {
  const town = townSlug ? data.towns.find((t) => t.slug === townSlug) : null;
  const near = town ? new Set(town.near) : null;
  const words = norm(q).split(" ").filter(Boolean);
  const hits: FinderHit[] = [];
  for (const product of data.products) {
    if (ref && product.ref !== ref) continue;
    if (words.length) {
      const hay = norm(`${product.brand} ${product.name} ${FINDER_LABEL[product.ref]}`);
      if (!words.every((w) => hay.includes(w))) continue;
    }
    const listings = near ? product.l.filter((x) => near.has(x.s)) : product.l;
    if (listings.length < (words.length ? 1 : 2)) continue;
    hits.push({ product, listings, spread: spread(listings) });
  }
  if (words.length) hits.sort((a, b) => b.listings.length - a.listings.length || b.spread - a.spread || a.product.name.localeCompare(b.product.name));
  else hits.sort((a, b) => b.spread - a.spread || b.listings.length - a.listings.length || a.product.name.localeCompare(b.product.name));
  return hits;
}
