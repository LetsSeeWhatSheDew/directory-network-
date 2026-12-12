// A store we couldn't read must not be told "no deal today".
import { test } from "node:test";
import assert from "node:assert/strict";
import { storeUnreadable } from "../../lib/storeReadStatus";
import type { ScraperRun, StoreResult } from "../../lib/scraperRuns";

const NOW = Date.parse("2026-12-12T16:00:00Z");
const h = (hrs: number) => new Date(NOW - hrs * 3600000).toISOString();
const res = (slug: string, status: string, error_message: string | null = null): StoreResult =>
  ({ slug, status, error_message, platform: null, deals_added: 0, deals_updated: 0, deals_deactivated: 0 });
const run = (hoursAgo: number, results: StoreResult[]): ScraperRun => ({
  id: String(hoursAgo), trigger: "manual", status: "partial", started_at: h(hoursAgo + 0.2), finished_at: h(hoursAgo),
  dispensary_results: results, total_deals_added: 0, total_deals_updated: 0,
  total_deals_deactivated: 0, duration_ms: null, error_summary: null,
});

test("failed latest read means unreadable; clean read means readable", () => {
  const runs = [run(1, [res("cloud-9-east-peoria", "success"), res("trinity", "failed", "failed_read: 0 of 2 pages loaded")])];
  assert.equal(storeUnreadable("cloud-9-east-peoria", runs, NOW), false);
  assert.equal(storeUnreadable("trinity", runs, NOW), true);
});

test("a clean read clears even a known-blocked store", () => {
  assert.equal(storeUnreadable("beyond-hello-peoria", [run(2, [res("beyond-hello-peoria", "success")])], NOW), false);
});

test("no log or a stale log falls back to the known-blocked list", () => {
  assert.equal(storeUnreadable("ayr-wellness-normal", null, NOW), true);
  assert.equal(storeUnreadable("cloud-9-east-peoria", null, NOW), false);
  assert.equal(storeUnreadable("revolution-dispensary-normal", [run(100, [res("revolution-dispensary-normal", "success")])], NOW), true);
});
