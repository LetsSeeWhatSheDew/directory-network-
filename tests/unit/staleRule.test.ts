// The nightly stale rule (Dec 29, 2026 fix) - run with `npm run test:unit`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isStale, staleCutoffIso } from "../../lib/staleRule";

const now = new Date("2026-12-30T04:00:00Z"); // the job's run time, 10 PM CT Dec 29

test("an old deal re-seen tonight stays on", () => {
  assert.equal(isStale({ expires_at: null, created_at: "2026-11-29T18:00:00Z", verified_at: "2026-12-30T01:50:00Z" }, now), false);
});

test("an old deal not seen in 7 days comes off", () => {
  assert.equal(isStale({ expires_at: null, created_at: "2026-11-29T18:00:00Z", verified_at: "2026-12-21T12:00:00Z" }, now), true);
  assert.equal(isStale({ expires_at: null, created_at: "2026-11-29T18:00:00Z", verified_at: null }, now), true);
});

test("a new deal never comes off for being unseen, and dated deals are left to their date", () => {
  assert.equal(isStale({ expires_at: null, created_at: "2026-12-27T12:00:00Z", verified_at: null }, now), false);
  assert.equal(isStale({ expires_at: "2027-01-05T00:00:00Z", created_at: "2026-11-01T00:00:00Z", verified_at: null }, now), false);
});

test("cutoff is 7 days back", () => {
  assert.equal(staleCutoffIso(now), "2026-12-23T04:00:00.000Z");
});

test("the job filters on sightings and never stamps verified_at when it retires", () => {
  const src = readFileSync(new URL("../../app/api/cron/mark-stale-deals/route.ts", import.meta.url), "utf8");
  assert.match(src, /verified_at\.is\.null,verified_at\.lt\./);
  assert.doesNotMatch(src, /verified_at:\s*nowIso/);
});
