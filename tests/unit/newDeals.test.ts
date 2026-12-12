// Unit tests: "New since yesterday" (lib/newDeals.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { isNewDeal, pickNew, NEW_WINDOW_HOURS } from "../../lib/newDeals";

const NOW = Date.parse("2026-12-12T18:00:00Z");
const hoursAgo = (h: number) => new Date(NOW - h * 3600_000).toISOString();

test("inside the 24h window is new; outside or missing is not", () => {
  assert.equal(NEW_WINDOW_HOURS, 24);
  assert.equal(isNewDeal(hoursAgo(1), NOW), true);
  assert.equal(isNewDeal(hoursAgo(23.9), NOW), true);
  assert.equal(isNewDeal(hoursAgo(24.1), NOW), false);
  assert.equal(isNewDeal(hoursAgo(24 * 30), NOW), false);
  assert.equal(isNewDeal(null, NOW), false);
  assert.equal(isNewDeal(undefined, NOW), false);
  assert.equal(isNewDeal("not a date", NOW), false);
});

test("a first-seen time far in the future is not trusted as new", () => {
  assert.equal(isNewDeal(hoursAgo(-2), NOW), false);
  assert.equal(isNewDeal(hoursAgo(-0.01), NOW), true); // small clock skew is fine
});

test("pickNew keeps only live deals with a fresh first-seen time, newest first", () => {
  const deals = [{ deal_id: "a" }, { deal_id: "b" }, { deal_id: "c" }, { deal_id: "d" }];
  const firstSeen = { a: hoursAgo(5), b: hoursAgo(30), c: hoursAgo(1), zzz: hoursAgo(1) };
  assert.deepEqual(pickNew(deals, firstSeen, NOW).map((d) => d.deal_id), ["c", "a"]);
  assert.deepEqual(pickNew(deals, {}, NOW), []);
});
