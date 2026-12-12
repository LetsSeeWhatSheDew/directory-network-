// lib/stars.ts — "My stores": up to 5 stores a shopper stars, no account.
// Kept in the pp_stars cookie (comma-separated slugs) so the server can put
// those stores first on the home page. Nothing is sent anywhere else.

export const STARS_COOKIE = "pp_stars";
export const MAX_STARS = 5;

const SLUG = /^[a-z0-9-]{2,80}$/;

/** Parse a raw cookie value into a clean, de-duplicated slug list. */
export function parseStars(raw: string | null | undefined): string[] {
  if (!raw) return [];
  let v = raw;
  try {
    v = decodeURIComponent(raw);
  } catch {}
  const out: string[] = [];
  for (const s of v.split(",")) {
    const slug = s.trim().toLowerCase();
    if (SLUG.test(slug) && !out.includes(slug)) out.push(slug);
    if (out.length >= MAX_STARS) break;
  }
  return out;
}

/** Add or remove a slug; newest star first, capped at MAX_STARS. */
export function toggleStar(list: string[], slug: string): string[] {
  if (list.includes(slug)) return list.filter((s) => s !== slug);
  return [slug, ...list].slice(0, MAX_STARS);
}

/** Server side: the visitor's starred slugs. */
export async function getStarredSlugs(): Promise<string[]> {
  try {
    const { cookies } = await import("next/headers");
    return parseStars((await cookies()).get(STARS_COOKIE)?.value);
  } catch {
    return [];
  }
}
