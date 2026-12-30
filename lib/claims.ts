// lib/claims.ts — reading the listing_claims queue for /admin/claims.
// Server-only (service key). /api/claim writes the rows (status 'pending').

export const CLAIM_STATUSES = ["pending", "contacted", "approved", "rejected"] as const;
export type ClaimStatus = (typeof CLAIM_STATUSES)[number];

/** The sentinel slug GenericClaimForm sends when the store isn't picked from a list. */
export const GENERIC_CLAIM_SLUG = "_generic_unclaimed_";

export type Claim = {
  id: string;
  listing_slug: string;
  claimant_name: string | null;
  claimant_role: string | null;
  claimant_email: string | null;
  claimant_phone: string | null;
  verification_method: string | null;
  message: string | null;
  status: string | null;
  created_at: string;
};

export type ClaimStore = { slug: string; name: string; city: string | null };

function service() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;
  return url && key ? { url, headers: { apikey: key, Authorization: `Bearer ${key}` } } : null;
}

/** Newest first. `error` is set when the table can't be read (so the page can say so). */
export async function getClaims(limit = 500): Promise<{ claims: Claim[]; error: string | null }> {
  const s = service();
  if (!s) return { claims: [], error: "Supabase service key isn't configured." };
  try {
    const r = await fetch(`${s.url}/rest/v1/listing_claims?select=*&order=created_at.desc&limit=${limit}`, { headers: s.headers, cache: "no-store" });
    if (!r.ok) return { claims: [], error: `listing_claims read failed (${r.status})` };
    const rows = await r.json();
    return { claims: Array.isArray(rows) ? rows : [], error: null };
  } catch {
    return { claims: [], error: "listing_claims read failed (network)" };
  }
}

/** PuffPrice listings for the claimed slugs (project_tag='green' only). */
export async function getClaimStores(slugs: string[]): Promise<Map<string, ClaimStore>> {
  const out = new Map<string, ClaimStore>();
  const s = service();
  const want = [...new Set(slugs)].filter((x) => /^[a-z0-9-]{1,120}$/.test(x));
  if (!s || want.length === 0) return out;
  try {
    const r = await fetch(
      `${s.url}/rest/v1/master_listings?select=slug,name,city&project_tag=eq.green&slug=in.(${want.map(encodeURIComponent).join(",")})`,
      { headers: s.headers, cache: "no-store" }
    );
    const rows = r.ok ? ((await r.json()) as ClaimStore[]) : [];
    for (const row of rows) out.set(row.slug, row);
  } catch {
    /* names are a nicety; the page falls back to the slug */
  }
  return out;
}

/** Store-verified badge (Dec 27, 2026): true when Matthew approved this store's
 *  claim in /admin/claims. Only the yes/no leaves the server (no claimant
 *  details). Cached an hour; any read problem means no badge, never a false one. */
export async function isStoreVerified(slug: string): Promise<boolean> {
  const s = service();
  if (!s || !/^[a-z0-9-]{1,120}$/.test(slug)) return false;
  try {
    const r = await fetch(
      `${s.url}/rest/v1/listing_claims?select=listing_slug&listing_slug=eq.${encodeURIComponent(slug)}&status=eq.approved&limit=1`,
      { headers: s.headers, next: { revalidate: 3600, tags: ["claims"] } },
    );
    if (!r.ok) return false;
    const rows = await r.json();
    return Array.isArray(rows) && rows.length > 0;
  } catch {
    return false;
  }
}
