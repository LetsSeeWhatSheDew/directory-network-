// Unit tests for lib/oneStop.ts ("One stop", Dec 29, 2026) — run with `npm run test:unit`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { storesFromItems, rankOneStop, directionsTo, readLabel } from "../../lib/oneStop";

const items = [
  { ref: "eighth" as const, listingSlug: "a", storeName: "A Store", city: "Peoria", otd: 25, pretax: 20, product: "Pink" },
  { ref: "eighth" as const, listingSlug: "a", storeName: "A Store", city: "Peoria", otd: 22.77, pretax: 18, product: "Cookies", brand: "Graffiti" },
  { ref: "gummies_100mg" as const, listingSlug: "a", storeName: "A Store", city: "Peoria", otd: 12.5, pretax: 9, product: "Gummies" },
  { ref: "eighth" as const, listingSlug: "b", storeName: "B Store", city: "East Peoria", otd: 21, pretax: 16, product: "OG", lat: 40.6, lng: -89.5 },
  { ref: "gummies_100mg" as const, listingSlug: "b", storeName: "B Store", city: "East Peoria", otd: 15, pretax: 11, product: "Chews", lat: 40.6, lng: -89.5 },
  { ref: "eighth" as const, listingSlug: "c", storeName: "C Store", city: "Pekin", otd: 19, pretax: 15, product: "Kush" },
];

test("storesFromItems keeps each store's cheapest per size", () => {
  const s = storesFromItems(items);
  assert.equal(s.length, 3);
  const a = s.find((x) => x.slug === "a")!;
  assert.equal(a.items.eighth?.otd, 22.77);
  assert.equal(a.items.eighth?.product, "Graffiti Cookies");
});

test("rankOneStop: cheapest whole list first, stores missing a size counted apart", () => {
  const r = rankOneStop(storesFromItems(items), ["eighth", "gummies_100mg"]);
  assert.deepEqual(r.rows.map((x) => [x.store.slug, x.total]), [["a", 35.27], ["b", 36]]);
  assert.equal(r.missing, 1);
});

test("a product name that already starts with its brand says the brand once", () => {
  const s = storesFromItems([{ ref: "eighth", listingSlug: "n", storeName: "nuEra", city: "Peoria", otd: 40, pretax: 32, product: "nuEra Gelato 3.5g", brand: "nuEra" }]);
  assert.equal(s[0].items.eighth?.product, "nuEra Gelato 3.5g");
});

test("one size: every store that lists it, cheapest first", () => {
  const r = rankOneStop(storesFromItems(items), ["eighth"]);
  assert.deepEqual(r.rows.map((x) => x.store.slug), ["c", "b", "a"]);
  assert.equal(r.missing, 0);
});

test("nothing picked: no rows", () => {
  assert.deepEqual(rankOneStop(storesFromItems(items), []), { rows: [], missing: 0 });
});

test("directions use the store's point, else its name and town", () => {
  assert.equal(directionsTo({ lat: 40.6, lng: -89.5, name: "B", city: "East Peoria" }), "https://www.google.com/maps/dir/?api=1&destination=40.6,-89.5");
  assert.match(directionsTo({ lat: null, lng: null, name: "A Store", city: "Peoria" }), /destination=A%20Store%2C%20Peoria%2C%20IL$/);
});

test("each store keeps its newest read time, shown in Central time", () => {
  const s = storesFromItems([
    { ref: "eighth", listingSlug: "r", storeName: "R", city: "Peoria", otd: 30, pretax: 24, product: "A", checkedAt: "2026-12-30T01:10:00Z" },
    { ref: "gummies_100mg", listingSlug: "r", storeName: "R", city: "Peoria", otd: 14, pretax: 10, product: "B", checkedAt: "2026-12-30T03:40:00Z" },
  ]);
  assert.equal(s[0].readAt, "2026-12-30T03:40:00Z");
  assert.equal(readLabel(s[0].readAt), "Tue 9:40 PM");
  assert.equal(readLabel(null), null);
});
