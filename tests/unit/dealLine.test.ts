import { test } from "node:test";
import assert from "node:assert/strict";
import { dealLineParts } from "../../lib/exhale";

// Real titles off the live /deals/flower?city=peoria page, Nov 28, 2026.
const line = (title: string, extra: Record<string, unknown> = {}) => dealLineParts({ deal_title: title, ...extra });

test("a set price leads the tag and leaves the title", () => {
  assert.deepEqual(line("$25 Select 3.5g Flower - Rooted & Yeti"), { tag: "$25", text: "3.5g Flower · Rooted & Yeti" });
  assert.deepEqual(line("$55 Select 14g Flower &Shine, Good Green, Yeti"), { tag: "$55", text: "14g Flower · &Shine, Good Green, Yeti" });
  assert.deepEqual(line("$95 28g Flower - Select &Shine & Galaxy Labs, High Supply"), { tag: "$95", text: "28g Flower · &Shine & Galaxy Labs, High Supply" });
  assert.deepEqual(line("$95 OZ"), { tag: "$95", text: "Ounce" });
  assert.deepEqual(line("$90 ounces (select strains)"), { tag: "$90", text: "Ounces (select strains)" });
});

test("a price 'each' is still a price, never a blank 'Deal'", () => {
  assert.deepEqual(line("$100ea Select 28g Flower - &Shine. Good Green, Simply Herb, 28 Unsorted"), {
    tag: "$100",
    text: "28g Flower · &Shine. Good Green, Simply Herb, 28 Unsorted",
  });
});

test("multi-buys say how many", () => {
  assert.deepEqual(line("2/$100 Select 14g Flower Rythm and MiSix"), { tag: "2 for $100", text: "14g Flower · Rythm and MiSix" });
  assert.deepEqual(line("3/$45 or $24 Ozone 1.5g Multi-Pack Preroll"), { tag: "3 for $45", text: "Ozone 1.5g Multi-Pack Preroll · $24 for one" });
});

test("a saving is said once, in the tag", () => {
  assert.deepEqual(line("30% Off Infused Shake - High Supply, High Wired, &Shine, Rythm", { discount_value: 30, discount_unit: "percent" }), {
    tag: "30% off",
    text: "Infused Shake · High Supply, High Wired, &Shine, Rythm",
  });
});

test("a price mid-sentence is tagged and the words stay", () => {
  assert.deepEqual(line("Get Two 14g Flower for $120"), { tag: "$120", text: "Get Two 14g Flower for $120" });
});

test("no number, no tag", () => {
  assert.deepEqual(line("Daily specials on flower"), { tag: null, text: "Daily specials on flower" });
});
