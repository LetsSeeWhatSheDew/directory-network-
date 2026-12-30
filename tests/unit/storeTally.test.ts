// Staff tally in the store report (lib/storeTally.ts), round 13 Dec 29, 2026.
import { test } from "node:test";
import assert from "node:assert/strict";
import { STORE_TALLIES, talliesFor, tallyLine, validTally, type StoreTally } from "../../lib/storeTally";

const t = (o: Partial<StoreTally>): StoreTally => ({ slug: "store-a", from: "2027-01-04", to: "2027-01-17", asked: 212, yes: 6, enteredOn: "2027-01-18", ...o });

test("a tally reads as a count, never a rate", () => {
  assert.equal(tallyLine(t({})), "Jan 4 to Jan 17: your staff asked 212 customers; 6 answered yes to “Did you find us through Puff Price?”");
  assert.equal(tallyLine(t({ yes: 0 })), "Jan 4 to Jan 17: your staff asked 212 customers; none answered yes to “Did you find us through Puff Price?”");
  assert.doesNotMatch(tallyLine(t({})), /%/);
});

test("malformed tallies are left out, not shown wrong", () => {
  assert.equal(validTally(t({ yes: 9, asked: 5 })), false);
  assert.equal(validTally(t({ asked: 2.5 })), false);
  assert.equal(validTally(t({ from: "2027-01-18", to: "2027-01-04" })), false);
  assert.equal(validTally(t({ from: "Jan 4" })), false);
  const list = [t({ to: "2027-01-17" }), t({ from: "2027-01-18", to: "2027-01-31" }), t({ slug: "other" }), t({ yes: -1 })];
  assert.deepEqual(talliesFor("store-a", list).map((x) => x.to), ["2027-01-31", "2027-01-17"]);
});

test("every tally typed into the file is valid", () => {
  for (const x of STORE_TALLIES) assert.equal(validTally(x), true, JSON.stringify(x));
});
