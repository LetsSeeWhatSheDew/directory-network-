import { test } from "node:test";
import assert from "node:assert/strict";
import { storeMeta } from "../../lib/storeMeta";

const d = (title: string, v: number) => ({ deal_title: title, discount_value: v, discount_unit: "percent" });

test("names the town, IL, dispensary and today's deal count", () => {
  const m = storeMeta("Cloud9", "Springfield", [d("20% off flower", 20), d("15% off vapes", 15)]);
  assert.equal(m.title, "Cloud9 Springfield, IL Dispensary: 2 Deals Today & Hours");
  assert.match(m.description, /^20% off today at Cloud9 in Springfield, IL\. 2 deals posted/);
});

test("doesn't repeat the town or the word dispensary", () => {
  const m = storeMeta("Cloud 9 Dispensary Springfield", "Springfield", [d("10% off", 10)]);
  assert.equal(m.title, "Cloud 9 Dispensary Springfield, IL: 1 Deal Today & Hours");
});

test("no deals: hours and directions, no deal claim", () => {
  const m = storeMeta("Bloom Wellness Normal (Northbrook Dr)", "Normal", []);
  assert.ok(m.title.length <= 60, m.title);
  assert.doesNotMatch(m.title, /Deal/);
  assert.match(m.description, /No deal listed on PuffPrice/);
  assert.match(m.description, /^Bloom Wellness Normal \(Northbrook Dr\), IL\./);
});

test("long names still fit in 60 characters when a shorter form exists", () => {
  const m = storeMeta("Ascend Cannabis Dispensary - Springfield Downtown", "Springfield", [d("25% off", 25)]);
  assert.ok(m.title.length <= 60 || m.title === "Ascend Cannabis Dispensary - Springfield Downtown: Deals & Hours", m.title);
});

test("a former name goes in the description", () => {
  const m = storeMeta("Cloud 9 Springfield", "Springfield", [d("20% off", 20)], "Shangri-La");
  assert.match(m.description, /^20% off today at Cloud 9 Springfield \(formerly Shangri-La\), IL\./);
});

test("the town isn't repeated when the name has it", () => {
  assert.match(storeMeta("nuEra Pekin", "Pekin", []).description, /^nuEra Pekin, IL\. /);
});

import { formerName } from "../../lib/formerNames";
test("no former name when the current name still has it", () => {
  assert.equal(formerName("beyond-hello-peoria", "Beyond / Hello Peoria"), null);
  assert.equal(formerName("beyond-hello-peoria", "Bloom Wellness Peoria"), "Beyond Hello");
  assert.equal(formerName("nuera-pekin", "nuEra Pekin"), null);
});

// Dec 31, 2026 (Matthew: "Titles name the pick"): the store page's ticket (eighth, else 1g cart, else 100mg edible)
// names the title when it's priced; the description gives its Puff Price with every label.
const priced = (title: string, category: string, puff: number, shelf: number, size: { grams: number | null; mg: number | null }, thc: string | null) => ({
  deal_id: `p-${title}`,
  deal_title: title,
  category,
  discount_type: "fixed_price",
  discount_value: shelf,
  discount_unit: "dollars",
  name: "NOXX East Peoria",
  slug: "noxx-east-peoria",
  listing_slug: "noxx-east-peoria",
  city: "East Peoria",
  verified_at: new Date().toISOString(),
  money: { kind: "puff", lines: [], puffPrice: puff, shelfPrice: shelf, thcNote: thc, size },
});

test("a priced eighth deal names the title by shelf price, with hours when it fits", () => {
  const m = storeMeta("NOXX East Peoria", "East Peoria", [d("40% off vapes", 40), priced("Dr. Greenthumb 3.5g Flower", "flower", 30.5, 24.5, { grams: 3.5, mg: null }, "35% THC or under")]);
  assert.equal(m.title, "NOXX East Peoria, IL: $24.50 Eighth Before Tax & Hours");
  assert.match(m.description, /^Cheapest eighth deal at NOXX East Peoria, IL with a price we can check: Dr\. Greenthumb 3\.5g Flower, \$30\.50 tax in \(35% THC or under\), from a \$24\.50 shelf price\. 2 deals posted/);
});

test("no priced eighth: the 1g cart leads, as on the store page", () => {
  const m = storeMeta("NOXX East Peoria", "East Peoria", [priced("Rove 1g cart", "vapes", 44.8, 32, { grams: 1, mg: null }, null)]);
  assert.equal(m.title, "NOXX East Peoria, IL: $32 1g Cart Before Tax & Hours");
  assert.match(m.description, /^Cheapest 1g cart deal at NOXX East Peoria, IL/);
});

test("nothing priced: the count title and the percent description stay as before", () => {
  const m = storeMeta("Cloud9", "Springfield", [d("20% off flower", 20)]);
  assert.equal(m.title, "Cloud9 Springfield, IL Dispensary: 1 Deal Today & Hours");
  assert.match(m.description, /^20% off today at Cloud9 in Springfield, IL\./);
});
