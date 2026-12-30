import { test } from "node:test";
import assert from "node:assert/strict";
import { tallyBrands, buildBrandReport, type ShelfRow, type ShelfStore } from "../../lib/brandReport";

const stores: ShelfStore[] = [
  { slug: "a", store: "Store A", city: "Peoria", checkedAt: "2026-12-29T11:00:00Z" },
  { slug: "b", store: "Store B", city: "Pekin", checkedAt: "2026-12-29T12:00:00Z" },
  { slug: "c", store: "Store C", city: "Normal", checkedAt: "2026-12-29T13:00:00Z" },
];
const row = (o: Partial<ShelfRow>): ShelfRow => ({ slug: "a", ref: "eighth", brandId: "flora", brand: "Flora", product: "Disco Fries", productId: "p1", regular: 40, pretax: 40, onSale: false, ...o });

const rows: ShelfRow[] = [
  row({ slug: "a", pretax: 35, regular: 40, onSale: true }),
  row({ slug: "b", pretax: 45, regular: 45 }),
  row({ slug: "b", product: "Disco Fries", pretax: 47, regular: 47 }), // a second listing at B: the lower one counts
  row({ slug: "a", ref: "cart_1g", product: "Blue Dream Cart", productId: "p2", pretax: 30, regular: 30 }),
  row({ slug: "c", brandId: "rythm", brand: "RYTHM", product: "Brownie Scout", productId: "p3", pretax: 50, regular: 50 }),
  row({ slug: "c", brandId: "unknown", brand: "", product: "Mystery", productId: "p4" }),
];

test("tally: brands by stores, unknown brands left out, capitals tidied", () => {
  const t = tallyBrands(rows);
  assert.deepEqual(t.map((b) => [b.brand, b.stores, b.products, b.items, b.onSale, b.matched2, b.matched3, b.maxGap]), [
    ["Flora", 2, 2, 4, 1, 1, 0, 10],
    ["Rythm", 1, 1, 1, 0, 0, 0, 0],
  ]);
});

test("report: who lists it, who doesn't, and the same-product spread", () => {
  const r = buildBrandReport(rows, stores, "flora")!;
  assert.equal(r.brand, "Flora");
  assert.deepEqual(r.listing.map((s) => [s.slug, s.items.length, s.onSale]), [["b", 2, 0], ["a", 2, 1]]); // a tie on items: by town (Pekin, Peoria)
  assert.deepEqual(r.notListing.map((s) => s.slug), ["c"]);
  assert.equal(r.sameProduct.length, 1);
  assert.deepEqual(r.sameProduct[0].stores.map((s) => [s.slug, s.pretax]), [["a", 35], ["b", 45]]);
  assert.equal(r.sameProduct[0].spread, 10);
  assert.deepEqual(r.sizes.map((s) => [s.ref, s.items, s.stores, s.low, s.high]), [["eighth", 3, 2, 35, 47], ["cart_1g", 1, 1, 30, 30]]);
  assert.deepEqual(r.promotions.map((p) => [p.slug, p.pretax, p.regular, p.pctOff]), [["a", 35, 40, 13]]);
  assert.equal(r.readFrom, "2026-12-29T11:00:00Z");
  assert.equal(r.readTo, "2026-12-29T13:00:00Z");
});

test("report: each store keeps its own menu link, so a brand can check any price", () => {
  const linked = stores.map((s) => (s.slug === "a" ? { ...s, menuUrl: "https://storea.example/menu" } : s));
  const r = buildBrandReport(rows, linked, "flora")!;
  assert.equal(r.listing.find((s) => s.slug === "a")?.menuUrl, "https://storea.example/menu");
  assert.equal(r.listing.find((s) => s.slug === "b")?.menuUrl, undefined);
});

test("report: a brand no menu lists is null", () => {
  assert.equal(buildBrandReport(rows, stores, "nobody"), null);
  assert.equal(buildBrandReport(rows, stores, "unknown"), null);
});
