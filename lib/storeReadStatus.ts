// lib/storeReadStatus.ts — can our deal reader read this store's site?
//
// A store page with no deals has two very different stories: "we read the
// site and nothing is posted" and "we couldn't read the site at all". The
// second must not say "no deal today" — we don't know that.
//
// Source of truth: scraper_runs.dispensary_results, newest check that reached
// the store (lib/scraperText.ts noDealsReasonBySlug, same rule /status uses).
// Fallback when the check log isn't readable (no service key) or has no
// recent entry for the store: KNOWN_BLOCKED_SLUGS below.
import { noDealsReasonBySlug } from "./scraperText";
import type { ScraperRun } from "./scraperRuns";

/**
 * Stores whose deal pages block our reader (Cloudflare in front of the three
 * Bloom stores, formerly RISE/AYR/Revolution branding). Every check since
 * Nov 2026 has failed for them. Remove a slug once the log shows clean reads.
 */
export const KNOWN_BLOCKED_SLUGS: ReadonlySet<string> = new Set([
  "beyond-hello-peoria",
  "revolution-dispensary-normal",
  "ayr-wellness-normal",
]);

/** A check older than this says nothing about today. */
const FRESH_MS = 48 * 3600_000;
const CLEAN = "read fine, nothing posted";

/** true = the latest check couldn't read the store's site. */
export function storeUnreadable(slug: string, runs: ScraperRun[] | null, now = Date.now()): boolean {
  if (runs) {
    const latest = noDealsReasonBySlug(runs).get(slug);
    if (latest && now - +new Date(latest.at) <= FRESH_MS) return latest.reason !== CLEAN;
  }
  return KNOWN_BLOCKED_SLUGS.has(slug);
}

/**
 * For a store with no deals: "unread" when the latest check couldn't read its
 * site, "none" only when a check in the last 48h read it cleanly and found
 * nothing, null when we can't say either way.
 */
export function noDealsState(slug: string, runs: ScraperRun[] | null, now = Date.now()): "unread" | "none" | null {
  if (storeUnreadable(slug, runs, now)) return "unread";
  const latest = runs ? noDealsReasonBySlug(runs).get(slug) : null;
  return latest && now - +new Date(latest.at) <= FRESH_MS && latest.reason === CLEAN ? "none" : null;
}
