// Unit tests: today's Yes / No tally per deal (lib/dealFeedback.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { tallyFeedback, totalNo } from "../../lib/dealFeedback";

test("Yes and the counted No reasons tally per deal; notes and page reports don't", () => {
  const fb = tallyFeedback([
    { deal_id: "a", reason: "confirmed" },
    { deal_id: "a", reason: "confirmed" },
    { deal_id: "a", reason: "expired" },
    { deal_id: "b", reason: "price_changed" },
    { deal_id: "b", reason: "wrong_store" },
    { deal_id: "b", reason: "other" },
    { deal_id: "c", reason: "wrong_info" },
    { deal_id: null, reason: "expired" },
    { deal_id: "d", reason: null },
  ]);
  assert.deepEqual(fb, { a: { yes: 2, no: 1 }, b: { yes: 0, no: 2 } });
});

test("totalNo sums only the given deals", () => {
  const fb = { a: { yes: 1, no: 2 }, b: { yes: 0, no: 1 }, z: { yes: 0, no: 9 } };
  assert.equal(totalNo(fb, ["a", "b", "missing"]), 3);
  assert.equal(totalNo(fb, []), 0);
});
