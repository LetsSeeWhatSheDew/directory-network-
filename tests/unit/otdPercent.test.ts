import { test } from "node:test";
import assert from "node:assert/strict";
import { payShareFor, payShareText, otdShort, kindOf } from "../../lib/otd";
import { ratesFor } from "../../lib/otd";
import { calculateOutTheDoor } from "../../lib/taxRates";

// Out the door for percent deals (Dec 27, 2026). Illinois taxes what you pay,
// so a 50%-off item rings up at 0.5 x (1 + tax) of the tag.
// NOXX East Peoria: 6.25% state + 2.25% local + 3% county + 3% city cannabis
// = 14.5% on top of the excise (lib/taxRates STORE_LOCAL_SALES_TAX).

const noxx = { city: "East Peoria", listing_slug: "noxx-east-peoria", discount_unit: "percent", discount_type: "percentage" };

test("50% off a vape at NOXX: $10 tag rings up $7.16", () => {
  const ps = payShareFor({ ...noxx, deal_title: "Cresco .5g and 1g Liquid Live Resin Cartridge", discount_value: 50 })!;
  assert.equal(ps.tier, "concentrate");
  assert.equal(ps.low, 7.16); // 10 x 0.5 x 1.25 x 1.145
  assert.equal(ps.high, 7.16);
  assert.equal(payShareText(ps), "$10 tag → $7.16 out the door");
});

test("flower and edibles use their own excise", () => {
  assert.equal(payShareFor({ ...noxx, deal_title: "Cookies 3.5g Flower", discount_value: 50 })!.low, 6.3); // 0.5 x 1.10 x 1.145
  assert.equal(payShareFor({ ...noxx, deal_title: "100mg Gummies", discount_value: 50 })!.low, 6.87); // 0.5 x 1.20 x 1.145
});

test("storewide deal (type unknown) is a range over the three tiers", () => {
  const ps = payShareFor({ ...noxx, deal_title: "Get it GONE 70% Off", discount_value: 70 })!;
  assert.equal(ps.tier, null);
  assert.equal(ps.low, 3.78); // 0.3 x 1.10 x 1.145
  assert.equal(ps.high, 4.29); // 0.3 x 1.25 x 1.145
  assert.equal(payShareText(ps), "$10 tag → $3.78–$4.29 out the door");
});

test("the line matches the full calculator for a known shelf price", () => {
  const r = ratesFor("Springfield")!;
  const ps = payShareFor({ city: "Springfield", deal_title: "40% off vape carts", discount_unit: "percent", discount_value: 40 })!;
  const exact = calculateOutTheDoor(6, "concentrate", r).outTheDoor; // a $10 tag at 40% off = $6 on the shelf
  assert.equal(ps.low, Math.round(exact * 100) / 100);
});

test("no number when we'd have to guess", () => {
  assert.equal(payShareFor({ ...noxx, deal_title: "Up to 50% off everything", discount_value: 50 }), null, "up to");
  assert.equal(payShareFor({ ...noxx, deal_title: "$10 off carts", discount_unit: "dollars", discount_type: "fixed_amount", discount_value: 10 }), null, "dollars off");
  assert.equal(payShareFor({ ...noxx, city: "Chicago", listing_slug: null, deal_title: "20% off flower", discount_value: 20 }), null, "city we have no rates for");
  assert.equal(payShareFor({ ...noxx, deal_title: "100% off", discount_value: 100 }), null, "100%");
  assert.equal(payShareFor({ ...noxx, deal_title: "Free", discount_value: 0 }), null, "0%");
});

test("otdShort: real total for a priced deal, $10 line for percent", () => {
  assert.equal(otdShort({ city: "East Peoria", listing_slug: "noxx-east-peoria", deal_title: "$12ea Rythm and High Supply 1g Infused Preroll Single", discount_unit: null, discount_type: "fixed_price" }), "$17.18 out the door");
  assert.equal(otdShort({ ...noxx, deal_title: "Cookies 3.5g Flower", discount_value: 50 }), "$10 tag → $6.30 out the door");
  assert.equal(otdShort({ ...noxx, deal_title: "BOGO pre-rolls", discount_unit: null, discount_type: "other" }), null);
});

test("kindOf reads the words before the category", () => {
  assert.equal(kindOf("Live Resin Cartridge", "flower"), "vape");
  assert.equal(kindOf("Something nice", "edibles"), "edible");
  assert.equal(kindOf("Storewide sale", null), null);
});

test("buy-X-get-one penny deals are not a price (live /out-the-door bug, Dec 27)", async () => {
  const { parsePrice, otdFor } = await import("../../lib/otd");
  assert.equal(parsePrice("Buy 3, Get 1 for $0.05 - Simply Herb 3.5g Flower"), null);
  assert.equal(parsePrice("5 for $30 - Simply Herb 1g Pre Rolls")?.each, 6);
  assert.equal(otdFor({ deal_title: "Buy 2 get 1 for $0.01 vape", city: "Springfield" }), null);
  assert.equal(parsePrice("$0.50 pre-roll add-on"), null);
});
