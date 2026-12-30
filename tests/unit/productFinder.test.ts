import test from "node:test";
import assert from "node:assert/strict";
import { buildFinder, searchFinder, spread, type FinderRow, type FinderStore, type FinderData } from "../../lib/productFinder";

const st = (slug: string, name: string, city = "Peoria"): FinderStore => ({ slug, name, city, readAt: "2026-12-30T12:00:00Z" });
const row = (slug: string, productId: string | null, pretax: number, extra: Partial<FinderRow> = {}): FinderRow => ({
  slug, ref: "eighth", brand: "Graffiti", product: `Graffiti Black Velvet ${productId}`, productId, regular: pretax, pretax, onSale: false, ...extra,
});
const deps = {
  otdOf: (r: FinderRow) => Math.round(r.pretax * 125) / 100,
  hrefOf: (r: FinderRow) => (r.src ? `${r.src}#menu` : null),
  clean: (p: string, b: string) => p.replace(new RegExp(`^${b}\\s+`, "i"), ""),
};

function data(rows: FinderRow[], stores: FinderStore[], near: Record<string, number[]> = {}): FinderData {
  const b = buildFinder(rows, stores, deps);
  return { ...b, towns: Object.entries(near).map(([slug, n]) => ({ slug, name: slug, near: n, allStores: 10 })) };
}

test("productFinder: only products on two or more menus; each store's lowest once; lowest Puff Price first", () => {
  const stores = [st("a", "Alpha"), st("b", "Beta"), st("c", "Gamma", "Springfield")];
  const rows = [
    row("a", "p1", 30, { src: "https://alpha.example/menu" }), row("a", "p1", 28), row("b", "p1", 25), row("c", "p1", 35),
    row("a", "p2", 20), // only one menu lists it
    row("b", null, 15), // no product record
  ];
  const d = buildFinder(rows, stores, deps);
  assert.equal(d.products.length, 1);
  const p = d.products[0];
  assert.equal(p.name, "Black Velvet p1", "brand cleaned off the name");
  assert.deepEqual(p.l.map((x) => d.stores[x.s].slug), ["b", "a", "c"]);
  assert.equal(p.l[1].p, 28, "the store's lowest listing");
  assert.equal(p.l[0].otd, 31.25);
  assert.equal(spread(p.l), 10);
});

test("productFinder: low-THC carts are left out; a cart with no THC listed is flagged", () => {
  const stores = [st("a", "Alpha"), st("b", "Beta")];
  const rows = [
    row("a", "c1", 30, { ref: "cart_1g", thcPct: 30 }), row("b", "c1", 32, { ref: "cart_1g", thcPct: 31 }),
    row("a", "c2", 40, { ref: "cart_1g", thcPct: 85 }), row("b", "c2", 42, { ref: "cart_1g", thcPct: null }),
  ];
  const d = buildFinder(rows, stores, deps);
  assert.deepEqual(d.products.map((p) => p.id), ["c2"]);
  assert.equal(d.products[0].l.find((x) => d.stores[x.s].slug === "b")!.noThc, true);
  assert.equal(d.products[0].l.find((x) => d.stores[x.s].slug === "a")!.noThc, undefined);
});

test("productFinder: sale only when the price is under the regular one; the name most menus use wins", () => {
  const stores = [st("a", "Alpha"), st("b", "Beta"), st("c", "Gamma")];
  const rows = [
    row("a", "p1", 20, { regular: 25, onSale: true, product: "Graffiti Black Velvet Cookies 3.5g" }),
    row("b", "p1", 22, { regular: 22, onSale: true, product: "Black Velvet Cookies" }),
    row("c", "p1", 24, { product: "Black Velvet Cookies" }),
  ];
  const d = buildFinder(rows, stores, deps);
  const [a, b] = d.products[0].l;
  assert.equal(a.sale, true);
  assert.equal(a.r, 25);
  assert.equal(b.sale, false, "a 'sale' at the regular price isn't one");
  assert.equal(d.products[0].name, "Black Velvet Cookies");
});

test("productFinder search: every word must match, near one town, sizes filter; no words = biggest spread first", () => {
  const stores = [st("a", "Alpha"), st("b", "Beta"), st("c", "Gamma", "Springfield"), st("d", "Delta")];
  const rows = [
    row("a", "p1", 30), row("b", "p1", 25), // $5 apart near Peoria
    row("a", "p2", 20, { brand: "Wana", product: "Wana Sour Gummies 100mg", ref: "gummies_100mg" }), row("b", "p2", 20, { brand: "Wana", product: "Wana Sour Gummies 100mg", ref: "gummies_100mg" }), row("d", "p2", 28, { brand: "Wana", product: "Wana Sour Gummies 100mg", ref: "gummies_100mg" }),
    row("a", "p3", 40), row("c", "p3", 30), // the other listing is in Springfield
  ];
  const d = data(rows, stores, { peoria: [0, 1, 3], springfield: [2] });
  const def = searchFinder(d, "", null, "peoria");
  assert.deepEqual(def.map((h) => h.product.id), ["p2", "p1"], "no words: the biggest spread near you first, needs two listings near you");
  assert.equal(def[0].spread, 8);
  assert.deepEqual(searchFinder(d, "wana  SOUR", null, "peoria").map((h) => h.product.id), ["p2"]);
  assert.deepEqual(searchFinder(d, "wana", "eighth", "peoria").map((h) => h.product.id), []);
  const lone = searchFinder(d, "p3", null, "peoria");
  assert.equal(lone.length, 1, "a search shows a product even when only one store near you lists it");
  assert.equal(lone[0].listings.length, 1);
  assert.deepEqual(searchFinder(d, "velvet", null, null).map((h) => h.product.id).sort(), ["p1", "p3"]);
  assert.deepEqual(searchFinder(d, "gummies", null, "peoria").map((h) => h.product.id), ["p2"], "the size label is searchable");
});
