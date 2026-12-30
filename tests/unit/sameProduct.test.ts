import test from "node:test";
import assert from "node:assert/strict";
import { sameProductNear, diffWords } from "../../lib/sameProduct";
import type { ShelfRow, ShelfStore } from "../../lib/brandReport";

const st = (slug: string, store: string, city = "Peoria"): ShelfStore => ({ slug, store, city, checkedAt: "2026-12-30T12:00:00Z", menuUrl: null });
const row = (slug: string, productId: string | null, pretax: number, extra: Partial<ShelfRow> = {}): ShelfRow => ({
  slug, ref: "eighth", brandId: "acme", brand: "ACME", product: `Thing ${productId}`, productId, regular: pretax, pretax, onSale: false, ...extra,
});
const money = (n: number) => `$${n.toFixed(2)}`;
const otd = (r: ShelfRow) => Math.round(r.pretax * 125) / 100;

test("sameProduct: my product against the lowest nearby listing, biggest difference first", () => {
  const stores = [st("me", "Me"), st("a", "Alpha"), st("b", "Beta"), st("far", "Far", "Springfield")];
  const rows = [
    row("me", "p1", 30), row("a", "p1", 26), row("b", "p1", 28), row("far", "p1", 10),
    row("me", "p2", 20), row("a", "p2", 21),
    row("me", "p3", 40), // no one nearby lists it
    row("b", "p4", 15), // not on my menu
  ];
  const r = sameProductNear(rows, stores, "me", new Set(["me", "a", "b"]), otd);
  assert.equal(r.mineListed, 3);
  assert.equal(r.matched, 2);
  assert.equal(r.lines[0].productId, "p1");
  assert.equal(r.lines[0].low.slug, "a", "the store outside the radius is ignored");
  assert.equal(r.lines[0].diff, 4);
  assert.equal(r.lines[0].stores, 2);
  assert.equal(r.lines[0].mine.otd, 37.5);
  assert.equal(r.lines[1].diff, -1);
  assert.equal(diffWords(r.lines[0].diff, money), "Nearby store is $4.00 less");
  assert.equal(diffWords(r.lines[1].diff, money), "You're $1.00 less");
  assert.equal(diffWords(0, money), "Same shelf price");
});

test("sameProduct: each store's lowest listing counts; rows with no product record or low-THC carts are left out", () => {
  const stores = [st("me", "Me"), st("a", "Alpha")];
  const rows = [
    row("me", "p1", 30), row("me", "p1", 27), row("a", "p1", 29), row("a", "p1", 31),
    row("me", null, 10), row("a", null, 5),
    row("me", "c1", 40, { ref: "cart_1g", thcPct: 30 }), row("a", "c1", 30, { ref: "cart_1g", thcPct: 30 }),
    row("me", "c2", 40, { ref: "cart_1g", thcPct: 85 }), row("a", "c2", 38, { ref: "cart_1g", thcPct: null }),
  ];
  const r = sameProductNear(rows, stores, "me", new Set(["me", "a"]), otd);
  assert.deepEqual(r.lines.map((l) => [l.productId, l.diff]), [["c2", 2], ["p1", -2]]);
});

test("sameProduct: a store whose menu we didn't read gets nothing, and the cut keeps the count", () => {
  const stores = [st("me", "Me"), st("a", "Alpha")];
  assert.deepEqual(sameProductNear([row("a", "p1", 1)], stores, "zzz", new Set(["a"]), otd), { lines: [], matched: 0, mineListed: 0 });
  const many = Array.from({ length: 15 }, (_, i) => [row("me", `p${i}`, 30 + i), row("a", `p${i}`, 30)]).flat();
  const r = sameProductNear(many, stores, "me", new Set(["me", "a"]), otd, 12);
  assert.equal(r.lines.length, 12);
  assert.equal(r.matched, 15);
  assert.equal(r.lines[0].diff, 14);
});

test("sameProduct: 'menu says sale' only when the shelf price is under the regular price (GPT-2, Dec 30)", () => {
  const stores = [st("me", "Me"), st("a", "Alpha")];
  const rows = [row("me", "p1", 30, { onSale: true, regular: 30 }), row("a", "p1", 25, { onSale: true, regular: 32 })];
  const r = sameProductNear(rows, stores, "me", new Set(["me", "a"]), otd);
  assert.equal(r.lines[0].mine.onSale, false, "flagged sale at the regular price isn't a sale");
  assert.equal(r.lines[0].low.onSale, true);
});
