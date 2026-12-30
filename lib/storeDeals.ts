// lib/storeDeals.ts — deals a store posts itself (for stores we can't read,
// e.g. the RISE/Bloom stores behind Cloudflare).
//
// One review queue: every store-submitted deal, from either form
// (/deals/submit → /api/deals/submit, /dispensary/submit-deal →
// /api/dispensary/submit-deal), lands in `deal_submissions` and nothing goes
// on the site until an admin approves it at /admin/submissions. Approval
// copies it into `deals` with source='store_submitted', so it's always clear
// the store told us this rather than us reading it on their site.
//
// No secrets here: inserts use the public anon key (anon may INSERT into
// deal_submissions, never read it); the approve route passes its own
// service-key headers in.

import { cleanLine, cleanText, isSlug, boundedNumber, isoDateOrNull, normalizeEmail } from "./validation";

/** deals.source for an approved store submission. deals.source has no check constraint (read 2026-12-12). */
export const STORE_SUBMITTED_SOURCE = "store_submitted";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hnbjufmtmrhexmdrfubw.supabase.co";
const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhuYmp1Zm10bXJoZXhtZHJmdWJ3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ3NzQ3MTksImV4cCI6MjA4MDM1MDcxOX0.-HzY9AayfTnAKAEwKNovWgFCxdYJkwEPptzR7DHj300";

/** Row shape for deal_submissions (columns read from the live table 2026-12-12). */
export type DealSubmissionRow = {
  dispensary_slug: string | null;
  dispensary_name_freetext: string | null;
  dispensary_city_freetext: string | null;
  submitter_email: string;
  submitter_role: string;
  deal_title: string;
  deal_description: string | null;
  category: string;
  strain_or_product?: string | null;
  brand?: string | null;
  weight_grams: number | null;
  mg_thc: number | null;
  count: number | null;
  regular_price_usd: number | null;
  sale_price_usd: number | null;
  start_date?: string | null;
  end_date: string | null;
  is_recurring: boolean;
  recurring_days: string[] | null;
  source_url: string | null;
  notes: string | null;
  submitter_ip?: null;
  submitter_user_agent?: null;
};

/** Insert one row into the review queue. Never touches `deals`. */
export async function insertDealSubmission(row: DealSubmissionRow): Promise<{ ok: true } | { ok: false; status: number; detail: string }> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/deal_submissions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        // anon has no SELECT on deal_submissions, so RETURNING would fail RLS.
        Prefer: "return=minimal",
      },
      // No IP address and no user agent: the privacy policy says we don't keep them.
      body: JSON.stringify({ ...row, submitter_ip: null, submitter_user_agent: null }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) return { ok: true };
    return { ok: false, status: res.status, detail: (await res.text().catch(() => "")).slice(0, 200) };
  } catch (e) {
    return { ok: false, status: 0, detail: (e as Error).message };
  }
}

// ── /dispensary/submit-deal form → deal_submissions row ──────────────────

const FORM_CATEGORY: Record<string, string> = {
  flower: "flower",
  edibles: "edibles",
  vapes: "vape",
  concentrate: "concentrate",
  "pre-roll": "pre-roll",
  accessory: "accessories",
  other: "all",
};
const DISCOUNT_TYPES = new Set(["percent", "flat", "bogo", "price_drop"]);
const DAY_TOKENS: Record<string, string> = {
  mon: "mon", monday: "mon", tue: "tue", tues: "tue", tuesday: "tue", wed: "wed", wednesday: "wed",
  thu: "thu", thur: "thu", thurs: "thu", thursday: "thu", fri: "fri", friday: "fri",
  sat: "sat", saturday: "sat", sun: "sun", sunday: "sun",
};

/** "3.5g", "1/8 oz", "100mg", "2 pack" → the size columns deal_submissions needs (one of them must be set). */
export function parseSize(unit: string | null): { weight_grams: number | null; mg_thc: number | null; count: number | null } {
  const u = (unit || "").toLowerCase();
  const none = { weight_grams: null, mg_thc: null, count: null };
  let m = u.match(/(\d+(?:\.\d+)?)\s*mg\b/);
  if (m) return { ...none, mg_thc: Number(m[1]) };
  m = u.match(/(\d+(?:\.\d+)?)\s*(?:g|grams?)\b/);
  if (m) return { ...none, weight_grams: Number(m[1]) };
  m = u.match(/(\d+)\s*\/\s*(\d+)\s*(?:oz|ounce)/);
  if (m && Number(m[2]) > 0) return { ...none, weight_grams: Math.round((28 * Number(m[1])) / Number(m[2]) * 100) / 100 };
  m = u.match(/(\d+(?:\.\d+)?)\s*(?:oz|ounces?)\b/);
  if (m) return { ...none, weight_grams: Math.round(28 * Number(m[1]) * 100) / 100 };
  m = u.match(/(\d+)\s*(?:pack|pk|ct|count|pieces?|pcs?|x)\b/);
  if (m) return { ...none, count: Number(m[1]) };
  return none;
}

export function parseDays(v: unknown): string[] | null {
  const parts = Array.isArray(v) ? v : typeof v === "string" ? v.split(/[\s,/&+]+/) : [];
  const out = new Set<string>();
  for (const p of parts) if (typeof p === "string" && DAY_TOKENS[p.trim().toLowerCase()]) out.add(DAY_TOKENS[p.trim().toLowerCase()]);
  return out.size ? [...out] : null;
}

// The form's discount has no column in deal_submissions, so it rides in
// `notes` as one machine-readable line that approval turns back into the
// deals discount columns.
const DISCOUNT_LINE = /^discount: (percent|flat|bogo|price_drop)(?: (\d+(?:\.\d+)?))?$/m;

export function discountNote(type: string | null, value: number | null): string | null {
  if (!type || !DISCOUNT_TYPES.has(type)) return null;
  return value != null ? `discount: ${type} ${value}` : `discount: ${type}`;
}

export function parseDiscountNote(notes: string | null | undefined): {
  discount_type: string;
  discount_unit: string | null;
  discount_value: number | null;
  discount_pct: number | null;
} | null {
  const m = (notes || "").match(DISCOUNT_LINE);
  if (!m) return null;
  const value = m[2] != null ? Number(m[2]) : null;
  if (m[1] === "percent" && value != null && value > 0 && value <= 100) {
    return { discount_type: "percentage", discount_unit: "percent", discount_value: value, discount_pct: Math.round(value) };
  }
  if (m[1] === "flat" && value != null && value > 0) {
    return { discount_type: "flat", discount_unit: "dollars", discount_value: value, discount_pct: null };
  }
  return { discount_type: "other", discount_unit: null, discount_value: null, discount_pct: null };
}

/**
 * Validate and map the /dispensary/submit-deal form body to a review-queue
 * row. Returns an error message for the user when required fields are missing.
 */
export function fromDispensaryForm(body: Record<string, unknown>): { ok: true; row: DealSubmissionRow } | { ok: false; error: string } {
  const dispensaryName = cleanLine(body.dispensary_name, 120);
  const email = normalizeEmail(body.contact_email);
  const title = cleanLine(body.deal_title, 120);
  const formCategory = typeof body.category === "string" ? body.category : "";
  const category = FORM_CATEGORY[formCategory];
  if (!dispensaryName || !email || !title || !category) return { ok: false, error: "Missing required fields." };

  const slugIn = typeof body.listing_slug === "string" ? body.listing_slug.trim().toLowerCase() : "";
  const slug = isSlug(slugIn) ? slugIn : null;
  const unit = cleanLine(body.unit, 40);
  let size = parseSize(unit);
  const sizeGuessed = size.weight_grams == null && size.mg_thc == null && size.count == null;
  // deal_submissions requires one size column. A deal with no size (e.g. "20% off
  // all flower") is stored as one item and the note says so.
  if (sizeGuessed) size = { weight_grams: null, mg_thc: null, count: 1 };

  const discountType = typeof body.discount_type === "string" && DISCOUNT_TYPES.has(body.discount_type) ? body.discount_type : null;
  const discountValue = boundedNumber(body.discount_value, 0, 10000);
  const days = body.is_recurring === true ? parseDays(body.recurring_days) : null;
  const sourceUrl = cleanLine(body.source_url, 500);
  const expires = isoDateOrNull(body.expires_at);

  const notes = [
    "via /dispensary/submit-deal",
    discountNote(discountType, discountValue),
    unit ? `unit: ${unit}` : null,
    sizeGuessed ? "size: none given (stored as 1 item)" : null,
  ]
    .filter(Boolean)
    .join("\n");

  return {
    ok: true,
    row: {
      dispensary_slug: slug,
      dispensary_name_freetext: slug ? null : dispensaryName,
      dispensary_city_freetext: slug ? null : cleanLine(body.city, 60),
      submitter_email: email,
      submitter_role: "other",
      deal_title: title,
      deal_description: cleanText(body.deal_description, 500),
      category,
      ...size,
      regular_price_usd: boundedNumber(body.original_price, 0, 10000),
      sale_price_usd: boundedNumber(body.sale_price, 0, 10000),
      end_date: expires ? expires.slice(0, 10) : null,
      is_recurring: !!days,
      recurring_days: days,
      source_url: sourceUrl && /^https?:\/\/\S+$/i.test(sourceUrl) ? sourceUrl : null,
      notes,
    },
  };
}

// ── the store's own page (Matthew, Dec 29, 2026: "A posted deal shows only
// after the store's own site shows it too") ─────────────────────────────

const MARKETPLACES = /(^|\.)(leafly\.com|weedmaps\.com|dutchie\.com|iheartjane\.com|jane\.com|eaze\.com|allbud\.com|google\.com|facebook\.com|instagram\.com)$/i;

function hostOf(u: string | null | undefined): string | null {
  try {
    const h = new URL(String(u || "").trim()).hostname.toLowerCase();
    return h || null;
  } catch {
    return null;
  }
}

/** The domain a store owns: its website's host without "www.", cut to its
 *  last two labels (shop.aromahillcannabis.com -> aromahillcannabis.com). */
export function ownDomain(website: string | null | undefined): string | null {
  const h = hostOf(website);
  if (!h || MARKETPLACES.test(h)) return null;
  const parts = h.replace(/^www\./, "").split(".");
  return parts.length >= 2 ? parts.slice(-2).join(".") : null;
}

/** A store-posted deal may go live only with a link to it on the store's own
 *  website (its domain or a subdomain of it). Marketplaces, social pages and
 *  any other site are refused. `sites` = the store's website on file
 *  (master_listings.website; there is no menu_url column, read 2026-12-29). */
export function storeSiteProof(sourceUrl: string | null | undefined, sites: Array<string | null | undefined>):
  { ok: true; domain: string } | { ok: false; why: string } {
  if (!sourceUrl || !/^https?:\/\/\S+$/i.test(String(sourceUrl).trim())) {
    return { ok: false, why: "No link to this deal on the store's own website. A posted deal goes live only once the store's site shows it." };
  }
  const h = hostOf(sourceUrl);
  if (!h) return { ok: false, why: "That link doesn't open as a web address." };
  if (MARKETPLACES.test(h)) return { ok: false, why: `${h} isn't the store's own website (marketplaces and social pages don't count).` };
  const domains = [...new Set(sites.map(ownDomain).filter((d): d is string => !!d))];
  if (domains.length === 0) return { ok: false, why: "We have no website on file for this store, so we can't tell its own pages apart. Add its website first." };
  const hit = domains.find((d) => h === d || h.endsWith(`.${d}`));
  return hit ? { ok: true, domain: hit } : { ok: false, why: `${h} isn't the store's own website (${domains.join(" or ")}).` };
}

// ── approval: deal_submissions row → deals row ───────────────────────────

const DEAL_CATEGORY: Record<string, string | null> = {
  flower: "flower",
  "pre-roll": "flower",
  vape: "vapes",
  concentrate: "concentrate",
  edibles: "edibles",
};

/** The `deals` row an approved submission becomes. Always project_tag='green'. */
export function submissionToDeal(s: Record<string, unknown>, now: Date = new Date()): Record<string, unknown> {
  const str = (v: unknown) => (typeof v === "string" && v ? v : null);
  const num = (v: unknown) => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
  const nowIso = now.toISOString();
  const discount = parseDiscountNote(str(s.notes));
  const recurring = s.is_recurring === true;
  const days = recurring ? parseDays(s.recurring_days) : null;
  const end = str(s.end_date);
  return {
    listing_slug: str(s.dispensary_slug),
    title: str(s.deal_title),
    description: str(s.deal_description),
    category: DEAL_CATEGORY[String(s.category)] ?? null,
    brand: str(s.brand),
    weight_grams: num(s.weight_grams),
    mg_thc: num(s.mg_thc),
    count: num(s.count),
    original_price: num(s.regular_price_usd),
    sale_price: num(s.sale_price_usd),
    price_per_gram: num(s.price_per_gram_computed),
    discount_type: discount?.discount_type ?? "other",
    discount_unit: discount?.discount_unit ?? null,
    discount_value: discount?.discount_value ?? null,
    discount_pct: discount?.discount_pct ?? null,
    starts_at: str(s.start_date) ? `${s.start_date}T00:00:00-06:00` : null,
    // An end date means "through that day" in Central Time.
    expires_at: end ? `${end}T23:59:59-06:00` : null,
    is_recurring: recurring,
    recurring_days: days,
    source: STORE_SUBMITTED_SOURCE,
    source_url: str(s.source_url),
    is_active: true,
    verified_at: nowIso,
    verified_by: "store_submitted",
    status_reason: null,
    project_tag: "green",
  };
}
