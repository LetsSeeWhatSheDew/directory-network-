import { test } from "node:test";
import assert from "node:assert/strict";
import { budgetList } from "../../lib/budgetList";
import { withinBudget } from "../../lib/budgetFilter";

// "Everything that fits" on /budget (Dec 27, 2026): menu prices + deals that
// post a price, out the door, cheapest first. Percent deals never appear.
const board = {
  byRef: {
    eighth: [{ ref: "eighth", listingSlug: "a-store", storeName: "A Store", city: "Peoria", citySlug: "peoria", brand: "Brand", product: "Eighth OG", weight: "3.5g", regular: 30, pretax: 25, otd: 33.5, onSale: true, checkedAt: "2026-12-27T15:00:00Z", sourceUrl: null }],
    cart_1g: [{ ref: "cart_1g", listingSlug: "b-store", storeName: "B Store", city: "Normal", citySlug: "normal", brand: null, product: "Cart", weight: "1g", regular: 50, pretax: 45, otd: 62.1, onSale: false, checkedAt: "2026-12-27T15:00:00Z", sourceUrl: null }],
    gummies_100mg: [],
  },
  stores: 2, newest: null, oldest: null,
} as never;
const deals = [
  { deal_id: "d1", deal_title: "$20 eighths", category: "flower", city: "Peoria", listing_slug: "a-store", name: "A Store", discount_unit: "dollars", discount_type: "fixed_price", discount_value: 20 },
  { deal_id: "d2", deal_title: "30% off all vapes", category: "vape", city: "Peoria", listing_slug: "a-store", name: "A Store", discount_unit: "percent", discount_type: "percentage", discount_value: 30 },
] as never[];

test("lists menu items and priced deals, cheapest first, never a percent deal", () => {
  const items = budgetList(board, deals);
  assert.ok(items.length >= 2);
  assert.ok(!items.some((i) => i.id === "d:d2"), "percent deals have no price, so they stay out");
  for (let k = 1; k < items.length; k++) assert.ok(items[k - 1].otd <= items[k].otd, "cheapest first");
  assert.ok(items.some((i) => i.source === "menu" && i.store === "A Store" && i.otd === 33.5));
});

test("filters by budget, town and kind", () => {
  const items = budgetList(board, deals);
  assert.ok(withinBudget(items, 40).every((i) => i.otd <= 40));
  assert.equal(withinBudget(items, 40, { city: "Normal" }).length, 0);
  assert.ok(withinBudget(items, 100, { type: "vape" }).every((i) => i.type === "vape"));
  assert.equal(withinBudget(items, 0).length, 0);
});
