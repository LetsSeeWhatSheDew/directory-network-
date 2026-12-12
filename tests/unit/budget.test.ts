import { test } from "node:test";
import assert from "node:assert/strict";
import { budgetPicks, parseBudget, cheapestFor } from "../../lib/budget";
import type { CheapestBoard, CheapestItem } from "../../lib/menuPrices";

const item = (over: Partial<CheapestItem>): CheapestItem => ({
  ref: "eighth", listingSlug: "a", storeName: "A", city: "Peoria", citySlug: "peoria", brand: null,
  product: "X", weight: "3.5g", regular: 20, pretax: 20, otd: 25, onSale: false, checkedAt: "2026-12-12T00:00:00Z",
  sourceUrl: null, ...over,
});

const board: CheapestBoard = {
  byRef: {
    eighth: [item({ listingSlug: "a", otd: 22.38 }), item({ listingSlug: "b", otd: 30, city: "Springfield", citySlug: "springfield" })],
    cart_1g: [item({ ref: "cart_1g", otd: 45 })],
    gummies_100mg: [item({ ref: "gummies_100mg", otd: 12.5, citySlug: "springfield" })],
  },
  stores: 2, newest: null, oldest: null,
};

test("parseBudget reads typed amounts and rejects junk", () => {
  assert.equal(parseBudget("$40"), 40);
  assert.equal(parseBudget("abc"), null);
  assert.equal(parseBudget(0), null);
  assert.equal(parseBudget(5000), 1000);
});

test("budgetPicks gives the cheapest store, how many and the change", () => {
  const p = budgetPicks(board, 40);
  assert.deepEqual(p.map((x) => x.ref), ["eighth", "gummies_100mg"]); // cart $45 is over budget
  assert.equal(p[0].qty, 1);
  assert.equal(p[0].left, 17.62);
  assert.equal(p[0].storesInBudget, 2);
  assert.equal(p[1].qty, 3);
});

test("budgetPicks can stay in one town", () => {
  const p = budgetPicks(board, 40, "springfield");
  assert.equal(p[0].item.listingSlug, "b");
  assert.equal(cheapestFor(board, "cart_1g", "springfield"), null);
});
