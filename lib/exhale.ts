// lib/exhale.ts — honest "how much you keep" helpers for the Breathe design.
// Real data only: a dollar deal shows "$X off", a percent deal "X% off".
// Bundle / fixed-price deals ("2 for $60") have no savings figure, so they
// never become the "longest exhale" and never get a Save pill.

import { cityCenter, milesBetween } from "./cityProfiles";

export type ExDeal = {
  deal_id?: string;
  id?: string;
  name?: string | null;
  city?: string | null;
  slug?: string | null;
  listing_slug?: string | null;
  deal_title?: string | null;
  title?: string | null;
  discount_value?: number | null;
  discount_unit?: string | null;
  discount_type?: string | null;
  category?: string | null;
  lat?: number | null;
  lng?: number | null;
  verified_at?: string | null;
};

export type Amount = { big: string; unit: "off"; kind: "dollars" | "percent"; upTo: boolean; value: number };

export function amountOf(d: ExDeal): Amount | null {
  const v = Number(d?.discount_value);
  if (!Number.isFinite(v) || v <= 0) return null;
  const u = (d?.discount_unit || "").toLowerCase();
  const upTo = /\bup to\b/i.test(d?.deal_title || d?.title || "");
  if (u === "dollars" && d?.discount_type !== "fixed_price") {
    return { big: `$${Math.round(v)}`, unit: "off", kind: "dollars", upTo, value: v };
  }
  if ((u === "percent" || !u) && v <= 100) {
    return { big: `${Math.round(v)}%`, unit: "off", kind: "percent", upTo, value: v };
  }
  return null;
}

/** Text for the Save pill. "Up to" deals say so, so the pill never promises
 *  more than the store does. Falls back to an estimated dollar saving. */
export function saveLabel(d: ExDeal, estDollars?: number | null): string | null {
  const a = amountOf(d);
  if (a) return `Save ${a.upTo ? "up to " : ""}${a.big}`;
  if (estDollars != null) return `Save $${estDollars}`;
  return null;
}

/** Conditional deals (first-time, veterans, seniors, birthdays…) are real but
 *  not for everyone, so they never lead as "today's longest exhale". */
export function isConditional(d: ExDeal): boolean {
  return /\b(first[- ]?time|new (customer|patient)|veteran|military|senior|industry|birthday|student|medical (patient|card) only|\bup to\b)/i.test(
    d?.deal_title || ""
  );
}

/** Deals that only kick in when you buy several ("4+ Cresco flower", "buy 2",
 *  "when you buy 3 or more", "mix & match"). Real and listed everywhere, but
 *  they don't lead as the longest exhale: most people buy one thing. */
export function needsQuantity(d: ExDeal): boolean {
  const t = `${d?.deal_title || ""} ${d?.title || ""}`;
  return /(^|\s|\()\d+\s*\+|\bbuy\s+(\d+|two|three|four)\b|\b\d+\s*(or|and)\s*(more|up)\b|\bwhen you (buy|purchase)\b|\bmix\s*(&|and|n)\s*match\b|\bminimum\b|\bbulk\b|\bbogo\b|\bb\d+g\d+\b|\bbuy\s+one\b|\bget\s+(one|1)\s+(free|half)/i.test(t);
}

/** Strip scraper leftovers ("Shop Now ⭢ …") from a stored deal title. */
export function cleanDealTitle(t: string | null | undefined): string {
  return String(t || "").replace(/\s+Shop Now\b.*$/i, "").trim();
}

/**
 * A deal as one short line: the tag (what you get) and the words (what it's
 * on), never saying the price twice. Stores post "$25 Select 3.5g Flower -
 * Rooted & Yeti"; the line reads "$25" | "3.5g flower · Rooted & Yeti".
 * Real numbers only: the tag is the saving when we have one, else the set
 * price off the store's own title, else the store's wording with no tag.
 */
export function dealLineParts(d: ExDeal): { tag: string | null; text: string } {
  const title = cleanDealTitle(d.deal_title || d.title);
  const a = amountOf({ ...d, deal_title: title });
  let tag: string | null = a ? `${a.upTo ? "up to " : ""}${a.big} off` : null;
  let rest = title;

  // "3/$45 or $24 Ozone…", "2/$100 Select 14g…": a multi-buy price.
  const multi = rest.match(/^(\d+)\s*\/\s*\$(\d{1,4})(?:\.\d{2})?\s+(?:or\s+\$(\d{1,4})(?:\.\d{2})?\s+)?/i);
  // "$55 Select…", "$50ea Select…", "$6 Pre-Rolls": a set price.
  const each = rest.match(/^\$(\d{1,4})(?:\.\d{2})?\s*(?:ea|each)?\b\s*/i);
  // "30% Off Infused Shake", "$10 off carts": the saving, already in the tag.
  const off = rest.match(/^(?:up to\s+)?\$?\d+(?:\.\d+)?\s*%?\s*off\s+(?:on\s+|all\s+)?/i);

  if (a && off) {
    rest = rest.slice(off[0].length);
  } else if (!a && multi) {
    tag = `${multi[1]} for $${multi[2]}`;
    rest = rest.slice(multi[0].length) + (multi[3] ? ` · $${multi[3]} for one` : "");
  } else if (!a && each) {
    tag = `$${each[1]}`;
    rest = rest.slice(each[0].length);
  } else if (!a) {
    const v = Number(d.discount_value);
    if (d.discount_type === "fixed_price" && Number.isFinite(v) && v > 0) tag = `$${Math.round(v)}`;
    else {
      // "Get Two 14g Flower for $120": the price is in the middle; tag it, keep the words.
      const m = rest.match(/\$\s?(\d{1,4})(?:\.\d{2})?(?:\s*(?:ea|each))?\b/i);
      if (m) tag = `$${m[1]}`;
    }
  }

  rest = rest
    .replace(/^select\s+/i, "") // "Select 14g Flower" -> "14g Flower"; the brand list says which
    .replace(/\s+[-–—]\s+(?:select\s+)?/gi, " · ") // "Flower - Rooted & Yeti" -> "Flower · Rooted & Yeti"
    .replace(/^(\d+(?:\.\d+)?\s?g\s+(?:flower|pre-?rolls?|smalls|shake))\s+(?=[&A-Z])/i, "$1 · ") // "14g Flower &Shine…" -> "14g Flower · &Shine…"
    .replace(/^oz\b/i, "Ounce")
    .replace(/\s{2,}/g, " ")
    .trim();
  if (!rest) rest = title;
  return { tag, text: rest.charAt(0).toUpperCase() + rest.slice(1) };
}

/** The product part of a deal title, without the leading "30% off". */
export function productOf(d: ExDeal): string {
  const t = (d?.deal_title || "").trim();
  let s = t
    // "Saturday's | 40% Off Cresco Brands", "12 Days of Christmas: 35% off…": drop the promo label.
    .replace(/^[^|:]{2,40}?\s*(?:\||:\s)\s*(?=(?:up to\s+)?\$?\d+(?:\.\d+)?\s*%?\s*off\b)/i, "")
    .replace(/^select\s+/i, "")
    .replace(/^(up to\s+)?\$?\d+(\.\d+)?\s*%?\s*off\s*(on\s+)?/i, "")
    .replace(/\s+Shop Now.*$/i, "")
    .replace(/^select\s+/i, "")
    .trim();
  if (!s) s = /^select\b/i.test(t) ? "Select items" : t;
  // A bare word ("Products", "Select", "Everything") says nothing at the counter.
  if (/^(products?|items?|select|everything|storewide|sitewide)$/i.test(s)) s = "Most products in the store";
  // A bare brand ("Revolution", "Green Growth Group"): say it's the brand's line.
  else if (s.split(/\s+/).length === 1 && !/\d|brand|product|item|flower|pre-?roll|vape|cart|edible|gumm|chocolate|concentrate|wax|rosin|resin|shatter|badder|tincture|topical|drink|beverage|disposable|pod|ounce|eighth|\bmenu\b/i.test(s)) {
    s = `${s} products`;
  }
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function slugToName(s: string) {
  return s.split("-").filter(Boolean).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

export function storeName(d: ExDeal): string {
  const n = (d?.name || "").trim();
  const slug = d?.slug || d?.listing_slug || "";
  if (!n || n === slug || /^[a-z0-9-]+$/.test(n)) return slugToName(slug || "Central Illinois dispensary");
  return n.replace(/\s*\(.*?\)\s*$/, "").replace(/^nuera\b/i, "nuEra");
}

/** "Cloud 9 East Peoria" already says where; "Sunnyside" needs ", Champaign". */
export function storeWithCity(d: ExDeal): string {
  const n = storeName(d);
  const c = (d?.city || "").trim();
  if (!c || n.toLowerCase().includes(c.toLowerCase())) return n;
  return `${n}, ${c}`;
}

export function storeHref(d: ExDeal): string {
  return `/dispensary/${d.slug || d.listing_slug}`;
}

export function directionsHref(d: ExDeal): string {
  if (d.lat != null && d.lng != null) {
    return `https://www.google.com/maps/dir/?api=1&destination=${d.lat},${d.lng}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${storeName(d)} ${d.city || ""} IL`)}`;
}

// ---------------------------------------------------------------------------
// Near the visitor. The orb (and anything else that puts "the best deal" next
// to a location label) must agree with that label: biggest everyday saving at
// stores within ~25 miles of the visitor's chosen city; if none, widen step by
// step and say so. No city yet → the Central-IL-wide pick, labeled as such.
// Distances are straight-line, from the store's lat/lng when we have it, else
// its city center (lib/cityProfiles).

export type Origin = { city?: string | null; lat?: number | null; lng?: number | null };

/** Radii tried in order (miles). The first is "near"; the rest are widening. */
export const NEAR_STEPS = [25, 40, 60, 90] as const;

export type NearPick = {
  deal: ExDeal;
  /** Straight-line miles from the visitor, when known. */
  miles: number | null;
  /** near = within the first radius; widened = further out; region = no city chosen. */
  scope: "near" | "widened" | "region";
};

function originPoint(o: Origin | null | undefined): { lat: number; lng: number } | null {
  if (!o) return null;
  if (o.lat != null && o.lng != null && Number.isFinite(o.lat) && Number.isFinite(o.lng)) return { lat: o.lat, lng: o.lng };
  return cityCenter(o.city);
}

function dealPoint(d: ExDeal): { lat: number; lng: number } | null {
  if (d.lat != null && d.lng != null && Number.isFinite(Number(d.lat)) && Number.isFinite(Number(d.lng))) {
    return { lat: Number(d.lat), lng: Number(d.lng) };
  }
  return cityCenter(d.city);
}

/** Miles from the visitor to a deal's store, or null when either end is unknown. */
export function milesTo(d: ExDeal, origin: Origin | null | undefined): number | null {
  const a = originPoint(origin);
  const b = dealPoint(d);
  return a && b ? milesBetween(a, b) : null;
}

const everyday = (d: ExDeal) => !!amountOf(d) && !isConditional(d) && !needsQuantity(d);
const bigger = (a: ExDeal, b: ExDeal) => amountOf(b)!.value - amountOf(a)!.value;

/** Biggest everyday saving near the visitor, widening until something turns up. */
export function nearestExhale(deals: ExDeal[], origin: Origin | null | undefined): NearPick | null {
  const eligible = deals.filter(everyday);
  if (!eligible.length) return null;
  const here = originPoint(origin);
  if (!here) {
    const pick = [...eligible].sort(bigger)[0];
    return { deal: pick, miles: null, scope: "region" };
  }
  const withMiles = eligible.map((d) => ({ d, m: milesTo(d, origin) }));
  for (const [i, r] of NEAR_STEPS.entries()) {
    const inRange = withMiles.filter((x) => x.m != null && x.m <= r).sort((x, y) => bigger(x.d, y.d) || x.m! - y.m!);
    if (inRange.length) return { deal: inRange[0].d, miles: inRange[0].m, scope: i === 0 ? "near" : "widened" };
  }
  // Nothing within the widest step: the closest store with an everyday saving.
  const known = withMiles.filter((x) => x.m != null).sort((x, y) => x.m! - y.m! || bigger(x.d, y.d));
  if (known.length) return { deal: known[0].d, miles: known[0].m, scope: "widened" };
  return { deal: [...eligible].sort(bigger)[0], miles: null, scope: "widened" };
}

/** "3 mi", "70 mi". Whole miles; under a mile reads "under 1 mi". */
export function milesLabel(m: number | null): string | null {
  if (m == null || !Number.isFinite(m)) return null;
  return m < 1 ? "under 1 mi" : `${Math.round(m)} mi`;
}

/** The orb's subline for a pick. Always names the city or the distance. */
export function nearSubline(p: NearPick): string {
  const store = storeWithCity(p.deal);
  const cityOnce = p.deal.city && !store.toLowerCase().includes(p.deal.city.toLowerCase()) ? `, ${p.deal.city}` : "";
  const where = `${store}${cityOnce}`;
  const mi = milesLabel(p.miles);
  if (p.scope === "region") return `${productOf(p.deal)} at ${where} · across Central Illinois`;
  if (p.scope === "widened") {
    const a = amountOf(p.deal)!;
    return `Nearest big one: ${a.big} off at ${where}${mi ? ` · ${mi}` : ""}`;
  }
  return `${productOf(p.deal)} at ${where}${mi ? ` · ${mi}` : ""}`;
}

/** Biggest everyday saving, preferring the visitor's city. */
export function longestExhale(deals: ExDeal[], city?: string | null): ExDeal | null {
  const eligible = deals.filter((d) => amountOf(d) && !isConditional(d) && !needsQuantity(d));
  const rank = (a: ExDeal, b: ExDeal) => (amountOf(b)!.value - amountOf(a)!.value);
  if (city) {
    const local = eligible.filter((d) => (d.city || "").toLowerCase() === city.toLowerCase()).sort(rank);
    if (local.length) return local[0];
  }
  return eligible.sort(rank)[0] || null;
}

/** One deal per store, biggest everyday savings first. With a city or an
 *  Origin, stores within the first near radius (25 mi) come first. */
export function lowestList(deals: ExDeal[], n: number, city?: string | Origin | null, skipId?: string | null): ExDeal[] {
  const seen = new Set<string>();
  const out: ExDeal[] = [];
  const origin: Origin | null = typeof city === "string" ? { city } : city || null;
  const cityName = origin?.city || null;
  const hasPoint = !!originPoint(origin);
  const isLocal = (d: ExDeal) => {
    if (!origin) return 0;
    if (hasPoint) {
      const m = milesTo(d, origin);
      if (m != null) return m <= NEAR_STEPS[0] ? 1 : 0;
    }
    return cityName && (d.city || "").toLowerCase() === cityName.toLowerCase() ? 1 : 0;
  };
  const pool = deals
    .filter((d) => amountOf(d) && !isConditional(d))
    .sort((a, b) => {
      const la = isLocal(a);
      const lb = isLocal(b);
      if (la !== lb) return lb - la;
      // Buy-several deals sit below everyday savings.
      const qa = needsQuantity(a) ? 1 : 0;
      const qb = needsQuantity(b) ? 1 : 0;
      if (qa !== qb) return qa - qb;
      return amountOf(b)!.value - amountOf(a)!.value;
    });
  for (const d of pool) {
    const key = (d.slug || d.listing_slug || d.name || "").toLowerCase();
    const id = d.deal_id || d.id || "";
    if (seen.has(key) || (skipId && id === skipId)) continue;
    seen.add(key);
    out.push(d);
    if (out.length >= n) break;
  }
  return out;
}

/** With a real GPS point: the best everyday deal at each store, nearest store
 *  first. "Near you" means the store you can reach, not the biggest discount
 *  inside 25 miles (Dec 12 audit: the store a shopper stood at was missing). */
export function closestList(deals: ExDeal[], n: number, origin: Origin | null, skipId?: string | null): ExDeal[] {
  if (!origin || origin.lat == null || origin.lng == null) return lowestList(deals, n, origin, skipId);
  const best = new Map<string, { d: ExDeal; m: number }>();
  for (const d of deals) {
    if (!amountOf(d) || isConditional(d)) continue;
    const id = d.deal_id || d.id || "";
    if (skipId && id === skipId) continue;
    const m = milesTo(d, origin);
    if (m == null) continue;
    const key = (d.slug || d.listing_slug || d.name || "").toLowerCase();
    const cur = best.get(key);
    const better = !cur || (needsQuantity(cur.d) && !needsQuantity(d)) || (needsQuantity(cur.d) === needsQuantity(d) && amountOf(d)!.value > amountOf(cur.d)!.value);
    if (better) best.set(key, { d, m });
  }
  return [...best.values()].sort((a, b) => a.m - b.m).slice(0, n).map((x) => x.d);
}

// Gold Leaf voice (2026-11-11): short, plain, a little wry. No urgency.
export const EXHALE_LINES = [
  "Best bud for your buck$.",
  "Keep the difference.",
  "Seen on the store's own site.",
  "The math is done. That part's handled.",
];

/** Store descriptions are written once but deals change daily, so any
 *  sentence claiming a live deal count ("Four active deals are currently
 *  live…", "…the highest-active-deal dispensary…") goes stale. Drop those
 *  sentences; the live deal list on the page is the only source of truth. */
export function stripStaleDealClaims(text: string | null | undefined): string {
  const t = String(text || "");
  const sentences = t.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g) || [t];
  return sentences
    .filter((s) => !/\bactive[- ]deals?\b|\bdeals? (are|is) (currently )?live\b|\bcurrently live here\b/i.test(s))
    .join("")
    .trim();
}
