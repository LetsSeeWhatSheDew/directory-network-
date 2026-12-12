// lib/storeLink.ts — private links for a store's report pages
// (/for-dispensaries/[slug] and its market report).
//
// A link carries ?k=<sig>[&e=<expiry>]: sig is an HMAC-SHA256 (base64url) of
// the slug and the optional expiry (unix seconds), keyed with the server-only
// STORE_LINK_SECRET. Anyone with the link can open that one store's pages;
// nobody can make a link for another store without the secret. Rotating
// STORE_LINK_SECRET kills every link handed out so far.
//
// Fails closed: with no secret (or one under 16 characters) nothing verifies.
// Web Crypto only, so it runs in Node routes, server components and the edge.

export const STORE_LINK_MIN_SECRET = 16;

export type StoreLinkResult = "ok" | "no_secret" | "missing" | "bad" | "expired";

function secretFrom(explicit?: string): string | null {
  const s = explicit ?? process.env.STORE_LINK_SECRET ?? "";
  return s.length >= STORE_LINK_MIN_SECRET ? s : null;
}

/** True when STORE_LINK_SECRET is set (and long enough) on this deployment. */
export function storeLinksConfigured(): boolean {
  return secretFrom() !== null;
}

function b64url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmac(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return b64url(new Uint8Array(sig));
}

const message = (slug: string, exp: number | null) => `puffprice-store-link:v1:${slug}:${exp ?? ""}`;

/** Constant-time compare. */
function same(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0 && a.length > 0;
}

export type StoreLinkParams = { k: string; e?: string };

/**
 * Sign a link for `slug`. `expiresAt` (Date or unix seconds) is optional; no
 * expiry means the link works until the secret changes. Returns null when no
 * secret is configured.
 */
export async function signStoreLink(
  slug: string,
  opts: { expiresAt?: Date | number | null; secret?: string } = {}
): Promise<StoreLinkParams | null> {
  const secret = secretFrom(opts.secret);
  if (!secret) return null;
  const exp =
    opts.expiresAt == null ? null : Math.floor(opts.expiresAt instanceof Date ? opts.expiresAt.getTime() / 1000 : opts.expiresAt);
  const k = await hmac(secret, message(slug, exp));
  return exp == null ? { k } : { k, e: String(exp) };
}

/** Check ?k / ?e for `slug`. Anything but "ok" must not show the data. */
export async function verifyStoreLink(
  slug: string,
  k: unknown,
  e: unknown,
  opts: { secret?: string; now?: Date } = {}
): Promise<StoreLinkResult> {
  const secret = secretFrom(opts.secret);
  if (!secret) return "no_secret";
  if (typeof k !== "string" || !k) return "missing";
  let exp: number | null = null;
  if (e != null && e !== "") {
    if (typeof e !== "string" || !/^\d{1,12}$/.test(e)) return "bad";
    exp = Number(e);
  }
  const expected = await hmac(secret, message(slug, exp));
  if (!same(k, expected)) return "bad";
  const now = Math.floor((opts.now ?? new Date()).getTime() / 1000);
  if (exp != null && now >= exp) return "expired";
  return "ok";
}

/** Query string (with leading "?") for a signed link. */
export function storeLinkQuery(p: StoreLinkParams): string {
  const q = new URLSearchParams({ k: p.k });
  if (p.e) q.set("e", p.e);
  return `?${q.toString()}`;
}

/**
 * Full private report URL for `slug` (server-only callers: admin pages).
 * `days` > 0 adds an expiry that many days out. Null when no secret is set.
 */
export async function storeReportUrl(
  slug: string,
  opts: { days?: number | null; origin?: string; now?: Date } = {}
): Promise<string | null> {
  const days = opts.days && opts.days > 0 ? opts.days : null;
  const expiresAt = days ? new Date((opts.now ?? new Date()).getTime() + days * 86400000) : null;
  const p = await signStoreLink(slug, { expiresAt });
  if (!p) return null;
  return `${opts.origin ?? "https://www.puffprice.com"}/for-dispensaries/${encodeURIComponent(slug)}${storeLinkQuery(p)}`;
}

/** First value of a Next.js searchParams entry. */
export function firstParam(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}
