// Top-pick freshness (lib/dealFreshness.ts), round 13 Dec 29, 2026.
import { test } from "node:test";
import assert from "node:assert/strict";
import { preferRecent, seenRecently } from "../../lib/dealFreshness";

const NOW = Date.parse("2026-12-30T12:00:00Z");
const ago = (h: number) => new Date(NOW - h * 3600_000).toISOString();

test("seen within 9 hours counts as the last two reads", () => {
  assert.equal(seenRecently(ago(8.9), NOW), true);
  assert.equal(seenRecently(ago(9.1), NOW), false);
  assert.equal(seenRecently(null, NOW), false);
  assert.equal(seenRecently("not a date", NOW), false);
});

test("preferRecent keeps the recent ones, or everything when none are recent", () => {
  const a = { id: "a", verified_at: ago(2) }, b = { id: "b", verified_at: ago(30) };
  assert.deepEqual(preferRecent([a, b], NOW).map((d) => d.id), ["a"]);
  const all = [b];
  assert.equal(preferRecent(all, NOW), all);
});
