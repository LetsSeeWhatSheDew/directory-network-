// lib/weeklyNumber.ts: the one number to watch every Monday (Dec 27, 2026).
// Visitors (distinct browsers in the first-party events table), email alert
// subscribers and phone-alert subscribers: this week vs last week. Server only
// (service key); counts only, no addresses. Any read problem shows as null.
// Puff Price taps (Dec 29, 2026): budget buttons, hub links, "Check your Puff Price".
type Week = { visitors: number | null; emailNew: number | null; pushNew: number | null; puffBudget: number | null; puffWay: number | null; puffCheck: number | null };
export type WeeklyNumber = { thisWeek: Week; lastWeek: Week; emailActive: number | null; pushActive: number | null };

function service() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;
  return url && key ? { url, headers: { apikey: key, Authorization: `Bearer ${key}` } } : null;
}

async function count(path: string): Promise<number | null> {
  const s = service();
  if (!s) return null;
  try {
    const r = await fetch(`${s.url}/rest/v1/${path}`, { headers: { ...s.headers, Prefer: "count=exact", Range: "0-0" }, cache: "no-store" });
    const m = (r.headers.get("content-range") || "").match(/\/(\d+)$/);
    return r.ok && m ? Number(m[1]) : null;
  } catch {
    return null;
  }
}

async function visitors(from: string, to: string): Promise<number | null> {
  const s = service();
  if (!s) return null;
  const vids = new Set<string>();
  try {
    for (let off = 0; off < 50000; off += 1000) {
      const r = await fetch(`${s.url}/rest/v1/events?select=metadata&project_tag=eq.green&created_at=gte.${from}&created_at=lt.${to}&limit=1000&offset=${off}`, { headers: s.headers, cache: "no-store" });
      if (!r.ok) return null;
      const rows = (await r.json()) as { metadata?: { vid?: string } }[];
      for (const e of rows) if (e.metadata?.vid) vids.add(e.metadata.vid);
      if (rows.length < 1000) break;
    }
    return vids.size;
  } catch {
    return null;
  }
}

export async function getWeeklyNumber(now = new Date()): Promise<WeeklyNumber> {
  const d = (days: number) => new Date(now.getTime() - days * 864e5).toISOString();
  const taps = (type: string, from: string, to: string) => count(`events?select=event_type&project_tag=eq.green&event_type=eq.${type}&created_at=gte.${from}&created_at=lt.${to}`);
  const nowIso = now.toISOString();
  const [b1, b0, w1, w0, c1, c0] = await Promise.all([
    taps("puff_budget", d(7), nowIso), taps("puff_budget", d(14), d(7)),
    taps("puff_way", d(7), nowIso), taps("puff_way", d(14), d(7)),
    taps("puff_check", d(7), nowIso), taps("puff_check", d(14), d(7)),
  ]);
  const [v1, v0, e1, e0, p1, p0, emailActive, pushActive] = await Promise.all([
    visitors(d(7), now.toISOString()),
    visitors(d(14), d(7)),
    count(`deal_alerts?select=id&is_active=eq.true&created_at=gte.${d(7)}`),
    count(`deal_alerts?select=id&is_active=eq.true&created_at=gte.${d(14)}&created_at=lt.${d(7)}`),
    count(`push_subscriptions?select=id&is_active=eq.true&created_at=gte.${d(7)}`),
    count(`push_subscriptions?select=id&is_active=eq.true&created_at=gte.${d(14)}&created_at=lt.${d(7)}`),
    count("deal_alerts?select=id&is_active=eq.true"),
    count("push_subscriptions?select=id&is_active=eq.true"),
  ]);
  return {
    thisWeek: { visitors: v1, emailNew: e1, pushNew: p1, puffBudget: b1, puffWay: w1, puffCheck: c1 },
    lastWeek: { visitors: v0, emailNew: e0, pushNew: p0, puffBudget: b0, puffWay: w0, puffCheck: c0 },
    emailActive,
    pushActive,
  };
}
