import { test } from "node:test";
import assert from "node:assert/strict";
import { cityMeta } from "../../lib/cityMeta";

const d = (title: string, v: number, unit = "percent", name = "nuEra Champaign") =>
  ({ deal_title: title, discount_value: v, discount_unit: unit, name, slug: "nuera-champaign" });

test("leads with the biggest everyday percent deal and names the store", () => {
  const m = cityMeta("Champaign", [d("20% off edibles", 20), d("30% off all flower", 30, "percent", "Sunnyside Champaign")], 3);
  assert.equal(m.title, "Champaign, IL Dispensary Deals Today: 30% Off at Sunnyside");
  assert.match(m.description, /^30% off all flower at Sunnyside Champaign today\. 2 deals across 3 Champaign, IL dispensaries/);
});

test("skips first-time, veteran, up-to and buy-several deals", () => {
  const m = cityMeta("Peoria", [d("50% off first-time patients", 50), d("Veterans 40% off", 40), d("Up to 60% off", 60), d("Buy 2 get 25% off", 25), d("15% off vapes", 15)], 5);
  assert.match(m.title, /15% Off/);
});

test("long names fall back to a shorter title under 60 characters", () => {
  const m = cityMeta("Peoria Heights", [d("25% off flower", 25, "percent", "Cookies Dispensary Peoria Heights Extra Long")], 1);
  assert.ok(m.title.length <= 60, m.title);
  assert.match(m.title, /25% Off/);
});

test("no usable deal keeps the plain title", () => {
  const m = cityMeta("Normal", [], 4);
  assert.equal(m.title, "Normal, IL Dispensary Deals Today");
  assert.match(m.description, /All 4 Normal, IL dispensaries/);
});

test("minimum-spend deals don't lead", () => {
  const m = cityMeta("Peoria", [d("$10 off any purchase over $75", 10, "dollars"), d("$20 off orders of $100+", 20, "dollars"), d("12% off carts", 12)], 3);
  assert.match(m.title, /12% Off/);
});

test("Springfield says IL so it isn't read as Missouri", () => {
  const m = cityMeta("Springfield", [d("25% off flower", 25, "percent", "SHARE Springfield")], 6);
  assert.match(m.title, /^Springfield, IL Dispensary Deals Today: 25% Off/);
  assert.ok(m.title.length <= 60, m.title);
});

test("description doesn't repeat the percent from the store's own wording", () => {
  const m = cityMeta("Springfield", [{ deal_title: "iC Collective Live Resin Vapes 55% Off", discount_value: 55, discount_unit: "percent", name: "SHARE", slug: "share-springfield" }], 6);
  assert.doesNotMatch(m.description, /55% off.*55% off/i);
  assert.match(m.description, /^55% off iC Collective Live Resin Vapes at SHARE today\./);
});

// Dec 31, 2026 (Matthew: "Titles name the pick"): a priced eighth deal -> the title names the town page's ticket by
// its shelf price before tax; the description gives the Puff Price with its full label.
const eighth = (store: string, slug: string, puff: number, shelf: number, extra: Record<string, unknown> = {}) => ({
  deal_id: `e-${slug}-${puff}`,
  deal_title: `House 3.5g Flower $${shelf}`,
  category: "flower",
  discount_type: "fixed_price",
  discount_value: shelf,
  discount_unit: "dollars",
  name: store,
  slug,
  listing_slug: slug,
  city: "Peoria",
  verified_at: new Date().toISOString(),
  money: { kind: "puff", lines: [`PUFF PRICE · $${puff} · TAX IN · 35% THC or under`], puffPrice: puff, shelfPrice: shelf, thcNote: "35% THC or under", size: { grams: 3.5, mg: null } },
  ...extra,
});

test("a priced eighth deal: the title names the ticket's deal by shelf price, never a Puff Price without its THC words", () => {
  const m = cityMeta("Peoria", [d("50% off all flower", 50, "percent", "NOXX Peoria"), eighth("Trinity on University", "trinity-on-university", 43.75, 35), eighth("Aroma Hill Peoria", "aroma-hill", 30.63, 24.5)], 5);
  assert.equal(m.title, "Peoria, IL Dispensary Deals Today: $24.50 Eighth Before Tax");
  assert.ok(m.title.length <= 60, m.title);
  assert.doesNotMatch(m.title, /50%/);
  assert.match(m.description, /^Cheapest eighth deal in Peoria with a price we can check: House 3\.5g Flower \$24\.5 at Aroma Hill Peoria, \$30\.63 tax in \(35% THC or under\), from a \$24\.50 shelf price\. 3 deals across 5 Peoria, IL dispensaries/);
});

test("the title keeps \"Dispensary\" over the store name; long towns keep IL before dropping it", () => {
  const short = cityMeta("Pekin", [eighth("nuEra Pekin", "nuera-pekin", 30, 24, { city: "Pekin" })], 1);
  assert.equal(short.title, "Pekin, IL Dispensary Deals Today: $24 Eighth Before Tax");
  const long = cityMeta("Springfield", [eighth("Ascend Springfield", "ascend-springfield", 40.4, 32, { city: "Springfield" })], 6);
  assert.equal(long.title, "Springfield, IL Dispensary Deals: $32 Eighth Before Tax");
});

test("no priced eighth deal: the biggest-percent title stays exactly as before", () => {
  const cart = { ...eighth("Cloud 9", "cloud-9", 44.8, 32), deal_title: "Rove 1g cart $32", category: "vapes", money: { kind: "puff", lines: [], puffPrice: 44.8, shelfPrice: 32, size: { grams: 1, mg: null } } };
  const m = cityMeta("Champaign", [d("30% off all flower", 30, "percent", "Sunnyside Champaign"), cart], 3);
  assert.equal(m.title, "Champaign, IL Dispensary Deals Today: 30% Off at Sunnyside");
});
