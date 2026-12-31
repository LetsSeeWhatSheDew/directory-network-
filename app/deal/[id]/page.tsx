// app/deal/[id]/page.tsx
// Individual deal page. Target queries: "[deal title] at [dispensary]",
// "[dispensary] 20% off", etc. Each card in the product has a
// "Details →" link pointing here. The primary CTA goes external —
// to the dispensary's website (with utm_source=puffprice) when one
// is on file, or to Google Maps directions otherwise.

import Link from "next/link";
import { Band, StoreCard, OtdTag, checkedToday } from "../../components/gold/Kit";
import { Spot, Stamp } from "../../components/gold/Mascot";
import StoreAvatar from "../../components/StoreAvatar";
import { storeImageUrl } from "../../../lib/storeImage";
import { computeOpenStatus, formatTime, nowInCT, type HoursRow } from "../../../lib/hours";
import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import { brand } from "../../../lib/brand";
import { estimateSavings, formatSavingsDollars } from "../../../lib/dealScoring";
import { visitDispensaryHref, appendUtm } from "../../../lib/links";
import { displayDispensaryName } from "../../../lib/dispensaryName";
import ShareDealButton from "../../components/ShareDealButton";
import UsedDealButton from "../../components/UsedDealButton";
import DealFreshnessBadge from "../../components/DealFreshnessBadge";
import { isNewDeal } from "../../../lib/newDeals";
import ReportIssueLink from "../../components/ReportIssueLink";
import { getFeedbackToday } from "../../../lib/confirmations";
import { isInCentralIL } from "../../../lib/visibility";
import { isDealActiveNow, describeActiveDays } from "../../../lib/dealActiveFilter";
import { cleanDealTitle, amountOf, productOf, type ExDeal } from "../../../lib/exhale";
import { otdFor, usd, payShareFor, ratesFor, cheapestLabel, THC_UNDER, THC_OVER } from "../../../lib/otd";
import { calculateOutTheDoor } from "../../../lib/taxRates";
import OtdCalc from "../../components/OtdCalc";
import { ctDay as ctDayLabel, ctTime } from "../../../lib/home/goldData";
import TrackPage from "../../components/TrackPage";
import { withMenuTotals } from "../../../lib/menuDealTotals";
import { withDealMoney } from "../../../lib/dealMoneyHome";
import { bigMoney } from "../../../lib/bigMoney";
import PushToggle from "../../alerts/PushToggle";

export const revalidate = 900;

// Build each page on its first visit, then serve the cached copy until
// `revalidate` runs out (ISR). Without this list Next renders the page fresh
// on every request, crawlers included (Dec 27, 2026: Vercel CPU limit).
export async function generateStaticParams() {
  return [];
}

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  "https://hnbjufmtmrhexmdrfubw.supabase.co";
const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhuYmp1Zm10bXJoZXhtZHJmdWJ3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ3NzQ3MTksImV4cCI6MjA4MDM1MDcxOX0.-HzY9AayfTnAKAEwKNovWgFCxdYJkwEPptzR7DHj300";

type Deal = {
  id: string;
  title: string | null;
  description: string | null;
  category: string | null;
  listing_slug: string;
  discount_value: number | null;
  discount_unit: string | null;
  discount_type: string | null;
  original_price: number | null;
  sale_price: number | null;
  expires_at: string | null;
  is_recurring: boolean | null;
  recurring_days?: string[] | null;
  active_days?: string[] | null;
  active_until?: string | null;
  source_url: string | null;
  source?: string | null;
  is_active: boolean | null;
  created_at?: string | null;
};

type ListingMini = {
  id?: string;
  slug: string;
  name: string | null;
  city: string | null;
  address1: string | null;
  phone: string | null;
  website: string | null;
  lat?: number | null;
  lng?: number | null;
  logo_url?: string | null;
};

async function getDeal(id: string): Promise<Deal | null> {
  try {
    const res = await fetch(
      // deals is shared across projects (same as master_listings); scope
      // to project_tag=green so /deal/[uuid] can't surface a non-PuffPrice
      // deal even if a UUID collision occurred.
      `${SUPABASE_URL}/rest/v1/deals?id=eq.${encodeURIComponent(id)}&project_tag=eq.green&select=*&limit=1`,
      {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
        next: { revalidate: 900, tags: ["deals"] },
      }
    );
    if (!res.ok) return null;
    const rows = await res.json();
    return Array.isArray(rows) && rows[0] ? rows[0] : null;
  } catch {
    return null;
  }
}

// Server-only: the service key never reaches the client (RSC data path).
async function getRetiredDealSlug(id: string): Promise<string | null> {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;
  if (!key || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/deals?id=eq.${id}&project_tag=eq.green&select=listing_slug&limit=1`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` }, next: { revalidate: 3600 } }
    );
    if (!res.ok) return null;
    const rows = await res.json();
    const slug = Array.isArray(rows) && rows[0]?.listing_slug;
    if (!slug) return null;
    const listing = await getListing(slug);
    return listing && isInCentralIL(listing.city) ? slug : null;
  } catch {
    return null;
  }
}

async function getListing(slug: string): Promise<ListingMini | null> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/master_listings?slug=eq.${encodeURIComponent(slug)}&project_tag=eq.green&is_active=eq.true&select=id,slug,name,city,address1,phone,website,lat,lng,logo_url&limit=1`,
      {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
        next: { revalidate: 3600, tags: ["listings"] },
      }
    );
    if (!res.ok) return null;
    const rows = await res.json();
    return Array.isArray(rows) && rows[0] ? rows[0] : null;
  } catch {
    return null;
  }
}

// The store's week of hours (listing_hours, Central time), read the same way
// lib/home/goldData.ts getOpenBySlug does. Empty on any failure: the store box
// then simply leaves out open/closed rather than guessing.
async function getHours(listingId: string | undefined): Promise<HoursRow[]> {
  if (!listingId || !/^[0-9a-f-]{36}$/i.test(listingId)) return [];
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/listing_hours?select=weekday,opens_at,closes_at,is_closed&project_tag=eq.green&listing_id=eq.${listingId}`,
      {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
        next: { revalidate: 3600, tags: ["listings"] },
      }
    );
    if (!res.ok) return [];
    const rows = await res.json();
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

/** "1234 N Main St, Peoria" from address1 (which may already carry city/state/zip). */
function streetAndCity(address1: string | null | undefined, city: string | null): string | null {
  const street = (address1 || "").replace(/,\s*IL\b.*$/i, "").trim();
  if (!street) return city ? `${city}, IL` : null;
  if (city && !street.toLowerCase().includes(city.toLowerCase())) return `${street}, ${city}`;
  return street;
}

function extractPromoCode(text: string | null | undefined): string | null {
  if (!text) return null;
  const m = text.match(/\b(code|promo|use)\s*[:=]?\s*["']?([A-Z0-9_-]{3,20})["']?\b/i);
  return m ? m[2].toUpperCase() : null;
}

function formatDealHeadline(d: Deal): string {
  if (d.title && d.title.length > 0) {
    // Lead with the saving, then the product in plain words ("35% off
    // Revolution products"), the same wording as the deal cards.
    const t = cleanDealTitle(d.title);
    const a = amountOf({ deal_title: t, discount_value: d.discount_value, discount_unit: d.discount_unit, discount_type: d.discount_type });
    const what = productOf({ deal_title: t });
    return a && what && !/\d+\s*%?\s*off\b/i.test(what) ? `${a.upTo ? "Up to " : ""}${a.big} off ${what}` : t;
  }
  if (d.discount_unit === "percent" && d.discount_value) {
    return `${Math.round(d.discount_value)}% off${d.category ? " " + d.category : ""}`;
  }
  if (d.discount_unit === "dollars" && d.discount_value) {
    return d.discount_type === "fixed_price"
      ? `$${d.discount_value} flat price`
      : `$${d.discount_value} off`;
  }
  return "Cannabis deal";
}

type ExpiryBadge = {
  text: string;
  tone: "none" | "ongoing" | "soft" | "warning" | "urgent";
};

// Tiered urgency for the /deal/[id] expiry badge:
//   <6h   → red "urgent"    "Ends in Xh Ym — don't wait"
//   <24h  → orange "warning" "Ends in Xh"
//   ≤30d  → slate "soft"     "Expires Apr 28"
//   no expiry → green "ongoing"
function computeExpiry(exp: string | null): ExpiryBadge {
  if (!exp) return { text: "Ongoing deal", tone: "ongoing" };
  const d = new Date(exp);
  if (!Number.isFinite(d.getTime())) return { text: "Ongoing deal", tone: "ongoing" };
  const diffMs = d.getTime() - Date.now();
  if (diffMs <= 0) return { text: "Expired", tone: "none" };
  const hours = diffMs / 3_600_000;
  if (hours < 6) {
    const h = Math.floor(hours);
    const m = Math.floor((diffMs % 3_600_000) / 60_000);
    const body = h >= 1 ? `${h}h ${m}m` : `${m}m`;
    return { text: `Ends in ${body} — don't wait`, tone: "urgent" };
  }
  if (hours < 24) {
    return { text: `Ends in ${Math.max(1, Math.floor(hours))}h`, tone: "warning" };
  }
  return {
    text: `Expires ${d.toLocaleDateString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", year: "numeric" })}`,
    tone: "soft",
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const deal = await getDeal(id);
  if (!deal) {
    return { title: "Deal not found", robots: { index: false } };
  }
  const listing = await getListing(deal.listing_slug);
  // Central IL scope gate — mirror the page component below.
  if (!isInCentralIL(listing?.city)) {
    return { robots: { index: false, follow: false } };
  }
  const headline = formatDealHeadline(deal);
  const disp = displayDispensaryName({ name: listing?.name, slug: deal.listing_slug, listing_slug: deal.listing_slug });
  const rawCity = listing?.city && listing.city !== "Illinois" ? listing.city : null;
  const cityPhrase = rawCity ? `${rawCity}, IL` : "Illinois";
  const dollars = estimateSavings(deal);
  const savingsSuffix = dollars ? ` — Save $${dollars}` : "";
  // Title suffix comes from the root layout's title.template (`%s | PuffPrice`),
  // so do NOT append the brand here or it renders "… | PuffPrice | PuffPrice".
  const title = `${headline} at ${disp}${savingsSuffix}`;
  const description = deal.description
    ? deal.description.slice(0, 180)
    : `${headline} at ${disp} in ${cityPhrase}. ${brand.name} tracks active cannabis deals across Central Illinois.`;
  const url = `${brand.url}/deal/${id}`;
  // Point canonical at the dispensary detail page when we have a
  // listing slug. /deal/[uuid] is a UUID-keyed convenience URL; the
  // dispensary page is the durable resource the deal hangs off and
  // the surface we want indexed. Falls back to self-canonical when
  // no listing context is available so we never emit an empty/null
  // canonical. GSC was flagging /deal/[uuid] as "duplicate without
  // user-selected canonical" before this consolidation.
  const canonicalUrl = deal.listing_slug
    ? `${brand.url}/dispensary/${deal.listing_slug}`
    : url;
  // Per-deal share image: the saving, the product and the store (app/og/deal/[id]).
  const ogImage = `${brand.url}/og/deal/${encodeURIComponent(id)}`;
  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title,
      description,
      url,
      siteName: brand.name,
      images: [{ url: ogImage, width: 1200, height: 630, alt: title }],
      locale: "en_US",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function DealPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const deal = await getDeal(id);
  if (!deal) {
    // Anon RLS hides inactive deals, so an expired deal looks "missing".
    // Look up just its listing slug server-side and send people (and
    // Google) to the store page instead of a 404.
    const gone = await getRetiredDealSlug(id);
    if (gone) permanentRedirect(`/dispensary/${gone}`);
    notFound();
  }

  const listing = await getListing(deal.listing_slug);
  // Central IL scope gate — deals on non-CIL listings are hidden publicly.
  if (!isInCentralIL(listing?.city)) notFound();
  // Expired / deactivated deal: send people (and Google) to the store's page
  // instead of a 404. Deal URLs get shared and indexed; the dispensary page
  // is the durable resource they hang off (it's already the canonical).
  if (!deal.is_active) permanentRedirect(`/dispensary/${deal.listing_slug}`);
  const [feedbackMap, hourRows] = await Promise.all([
    getFeedbackToday([deal.id]),
    getHours(listing?.id),
  ]);
  const feedbackToday = feedbackMap[deal.id] || { yes: 0, no: 0 };
  const confirmedToday = feedbackToday.yes;
  const offToday = feedbackToday.no;
  // Day-of-week + active_until visibility gate. The page renders even when
  // not active today (so the URL stays a stable resource), but the savings
  // block flips to a "not active today" notice that names the days the
  // deal is valid. Mirror of the DB-level filter applied by the
  // active_deals_with_listings view.
  const activeNow = isDealActiveNow(deal);
  const activeDaysLabel = describeActiveDays(deal.active_days);
  const headline = formatDealHeadline(deal);
  const dollars = estimateSavings(deal);
  const savingsFormatted = formatSavingsDollars(deal);
  // Real amounts only: "40%" for a percent deal, "$10" for a dollar deal.
  // The dollar estimate is only a fallback when the deal has no stated amount.
  const exAmt = amountOf({ ...deal, deal_title: deal.title } as ExDeal);
  const exhaleBig = exAmt ? exAmt.big : dollars != null ? `$${dollars}` : null;
  // The CHECKED TODAY stamp (Dec 30, 2026 art build): only a deal we read on the
  // store's own site today, same rule as the ticket (checkedToday in Kit.tsx).
  const stamped = checkedToday(deal as Parameters<typeof checkedToday>[0]);
  const stampedReceipt = stamped;
  const exhaleUpTo = !!exAmt?.upTo;
  const code = extractPromoCode(deal.description) || extractPromoCode(deal.title);
  const expiry = computeExpiry(deal.expires_at);
  const expiryStyle: Record<ExpiryBadge["tone"], React.CSSProperties> = {
    none:     { display: "none" },
    ongoing:  { color: "var(--pp-signal-ink)", background: "var(--pp-best-tint)" },
    soft:     { color: "var(--pp-body)", background: "var(--pp-best-tint)" },
    warning:  { color: "var(--pp-note-fg)", background: "var(--pp-note-bg)" },
    urgent:   { color: "var(--pp-stop-fg)", background: "var(--pp-stop-bg)" },
  };
  const disp = displayDispensaryName({ name: listing?.name, slug: deal.listing_slug, listing_slug: deal.listing_slug });
  const rawCity = listing?.city && listing.city !== "Illinois" ? listing.city : null;
  const city = rawCity; // null when we don't have a real city — avoid "Illinois" sentinel
  // Out-the-door price when the deal states a real price ("$120 OZ", "2 for $60").
  const otd = otdFor({ title: deal.title, category: deal.category, listing_slug: deal.listing_slug }, rawCity);
  // Flower with no THC in the deal is figured at 35% or under (Matthew's "By product type", Dec 30, 2026);
  // the receipt also says what the same price comes to over 35%.
  const otdRates = otd?.thcNote === THC_UNDER ? ratesFor(rawCity, deal.listing_slug) : null;
  const otdOver35 = otd && otdRates ? Math.round(calculateOutTheDoor(otd.shelf, "concentrate", otdRates).outTheDoor * 100) / 100 : null;
  // Percent deals (most of them): what a tag rings up, tax in (lib/otd payShareFor).
  const payShare = otd ? null : payShareFor({ ...deal, deal_title: deal.title }, rawCity);
  const dealRates = payShare ? ratesFor(rawCity, deal.listing_slug) : null;
  // Dec 28: a percent deal on a named product, priced from the store's own menu.
  const menuOtd = payShare
    ? (await withMenuTotals([{ deal_title: deal.title, discount_value: deal.discount_value, discount_unit: deal.discount_unit, discount_type: deal.discount_type, listing_slug: deal.listing_slug }]))[0]?.menu_otd ?? null
    : null;
  // Dec 30, 2026: when that older lookup misses, the full-menu figure the homepage tickets and deal lists show
  // (dealMoney: one item the deal names, or one price the store lists under its special), so a row that says
  // $30.50 never opens on "the store didn't post a price".
  const fullMenu = payShare && !menuOtd
    ? (await withDealMoney([{ deal_id: String(deal.id), deal_title: deal.title, category: deal.category ?? null, listing_slug: deal.listing_slug, city: rawCity || "" }]))[0]?.money ?? null
    : null;
  const fullBig = fullMenu ? bigMoney({ money: fullMenu }) : null;
  const fullPuff = fullBig && /^Puff Price/.test(fullBig.label) ? fullBig : null;
  const pctLabel = (n: number) => `${(Math.round(n * 1000) / 10).toFixed(1)}%`;
  const cityLabel = rawCity ? `${rawCity}, IL` : "IL";

  // Store box: everything a shopper in a parking lot needs to get there.
  const ct = nowInCT();
  const openStatus = computeOpenStatus(hourRows, ct);
  const todayRow = hourRows.find((r) => r.weekday === ct.weekday) ?? null;
  const todayHours =
    todayRow && !todayRow.is_closed && todayRow.opens_at && todayRow.closes_at
      ? `${formatTime(todayRow.opens_at)} – ${formatTime(todayRow.closes_at)}`
      : todayRow?.is_closed
      ? "Closed today"
      : null;
  const storeAddress = streetAndCity(listing?.address1, rawCity);
  const directions =
    listing?.lat != null && listing?.lng != null
      ? `https://www.google.com/maps/dir/?api=1&destination=${listing.lat},${listing.lng}`
      : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
          [disp, listing?.address1, rawCity, "IL"].filter(Boolean).join(", ")
        )}`;
  const storeMenu = listing?.website?.trim() ? appendUtm(listing.website.trim(), "puffprice", "deal") : null;

  // SpecialAnnouncement schema — Zone 4 Phase 1 "fresh & live" signal
  const schemaAnnouncement = {
    "@context": "https://schema.org",
    "@type": "SpecialAnnouncement",
    name: headline,
    text: deal.description || headline,
    ...(deal.expires_at ? { expires: deal.expires_at } : {}),
    announcementLocation: {
      "@type": "LocalBusiness",
      name: disp,
      address: cityLabel,
    },
    url: `${brand.url}/deal/${id}`,
  };

  // Offer schema — competitive moat vs Leafly/Weedmaps/iHeartJane.
  // None of them publish indexable per-deal pages with Offer markup.
  // CannaSaver does; we match + beat with LocalBusiness offeredBy.
  const schemaOffer: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Offer",
    name: headline,
    description: deal.description || headline,
    url: `${brand.url}/deal/${id}`,
    availability: "https://schema.org/InStock",
    category: deal.category || "Cannabis",
    offeredBy: {
      "@type": "LocalBusiness",
      name: disp,
      address: {
        "@type": "PostalAddress",
        ...(rawCity ? { addressLocality: rawCity } : {}),
        addressRegion: "IL",
        addressCountry: "US",
      },
    },
  };
  if (deal.sale_price != null && Number.isFinite(Number(deal.sale_price))) {
    schemaOffer.price = Number(deal.sale_price);
    schemaOffer.priceCurrency = "USD";
  }
  if (deal.expires_at) {
    // Schema.org prefers ISO date (YYYY-MM-DD). Trim time if present.
    const iso = String(deal.expires_at).slice(0, 10);
    schemaOffer.priceValidUntil = iso;
    schemaOffer.validThrough = iso;
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaAnnouncement) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaOffer) }}
      />
      <style>{`
        *{box-sizing:border-box;margin:0;padding:0}
        /* Design v2: body styling from globals.css (Inter on warm paper). */ body{min-height:100vh}
        .nav{display:flex;justify-content:space-between;align-items:center;padding:14px 28px;background:var(--pp-surface);position:sticky;top:0;z-index:100;border-bottom:1px solid var(--pp-border)}
        .logo{display:flex;align-items:center;gap:8px;text-decoration:none}
        .logo-dot{width:8px;height:8px;border-radius:50%;background:var(--pp-signal-fill);animation:pulse calc(2.5s * var(--pp-pace)) 12}
        @keyframes pulse{0%,100%{opacity:1}50%{opacity:.3}}
        .logo-text{font-size:1.1rem;font-weight:700;color:var(--pp-ink)}
        .logo-text span{color:var(--pp-signal)}
        .back{font-size:.82rem;color:var(--pp-muted);text-decoration:none;font-family:var(--font-body)}
        .wrap{max-width:680px;margin:0 auto;padding:40px 20px 64px}
        .eyebrow{font-size:.7rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--pp-signal);font-family:var(--font-body);margin-bottom:10px}
        h1{font-size:clamp(1.8rem,4.5vw,2.6rem);font-weight:700;letter-spacing:-.03em;line-height:1.12;margin-bottom:10px}
        .disp{font-size:1rem;color:var(--pp-body);font-family:var(--font-body);margin-bottom:4px}
        .disp a{color:var(--pp-signal);font-weight:700;text-decoration:none}
        .disp a:hover{text-decoration:underline}
        .city{font-size:.85rem;color:var(--pp-muted);font-family:var(--font-body);margin-bottom:22px}
        .city a{color:var(--pp-signal);text-decoration:none}
        .savings-block{background:#F4EAD5;border:0;border-radius:22px;overflow:hidden;padding:24px;margin-bottom:18px}
        .sv-exhale{position:relative;margin:-24px -24px 18px;padding:28px 24px 22px;border-radius:20px 20px 0 0;background:var(--pp-canopy) url("/puffprice-mark-band.svg") no-repeat right -60px top -20px / 200px auto;border-bottom:2px dashed rgba(217,172,79,.5);overflow:hidden}
        .sv-exhale .sv-label{font-size:12px;letter-spacing:.18em;color:#D9AC4F;font-weight:700}
        .sv-exhale .sv-amt{display:flex;align-items:baseline;gap:8px;color:#F4EAD5;margin:6px 0 10px}
        .sv-exhale .sv-amt b{font-family:var(--font-gold-display),Fraunces,serif;font-variation-settings:"SOFT" 100,"opsz" 144;font-weight:800;font-size:clamp(64px,18vw,88px);line-height:.95;letter-spacing:-.055em}
        .sv-exhale .sv-amt small{font-size:15px;font-weight:600;color:#D9AC4F}
        html[data-daypart="night"] .sv-exhale .sv-amt b{text-shadow:0 0 28px rgba(238,243,176,.25)}
        .sv-line{font-family:var(--font-gold-italic),var(--font-gold-display),Fraunces,serif;font-style:italic;font-size:1.45rem;line-height:1.15;color:#F6DC8F;margin:0 0 4px}
        .sv-sub{font-size:.85rem;color:rgba(244,234,213,.8);margin:0}
        .sv-stamp{pointer-events:none;position:absolute;right:16px;bottom:14px;width:84px;transform:rotate(8deg);filter:drop-shadow(0 4px 8px rgba(0,0,0,.3))}
        .sv-stamped .sv-line,.sv-stamped .sv-sub{padding-right:92px}
        .sv-exhale.sv-stamped{background-image:none}
        @media (prefers-reduced-motion: no-preference){
          .sv-line{animation:pp-land calc(1.2s * var(--pp-pace)) calc(.3s * var(--pp-pace)) cubic-bezier(.2,.7,.2,1) both}
          .sv-sub{animation:pp-land calc(1.2s * var(--pp-pace)) calc(.8s * var(--pp-pace)) cubic-bezier(.2,.7,.2,1) both}
        }
        @keyframes pp-land{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
        .otd-head{font-size:.72rem;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:var(--g-gold-ink,#7a5214);margin:0 0 4px}
        .otd-big{font-size:.98rem;line-height:1.4;margin:10px 0 6px;color:var(--pp-ink);font-weight:600}
        .otd-box{border:1px solid var(--pp-border);border-radius:14px;padding:12px 14px;margin:0 0 16px;background:var(--pp-paper);font-family:var(--font-body)}
        .otd-row{display:flex;justify-content:space-between;gap:12px;font-size:.88rem;color:var(--pp-body);padding:5px 0}
        .otd-row b{font-family:var(--font-mono);font-weight:500;color:var(--pp-ink);white-space:nowrap}
        .otd-row.total{border-top:1px solid var(--pp-border);margin-top:4px;padding-top:9px;color:var(--pp-ink);font-weight:600}
        .otd-receipt{position:relative;background:#fffdf6;border:none;border-radius:2px;padding:14px 16px 12px;box-shadow:0 1px 0 rgba(16,41,28,.08),0 6px 16px rgba(16,41,28,.08);
          -webkit-mask:radial-gradient(circle 5px at 50% 0,#0000 98%,#000) 0 0/14px 51% repeat-x,radial-gradient(circle 5px at 50% 100%,#0000 98%,#000) 0 100%/14px 51% repeat-x;
          mask:radial-gradient(circle 5px at 50% 0,#0000 98%,#000) 0 0/14px 51% repeat-x,radial-gradient(circle 5px at 50% 100%,#0000 98%,#000) 0 100%/14px 51% repeat-x}
        .otd-receipt .otd-row{font-family:var(--font-mono);font-size:.82rem}
        .otd-receipt .otd-row.total{border-top:2px dashed var(--pp-border-2,#c9bfa8);font-size:.95rem;text-transform:uppercase;letter-spacing:.06em}
        .otd-rhead{display:flex;justify-content:space-between;align-items:center;font-family:var(--font-mono);font-size:.7rem;letter-spacing:.18em;text-transform:uppercase;color:var(--pp-muted);border-bottom:1px dashed var(--pp-border);padding:4px 0 8px;margin-bottom:4px;min-height:28px}
        .otd-stamp{width:40px;height:40px;transform:rotate(10deg);opacity:.9;margin:-10px -4px -10px 0}
        .otd-note{font-size:.78rem;color:var(--pp-muted);margin:8px 0 0;line-height:1.5}
        .otd-note a{color:var(--pp-mark)}
        .sv-label{font-size:.68rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--pp-muted);font-family:var(--font-body);margin-bottom:2px}
        .sv-amt{font-size:clamp(2.4rem,9vw,3.4rem);font-weight:700;color:var(--pp-signal);letter-spacing:-.04em;line-height:1;margin-bottom:4px}
        .sv-vs{font-size:.78rem;color:var(--pp-muted);font-family:var(--font-body);margin-bottom:14px}
        .expires{display:inline-block;font-size:.74rem;color:var(--pp-note-fg);background:var(--pp-note-bg);padding:3px 10px;border-radius:100px;font-family:var(--font-body);font-weight:700;margin:0}
        .expires.ongoing{color:var(--pp-signal-ink);background:var(--pp-best-tint)}
        .desc{font-size:.98rem;color:var(--pp-body);font-family:var(--font-body);line-height:1.6;margin-bottom:16px}
        .code-box{background:var(--pp-haze);border:1px solid var(--pp-haze-border);color:var(--pp-ink);border-radius:10px;padding:14px 18px;margin-bottom:18px;font-family:var(--font-body);display:flex;align-items:center;gap:12px;flex-wrap:wrap}
        .code-label{font-size:.72rem;letter-spacing:.12em;text-transform:uppercase;color:var(--pp-muted);font-weight:700}
        .code-value{font-family:var(--font-mono);font-size:1.05rem;font-weight:500;background:var(--pp-surface);border:1px dashed var(--pp-border-2);padding:6px 14px;border-radius:8px;letter-spacing:.06em}
        .how-to{font-size:.88rem;color:var(--pp-body);font-family:var(--font-body);line-height:1.5;margin-bottom:18px;padding:12px 14px;background:var(--pp-best-tint);border:1px solid var(--pp-best-border);border-radius:10px;color:var(--pp-signal-ink)}
        .cta{display:flex;align-items:center;justify-content:center;width:100%;background:var(--pp-canopy);color:#F4EAD5;border:0;font-weight:700!important;padding:0 18px;border-radius:999px;text-decoration:none;font-family:var(--font-body);font-weight:600;font-size:17px;min-height:56px}
        .cta:hover{filter:brightness(.97)}
        .secondary{display:block;text-align:center;margin-top:12px;color:var(--pp-muted);font-family:var(--font-body);font-size:.82rem;text-decoration:none}
        .secondary:hover{color:var(--pp-ink);text-decoration:underline}
        .deal-store{margin-bottom:18px}
        @media(max-width:600px){.wrap{padding:24px 14px}.savings-block{padding:20px 18px}.sv-exhale{margin:-20px -18px 18px;padding:24px 18px 20px}}
      `}</style>

            <TrackPage type="deal_view" slug={deal.listing_slug} dealId={id} city={city} />
      {/* Dec 30, 2026 art build: the Deal Guy hosts the one-deal page (its one face). */}
      <Band cast="dealguy"
        eyebrow={
          <Link href={city ? `/city/${city.toLowerCase().trim().replace(/\s+/g, "-")}` : "/deals/all"} style={{ color: "inherit", textDecoration: "none" }}>
            ← {city ? `${city} deals` : "All deals"}{deal.category ? ` · ${deal.category}` : ""}
          </Link>
        }
        title={headline}
        sub={
          <>
            at <Link href={`/dispensary/${deal.listing_slug}`} style={{ color: "#F6DC8F", fontWeight: 700 }}>{disp}</Link>
            {rawCity ? `, ${rawCity}, IL` : ", Central Illinois"}
          </>
        }
      />

      <main className="wrap">
        <div className="deal-store">
          <StoreCard
            slug={deal.listing_slug}
            name={disp}
            address={storeAddress}
            status={openStatus?.label || null}
            open={!!openStatus?.isOpen}
            todayLabel={todayHours}
            directions={directions}
            directionsLabel="Take me there"
            phone={listing?.phone || null}
            website={storeMenu}
            menuLabel="Store menu"
            storeLink={false}
            dealId={id}
            from="deal_store"
            logo={<StoreAvatar src={storeImageUrl(listing?.logo_url, deal.listing_slug)} name={disp} size={44} />}
          />
        </div>
        <div className="savings-block">
          {!activeNow && (
            <div
              role="status"
              style={{
                background: "var(--pp-note-bg)",
                border: "1px solid var(--pp-note-edge)",
                borderRadius: 10,
                padding: "10px 14px",
                marginBottom: 14,
                fontFamily: "var(--font-body)",
                fontSize: ".88rem",
                color: "var(--pp-note-fg)",
                lineHeight: 1.5,
              }}
            >
              <strong>Not active today.</strong>{" "}
              {activeDaysLabel
                ? `This deal runs ${activeDaysLabel} only — check back then.`
                : "This deal isn't valid right now."}
            </div>
          )}
          {exhaleBig ? (
            <div className={`sv-exhale${stamped ? " sv-stamped" : ""}`}>
              {stamped && <Stamp kind="checked" time={ctTime((deal as ExDeal).verified_at)} className="sv-stamp" />}
              <div className="sv-label">Advertised{exhaleUpTo ? " up to" : ""}</div>
              <div className="sv-amt" id="pp-arrive">
                <b>{exhaleBig}</b>
              </div>
              <p className="sv-line">Best bud for your buck$.</p>
              <p className="sv-sub">{deal.source === "store_submitted" ? "Posted by the store and shown on its own site." : "Seen on the store\u2019s own site."} The counter always has the final word.</p>
            </div>
          ) : otd ? (
            <div className={`sv-exhale${stamped ? " sv-stamped" : ""}`}>
              {stamped && <Stamp kind="checked" time={ctTime((deal as ExDeal).verified_at)} className="sv-stamp" />}
              <div className="sv-label">{brand.otd.name} · {otd.city}</div>
              <div className="sv-amt">
                <b>{usd(otd.total)}</b>
              </div>
              <p className="sv-line">
                {otd.each ? `That's ${usd(otd.each)} each, tax included.` : "Tax included. The counter has the final word."}
              </p>
              <p className="sv-sub">
                {usd(otd.shelf)} on the shelf + {usd(otd.tax)} Illinois and {otd.city} tax. The counter always has the final word.
              </p>
            </div>
          ) : (
            savingsFormatted !== "Deal active" && (
              <>
                <div className="sv-amt" style={{ fontSize: "2rem" }}>{savingsFormatted}</div>
                <div className="sv-vs">on this deal</div>
              </>
            )
          )}
          {otd && (
            <div className="otd-box otd-receipt" aria-label={`${brand.otd.name} receipt`}>
              <div className="otd-rhead" aria-hidden="true">
                <span>PuffPrice · {otd.city}</span>
                {/* A sparkle, not a face or a second badge: the savings band above carries the checked stamp (Dec 30, 2026 art build). */}
                {stampedReceipt && <Spot name="sparkle" size={40} className="otd-stamp" />}
              </div>
              <div className="otd-row"><span>Shelf price</span><b>{usd(otd.shelf)}</b></div>
              <div className="otd-row"><span>Cannabis excise ({Math.round((otd.excise / otd.shelf) * 100)}%, {otd.tier === "flower" ? "flower and pre-rolls, 35% THC or under" : otd.tier === "edible" ? "edibles" : otd.thcNote === THC_OVER ? "infused pre-rolls, over 35% THC" : "vapes and concentrates"})</span><b>{usd(otd.excise)}</b></div>
              <div className="otd-row"><span>Sales and local cannabis taxes, {otd.city}</span><b>{usd(Math.round((otd.tax - otd.excise) * 100) / 100)}</b></div>
              <div className="otd-row total"><span>Your Puff Price{otd.thcNote ? ` (${otd.thcNote})` : ""}</span><b>{usd(otd.total)}</b></div>
              <p className="otd-note">
                Figured from the deal&apos;s own price and {otd.city}&apos;s tax rates.{" "}
                {otdOver35 != null
                  ? <>The deal doesn&apos;t list THC: over 35% THC, flower is taxed at 25%, so {usd(otd.shelf)} comes to {usd(otdOver35)}.{" "}</>
                  : otd.thcNote === THC_OVER
                    ? <>The deal doesn&apos;t list THC: infused pre-rolls usually run over 35%, taxed at 25%.{" "}</>
                    : <>Flower above 35% THC is taxed at 25%.{" "}</>}
                Medical patients pay 1%.{" "}
                <Link href={brand.otd.href}>How the {brand.otd.name} works →</Link>
              </p>
            </div>
          )}
          {payShare && dealRates && (
            <div className="otd-box" id="out-the-door">
              <div className="otd-head">{brand.otd.name} · {payShare.city}</div>
              {menuOtd?.cheapest ? (
                <p className="otd-big">
                  <b>Your Puff Price: from {usd(menuOtd.low)}</b>, deal and tax in. That&apos;s the cheapest {menuOtd.cheapest.brand} item we read on {disp}&apos;s own menu: {cheapestLabel(menuOtd.cheapest)} (read {ctDayLabel(menuOtd.checkedAt) === "today" ? "today" : "in the last day"}). We read eighths, 1g carts and 100mg gummies, so other sizes aren&apos;t in it. Different item on the shelf? Type its price:
                </p>
              ) : menuOtd ? (
                <p className="otd-big">
                  <b>Your Puff Price: {menuOtd.high - menuOtd.low < 0.01 ? usd(menuOtd.low) : `${usd(menuOtd.low)} to ${usd(menuOtd.high)}`}</b>, deal and tax in, from the price{menuOtd.items === 1 ? "" : "s"} on {disp}&apos;s own menu ({menuOtd.items} matching item{menuOtd.items === 1 ? "" : "s"}, read {ctDayLabel(menuOtd.checkedAt) === "today" ? "today" : "in the last day"}). Different item on the shelf? Type its price:
                </p>
              ) : fullPuff && fullMenu ? (
                <p className="otd-big">
                  <b>Your Puff Price: {fullPuff.num}{/each/.test(fullPuff.label) ? " each" : ""}</b>, deal and tax in{fullPuff.thc ? ` (${fullPuff.thc})` : ""}, from the price on {disp}&apos;s own menu{fullMenu.shelfPrice ? `: ${usd(fullMenu.shelfPrice)} on the shelf with the deal, before tax` : ""}. Another item? Type its shelf price below.
                </p>
              ) : (
                <p className="otd-big">
                  The store didn&rsquo;t post a price. Type the one on the shelf and we&rsquo;ll show your real total, deal and tax in.
                </p>
              )}
              <OtdCalc rates={dealRates} pct={payShare.pct} tier={payShare.tier} />
              <p className="otd-note">
                Medical card holders buying their medical supply at a store licensed for medical pay no cannabis taxes, only the lower sales tax on medicine (1% state, plus any local share; Illinois Revenue, since Sept 10, 2026). <Link href={brand.otd.href}>How the {brand.otd.name} works →</Link>
              </p>
            </div>
          )}
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 12px", margin: "0 0 10px" }}>
          <span
            className="expires"
            style={{
              ...expiryStyle[expiry.tone],
              fontWeight: expiry.tone === "urgent" ? 800 : 700,
              padding: expiry.tone === "urgent" ? "6px 14px" : "3px 10px",
              fontSize: expiry.tone === "urgent" ? ".88rem" : ".74rem",
              display: expiry.tone === "none" ? "none" : "inline-block",
            }}
          >
            {expiry.text}
          </span>
            {isNewDeal(deal.created_at) && (
              <span style={{ display: "inline-block", padding: "3px 10px", borderRadius: 999, background: "#d9ac4f", color: "#10291c", fontSize: ".72rem", fontWeight: 800, letterSpacing: ".12em", textTransform: "uppercase" }}>
                New since yesterday
              </span>
            )}
            <DealFreshnessBadge
              verifiedAt={(deal as ExDeal).verified_at}
              statusReason={(deal as { status_reason?: string | null }).status_reason}
              variant="detail"
            />
          </div>
          {deal.description && <p className="desc">{deal.description}</p>}
          {/* Sourcing line — where this deal was seen. Only renders when we
              actually have a source_url on file (no fabricated attribution).
              rel=nofollow: it's an outbound menu link, not an endorsement. */}
          {deal.source_url && (
            <a
              href={deal.source_url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              style={{
                display: "inline-block",
                marginBottom: 8,
                fontFamily: "var(--font-body)",
                fontSize: "0.78rem",
                color: "var(--pp-muted, var(--pp-muted))",
                textDecoration: "none",
              }}
            >
              Sourced from {disp}&rsquo;s live menu ↗
            </a>
          )}
          {code && (
            <div className="code-box">
              <span className="code-label">Use code at checkout</span>
              <span className="code-value">{code}</span>
            </div>
          )}
          <div className="how-to">
            → {code ? `Show this code at checkout: ${code}` : "No code needed — deal applies at checkout"}
          </div>
          {(() => {
            const visit = visitDispensaryHref({
              website: listing?.website,
              address1: listing?.address1,
              city: listing?.city,
            });
            return (
              <a
                href={visit.href}
                className="cta"
                target="_blank"
                rel="noopener noreferrer"
                data-track={listing?.website ? "website_tap" : "directions_tap"}
                data-track-slug={deal.listing_slug}
                data-track-deal={id}
                data-track-from="deal"
              >
                {visit.label}
              </a>
            );
          })()}
          <div style={{ marginTop: 10 }}>
            <ShareDealButton
              dealId={id}
              dispensaryName={disp}
              dealTitle={headline}
              savings={dollars}
              variant="block"
            />
          </div>
          <UsedDealButton
            dealId={id}
            store={disp}
            title={headline}
            dollars={dollars}
            pct={exAmt?.kind === "percent" && !exAmt.upTo ? exAmt.value : null}
          />
          <Link href={`/dispensary/${deal.listing_slug}`} className="secondary">
            See full {disp} profile
          </Link>
          <div
            style={{
              marginTop: 14,
              paddingTop: 12,
              borderTop: "1px solid var(--pp-border, var(--pp-border))",
            }}
          >
            {confirmedToday > 0 && (
              <p style={{ margin: "0 0 8px", fontSize: ".82rem", fontWeight: 600, color: "var(--pp-signal-ink)" }}>
                ✓ {confirmedToday} {confirmedToday === 1 ? "person" : "people"} confirmed this today
              </p>
            )}
            {offToday > 0 && (
              <p style={{ margin: "0 0 8px", fontSize: ".82rem", fontWeight: 600, color: "var(--pp-body)" }}>
                {offToday} {offToday === 1 ? "person" : "people"} said this deal was off today (over or a different price). Check the store&apos;s menu before you go.
              </p>
            )}
            <ReportIssueLink
              context={`${headline} at ${disp}`}
              url={`${brand.url}/deal/${id}`}
              dealId={id}
              label="Price wrong or expired? Report it"
            />
          </div>
          {/* The right moment to ask (Dec 27, 2026): they just found a deal worth opening. */}
          <div className="deal-ping">
            <p className="deal-ping-h"><b>Want the next one sent to you?</b> One phone ping when the top deal near you changes, once a day at most.</p>
            <PushToggle defaultCity={rawCity} />
            <p className="deal-ping-alt">Rather email? <Link href="/alerts">Get the Monday report</Link>.</p>
          </div>
        </div>
      </main>
    </>
  );
}
