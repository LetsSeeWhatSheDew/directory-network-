import test from "node:test";
import assert from "node:assert/strict";
import { townCheapest, joinStores, productName } from "../../lib/townCheapest";
import type { CheapestItem } from "../../lib/menuPrices";

const it = (listingSlug: string, citySlug: string, otd: number, pretax = 18): CheapestItem => ({
  ref: "eighth", listingSlug, storeName: listingSlug, city: citySlug, citySlug, brand: null, product: "x",
  weight: "3.5g", regular: pretax, pretax, otd, onSale: false, checkedAt: "2026-12-30T00:00:00Z", sourceUrl: null,
});

// Dec 30, 2026 (GPT-2's parking-lot test): a tie names every store at that total.
test("the town's cheapest names every store tied at the lowest total, to the cent", () => {
  const r = townCheapest([it("aroma", "peoria", 22.5), it("trinity", "peoria", 22.500000001), it("cloud9", "east-peoria", 21), it("ivy", "peoria", 24)], "peoria");
  assert.ok(r);
  assert.equal(r.otd, 22.5);
  assert.equal(r.pretax, 18);
  assert.deepEqual(r.items.map((x) => x.listingSlug), ["aroma", "trinity"]);
});

test("only stores in the town count, one row per store, and none means null", () => {
  assert.equal(townCheapest([it("cloud9", "east-peoria", 21)], "peoria"), null);
  assert.equal(townCheapest(undefined, "peoria"), null);
  const r = townCheapest([it("aroma", "peoria", 22.5), it("aroma", "peoria", 22.5)], "peoria");
  assert.equal(r?.items.length, 1);
});

test("the brand isn't said twice", () => {
  assert.equal(productName({ brand: "Aeriz", product: "Aeriz  Hazelnut Cream 3.5g" }), "Aeriz Hazelnut Cream 3.5g");
  assert.equal(productName({ brand: "Graffiti", product: "Black Velvet Cookies" }), "Graffiti Black Velvet Cookies");
  assert.equal(productName({ brand: null, product: "Honey Bun" }), "Honey Bun");
});

test("store names read as a sentence", () => {
  assert.equal(joinStores(["A"]), "A");
  assert.equal(joinStores(["A", "B"]), "A and B");
  assert.equal(joinStores(["A", "B", "C"]), "A, B and C");
});
