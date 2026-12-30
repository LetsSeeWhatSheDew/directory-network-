import { test } from "node:test";
import assert from "node:assert/strict";
import { stubFetch } from "./_stub";
import { runDailyVerificationSweep } from "../../lib/scraper/dailyVerification";
import { seenRecently } from "../../lib/dealFreshness";

// Wed 2026-12-30 14:00 UTC = 8:00 AM Central.
const NOW = Date.UTC(2026, 11, 30, 14, 0, 0);
const H = 3_600_000;
const iso = (ms: number) => new Date(ms).toISOString();
const centralDate = (ms: number) => new Date(ms).toLocaleDateString("en-CA", { timeZone: "America/Chicago" });

type Row = { id: string; listing_slug: string; verified_at: string | null; last_independent_verification: string | null; status_reason: string | null };

function run(rows: Row[]) {
  const stub = stubFetch({
    deals: (c) => (c.method === "GET" ? rows : null),
  });
  return runDailyVerificationSweep({ supabaseUrl: "https://example.supabase.co", serviceKey: "k", now: NOW })
    .then((summary) => ({ summary, patches: stub.calls.filter((c) => c.method === "PATCH") }))
    .finally(stub.restore);
}

test("sweep: a deal last really read 30 h ago keeps its verified_at — no false 'Checked today'", async () => {
  const lastRead = NOW - 30 * H; // Tue 2:00 AM Central
  const { summary, patches } = await run([
    { id: "d1", listing_slug: "aroma-hill-peoria", verified_at: iso(lastRead), last_independent_verification: iso(lastRead), status_reason: null },
  ]);
  assert.equal(summary.trusted, 1);
  assert.equal(summary.bumped, 0);
  assert.equal(summary.deactivated, 0);
  // No PATCH anywhere carries verified_at or last_independent_verification.
  for (const p of patches) {
    const body = p.body as Record<string, unknown>;
    assert.ok(!("verified_at" in body), "verified_at must not be written");
    assert.ok(!("last_independent_verification" in body));
  }
  // It is marked once, so the reason is on record.
  assert.equal(patches.length, 1);
  assert.equal((patches[0].body as Record<string, unknown>).status_reason, "holding_pattern_within_48h");
  // What the site shows still says when it was really seen: not today, not recent.
  assert.notEqual(centralDate(lastRead), centralDate(NOW));
  assert.equal(seenRecently(iso(lastRead), NOW), false);
});

test("sweep: a deal already marked holding is not written again", async () => {
  const lastRead = NOW - 20 * H;
  const { summary, patches } = await run([
    { id: "d2", listing_slug: "nuera-peoria", verified_at: iso(lastRead), last_independent_verification: iso(lastRead), status_reason: "holding_pattern_within_48h" },
  ]);
  assert.equal(summary.trusted, 1);
  assert.equal(patches.length, 0);
});

test("sweep: 48h-7d deals are held untouched; past 7 days they retire; scraped in the last 6 h they are skipped", async () => {
  const { summary, patches } = await run([
    { id: "held", listing_slug: "a", verified_at: iso(NOW - 3 * 24 * H), last_independent_verification: iso(NOW - 3 * 24 * H), status_reason: null },
    { id: "old", listing_slug: "b", verified_at: iso(NOW - 8 * 24 * H), last_independent_verification: iso(NOW - 8 * 24 * H), status_reason: null },
    { id: "never", listing_slug: "c", verified_at: iso(NOW - 9 * 24 * H), last_independent_verification: null, status_reason: null },
    { id: "fresh", listing_slug: "d", verified_at: iso(NOW - 2 * H), last_independent_verification: iso(NOW - 2 * H), status_reason: null },
  ]);
  assert.equal(summary.scanned, 4);
  assert.equal(summary.held, 1);
  assert.equal(summary.deactivated, 2);
  assert.equal(summary.trusted, 0);
  const ids = patches.map((p) => p.url.searchParams.get("id"));
  assert.deepEqual(ids.sort(), ["eq.never", "eq.old"]);
  for (const p of patches) {
    const body = p.body as Record<string, unknown>;
    assert.equal(body.is_active, false);
    assert.equal(body.status_reason, "aged_out_no_independent_verification");
    assert.ok(!("verified_at" in body));
  }
});

test("sweep: the active-deals read stays on project_tag=eq.green", async () => {
  const stub = stubFetch({ deals: () => [] });
  try {
    await runDailyVerificationSweep({ supabaseUrl: "https://example.supabase.co", serviceKey: "k", now: NOW });
    const get = stub.calls.find((c) => c.method === "GET")!;
    assert.equal(get.url.searchParams.get("project_tag"), "eq.green");
    assert.equal(get.url.searchParams.get("is_active"), "eq.true");
  } finally {
    stub.restore();
  }
});
