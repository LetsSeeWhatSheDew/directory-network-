// Unit tests for lib/goodPrice.ts ("Is this a good price?", Dec 29, 2026) — run with `npm run test:unit`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { townRef, goodPriceVerdict, median, tierFor } from "../../lib/goodPrice";

const items = [
  { otd: 31.5, storeName: "B Store", listingSlug: "b", city: "Peoria" },
  { otd: 22.77, storeName: "A Store", listingSlug: "a", city: "Peoria" },
  { otd: 27, storeName: "C Store", listingSlug: "c", city: "East Peoria" },
];

test("townRef sorts cheapest first and names the cheapest store", () => {
  const r = townRef(items);
  assert.deepEqual(r.otds, [22.77, 27, 31.5]);
  assert.deepEqual(r.cheapest, { otd: 22.77, store: "A Store", slug: "a", city: "Peoria" });
  assert.deepEqual(townRef([]), { otds: [], cheapest: null });
});

test("median: middle value, or halfway between the middle two", () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([1, 2, 3, 4]), 2.5);
  assert.equal(median([]), null);
});

test("a total at the cheapest store's price is a good price (0 cheaper)", () => {
  const v = goodPriceVerdict(22.77, townRef(items));
  assert.equal(v.cheaper, 0);
  assert.equal(v.over, 0);
  assert.equal(v.n, 3);
});

test("a higher total counts the stores that list one for less", () => {
  const v = goodPriceVerdict(30, townRef(items));
  assert.equal(v.cheaper, 2);
  assert.equal(v.over, 7.23);
  assert.equal(v.median, 27);
});

test("a cent of rounding doesn't count as cheaper", () => {
  assert.equal(goodPriceVerdict(22.774, townRef(items)).cheaper, 0);
});

test("\"$X less\" uses the total as shown ($44.275 shows $44.27, so 14.89 less than $29.38)", () => {
  const r = { otds: [29.38], cheapest: { otd: 29.38, store: "S", slug: "s", city: "Peoria" } };
  assert.equal(goodPriceVerdict(44.275, r).over, 14.89);
});

test("tax tier: eighths 10%, carts 25% unless 35% THC or under, gummies 20%", () => {
  assert.equal(tierFor("eighth"), "flower");
  assert.equal(tierFor("cart_1g"), "concentrate");
  assert.equal(tierFor("cart_1g", false), "flower");
  assert.equal(tierFor("gummies_100mg"), "edible");
});
