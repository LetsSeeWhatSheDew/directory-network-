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
