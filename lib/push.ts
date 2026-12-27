// lib/push.ts: phone notifications from the site (web push), server only.
// Table: push_subscriptions (sql/migrations/2026-12-27-push-subscriptions.sql),
// read and written with the service key only. No email or phone number is kept:
// just the browser's push address, its keys and the town picked.
import { CENTRAL_IL_CITIES } from "./constants/regions";

export type PushSub = { endpoint: string; keys: { p256dh: string; auth: string } };
export type PushRow = { id: string; endpoint: string; p256dh: string; auth: string; city: string | null; last_sent_on: string | null; last_deal_id: string | null; fail_count: number };

function service() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;
  return url && key ? { url, headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" } } : null;
}

/** A push subscription the browser sent, checked: https endpoint, sane key sizes. */
export function cleanSub(v: unknown): PushSub | null {
  const s = v as PushSub;
  if (!s || typeof s.endpoint !== "string" || !s.keys) return null;
  if (!/^https:\/\/[^\s]{10,900}$/.test(s.endpoint)) return null;
  const ok = (k: unknown, min: number, max: number) => typeof k === "string" && k.length >= min && k.length <= max && /^[A-Za-z0-9_\-=]+$/.test(k);
  if (!ok(s.keys.p256dh, 40, 200) || !ok(s.keys.auth, 10, 60)) return null;
  return { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } };
}

/** A Central Illinois town from our list, or null (then the send uses the whole region). */
export function cleanCity(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const c = v.trim().toLowerCase();
  const hit = CENTRAL_IL_CITIES.find((x) => x.name.toLowerCase() === c || x.slug === c);
  return hit ? hit.name : null;
}

export async function saveSub(sub: PushSub, city: string | null): Promise<boolean> {
  const s = service();
  if (!s) return false;
  const r = await fetch(`${s.url}/rest/v1/push_subscriptions?on_conflict=endpoint`, {
    method: "POST",
    headers: { ...s.headers, Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth, city, is_active: true, fail_count: 0 }),
    cache: "no-store",
  });
  return r.ok;
}

export async function dropSub(endpoint: string): Promise<boolean> {
  const s = service();
  if (!s) return false;
  const r = await fetch(`${s.url}/rest/v1/push_subscriptions?endpoint=eq.${encodeURIComponent(endpoint)}`, {
    method: "PATCH",
    headers: { ...s.headers, Prefer: "return=minimal" },
    body: JSON.stringify({ is_active: false }),
    cache: "no-store",
  });
  return r.ok;
}

export async function activeSubs(): Promise<{ rows: PushRow[]; error: string | null }> {
  const s = service();
  if (!s) return { rows: [], error: "no service key" };
  const r = await fetch(`${s.url}/rest/v1/push_subscriptions?select=id,endpoint,p256dh,auth,city,last_sent_on,last_deal_id,fail_count&is_active=eq.true&limit=5000`, { headers: s.headers, cache: "no-store" });
  if (!r.ok) return { rows: [], error: `read failed (${r.status})` };
  return { rows: (await r.json()) as PushRow[], error: null };
}

export async function markSent(ids: string[], day: string, dealId: string): Promise<void> {
  const s = service();
  if (!s || !ids.length) return;
  for (let i = 0; i < ids.length; i += 200) {
    await fetch(`${s.url}/rest/v1/push_subscriptions?id=in.(${ids.slice(i, i + 200).join(",")})`, {
      method: "PATCH", headers: { ...s.headers, Prefer: "return=minimal" }, body: JSON.stringify({ last_sent_on: day, last_deal_id: dealId, fail_count: 0 }), cache: "no-store",
    });
  }
}

/** Gone (404/410) = the phone turned it off: deactivate. Other failures count up; 5 in a row deactivates. */
export async function markFailed(row: PushRow, gone: boolean): Promise<void> {
  const s = service();
  if (!s) return;
  const fail = row.fail_count + 1;
  await fetch(`${s.url}/rest/v1/push_subscriptions?id=eq.${row.id}`, {
    method: "PATCH", headers: { ...s.headers, Prefer: "return=minimal" },
    body: JSON.stringify(gone || fail >= 5 ? { is_active: false, fail_count: fail } : { fail_count: fail }), cache: "no-store",
  });
}
