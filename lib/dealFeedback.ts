// lib/dealFeedback.ts — pure tally of today's "Was this deal right?" answers
// per deal (rows from public.deal_reports). Yes = 'confirmed'; No = the same
// reasons the accuracy score counts (lib/dealAccuracy.ts NO_REASONS).
// "Something else" notes and page-level reports are left out: they don't say
// the deal itself was wrong.

import { YES_REASONS, NO_REASONS } from "./dealAccuracy";

export type DealFeedback = { yes: number; no: number };

export function tallyFeedback(rows: Array<{ deal_id: string | null; reason: string | null }>): Record<string, DealFeedback> {
  const out: Record<string, DealFeedback> = {};
  for (const r of rows) {
    if (!r.deal_id) continue;
    const reason = String(r.reason || "");
    const yes = (YES_REASONS as readonly string[]).includes(reason);
    const no = (NO_REASONS as readonly string[]).includes(reason);
    if (!yes && !no) continue;
    const t = out[r.deal_id] || (out[r.deal_id] = { yes: 0, no: 0 });
    if (yes) t.yes++;
    else t.no++;
  }
  return out;
}

/** Sum of "No" answers across a set of deals (a store's, say). */
export function totalNo(fb: Record<string, DealFeedback>, ids: string[]): number {
  return ids.reduce((n, id) => n + (fb[id]?.no || 0), 0);
}
