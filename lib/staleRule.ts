// lib/staleRule.ts: when the nightly job (app/api/cron/mark-stale-deals) may retire a deal.
// Rule (CLAUDE.md, April 2026): 7 days without being seen on the store's own site -> off.
// Dec 29, 2026: the job had used "created more than 30 days ago" and ignored sightings,
// which retired ~180 deals the menu reader re-confirmed that evening (276 -> 94 live).
export const STALE_AGE_DAYS = 7;

/** A deal with no end date comes off only when it is older than this AND not seen since. */
export function staleCutoffIso(now: Date, days = STALE_AGE_DAYS): string {
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString();
}

/** Pure form of the rule, for tests and any caller holding rows already. */
export function isStale(d: { expires_at: string | null; created_at: string | null; verified_at: string | null }, now: Date, days = STALE_AGE_DAYS): boolean {
  if (d.expires_at) return false; // dated deals end on their date (the "expired" step)
  const cut = staleCutoffIso(now, days);
  if (!d.created_at || d.created_at >= cut) return false;
  return !d.verified_at || d.verified_at < cut;
}
