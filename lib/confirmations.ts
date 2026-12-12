// lib/confirmations.ts (server-only)
// "✓ 3 people confirmed this today" and "2 people said this was off today":
// Yes / No answers from the deal feedback widget (public.deal_reports) in the
// last 24h, tallied by lib/dealFeedback.ts. deal_reports is insert-only for
// anon, so this reads with the service key on the server. Fail-soft: returns
// an empty map on any error.

import "server-only";
import { tallyFeedback, type DealFeedback } from "./dealFeedback";
import { YES_REASONS, NO_REASONS } from "./dealAccuracy";

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hnbjufmtmrhexmdrfubw.supabase.co";

/** Yes / No answers per deal in the last 24 hours. */
export async function getFeedbackToday(dealIds: string[]): Promise<Record<string, DealFeedback>> {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;
  const ids = dealIds.filter((id) => /^[0-9a-f-]{36}$/i.test(id));
  if (!key || ids.length === 0) return {};
  try {
    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const reasons = [...YES_REASONS, ...NO_REASONS].join(",");
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/deal_reports?select=deal_id,reason&project_tag=eq.green&reason=in.(${reasons})&created_at=gte.${since}&deal_id=in.(${ids.join(",")})`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` }, next: { revalidate: 300, tags: ["feedback"] } }
    );
    if (!res.ok) return {};
    const rows: Array<{ deal_id: string | null; reason: string | null }> = await res.json();
    return Array.isArray(rows) ? tallyFeedback(rows) : {};
  } catch {
    return {};
  }
}

/** Yes answers per deal in the last 24 hours. */
export async function getConfirmationsToday(dealIds: string[]): Promise<Record<string, number>> {
  const fb = await getFeedbackToday(dealIds);
  const out: Record<string, number> = {};
  for (const [id, t] of Object.entries(fb)) if (t.yes > 0) out[id] = t.yes;
  return out;
}
