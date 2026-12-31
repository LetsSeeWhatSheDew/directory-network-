// app/deals/[category]/page.tsx
// Fixed v2: force no-cache + correct Supabase query format

import StoreOverflowLinks from "../../components/StoreOverflowLinks";
import { capPerStore, overflowFor, STORE_CAP } from "../../../lib/storeCap";
import Link from "next/link";
import { Band, HeroTicket, StoreDeals, menuReadLine, SizePicks } from "../../components/gold/Kit";
import { getOpenBySlug, pickOpenFirst } from "../../../lib/home/goldData";
import { CategoryArt } from "../../components/gold/Art";
import { amountOf, saveLabel, cleanDealTitle, directionsHref, EXHALE_LINES, nearestExhale, milesLabel } from "../../../lib/exhale";
import { CastPortrait } from "../../components/gold/Mascot";
import OtdLine from "../../components/OtdLine";
import { effectiveCategory } from "../../../lib/inferCategory";
import { redirect } from "next/navigation";
import { estimateSavings, formatSavingsDollars, type Deal } from "../../../lib/dealScoring";
import DealBadge from "../../components/DealBadge";
import DealFreshnessBadge from "../../components/DealFreshnessBadge";
import { isInMetro, metroCities } from "../../../lib/cityNormalize";
import TrackView from "../../components/TrackView";
import ShareDealButton from "../../components/ShareDealButton";
import { getServerLocation } from "../../../lib/location";
import { listingHref, visitDispensaryHref } from "../../../lib/links";
import { displayDispensaryName } from "../../../lib/dispensaryName";
import { brand } from "../../../lib/brand";
import { getNewDealTimes } from "../../../lib/newDeals";
import { citySlug } from "../../../lib/cityProfiles";
import { CENTRAL_IL_PUBLIC_CITY_SLUGS } from "../../../lib/constants/regions";
import { withMenuTotals } from "../../../lib/menuDealTotals";
import { withDealMoney } from "../../../lib/dealMoneyHome";
import { cheapestDealPick, countLine, EVERYDAY, sizeForCategory, type EverydaySize } from "../../../lib/cheapestDeal";
import { pickDealOfTheDay, regionPickAtSize, type LiveDeal } from "../../../lib/dealOfTheDay";
import { getCheapestBoard, citySlugOf, type RefUnit } from "../../../lib/menuPrices";
import { money as usd } from "../../../lib/scraper/dealMoney";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://hnbjufmtmrhexmdrfubw.supabase.co';
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhuYmp1Zm10bXJoZXhtZHJmdWJ3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ3NzQ3MTksImV4cCI6MjA4MDM1MDcxOX0.-HzY9AayfTnAKAEwKNovWgFCxdYJkwEPptzR7DHj300';

const CATEGORY_LABELS: Record<string, string> = {
  flower: "Flower",
  edibles: "Edibles",
  vapes: "Vapes",
  concentrate: "Concentrates",
  all: "All deals",
};

// The words people search (Search Console, Dec 1-30, 2026): "vape cart deals
// near me" (101 impressions), "edibles deals near me" (89), "pre-roll deals
// near me" (58), "cannabis concentrate deals near me" (48). "Vapes Deals" matched none.
const SEARCH_LABELS: Record<string, string> = {
  flower: "Flower & Pre-Roll",
  edibles: "Edibles",
  vapes: "Vape Cart",
  concentrate: "Concentrate",
};

const CATEGORY_SUBTITLES: Record<string, string> = {
  flower: "Biggest flower deals in Central Illinois today",
  edibles: "Biggest edibles deals in Central Illinois today",
  vapes: "Biggest vape deals in Central Illinois today",
  concentrate: "Biggest concentrate deals in Central Illinois today",
  all: "Every active cannabis deal in Central Illinois right now",
};

// Central IL scope filter — all public deal queries restrict to the
// 12 cities listed in lib/constants/regions.ts so out-of-scope deals
// never surface. Duplicating the allow-list here keeps this route
// self-contained; see app/page.jsx for the matching homepage filter.
const CIL_CITY_IN_LIST = `("Peoria","East Peoria","Peoria Heights","Pekin","Bartonville","Morton","Washington","Bloomington","Normal","Champaign","Urbana","Springfield")`;

function citySubtitle(category: string, city: string) {
  const label = CATEGORY_LABELS[category] || "deals";
  if (category === "all") return `Best cannabis deals near ${city} right now`;
  return `Best ${label.toLowerCase()} deals near ${city} right now`;
}

/**
 * Identity key for a deal. Prefer deal_id/id (unique), fall back to
 * slug + title (survives DB-level duplicates where the same deal was
 * inserted twice with different IDs).
 */
function dealKey(d: Deal): string {
  if (d?.deal_id) return `id:${d.deal_id}`;
  if (d?.id) return `id:${d.id}`;
  return `st:${d?.listing_slug || d?.slug || "unknown"}|${d?.title || d?.deal_title || ""}`;
}

/** Remove rows that share the same dealKey, keeping the first. */
function dedupeDeals<T extends Deal>(list: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const d of list) {
    const k = dealKey(d);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(d);
  }
  return out;
}

/**
 * Defensive filter: strip deals whose expires_at has already passed.
 * The Supabase query filters by is_active=true, but we've seen deals
 * where the flag wasn't flipped promptly after expiry (CDN cache lag
 * or a missed scheduled job). This guards the UI against showing a
 * user an expired deal they can't actually use.
 */
function filterExpired<T extends { expires_at?: string | null }>(list: T[]): T[] {
  const now = Date.now();
  return list.filter((d) => {
    if (!d?.expires_at) return true;
    const t = new Date(d.expires_at).getTime();
    return !Number.isFinite(t) || t > now;
  });
}

function toCityCase(raw: string) {
  return raw
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

async function getDeals(category: string, city?: string | null) {
  // Try the view first — active_deals_with_listings already joins
  // master_listings, so we can filter by city directly on the view.
  try {
    // When a city is requested we pull the full statewide result set
    // and filter in JS. That's because (a) we need metro aliasing
    // (Peoria → {Peoria, East Peoria, Bartonville}) and (b) we need
    // a slug-derived city fallback for orphan rows the view reports
    // as "Illinois". Both are awkward to express in a PostgREST
    // single-column filter.
    const viewParams = new URLSearchParams({
      select: "*",
      order: "discount_value.desc.nullslast",
      // Category is filtered in JS (effectiveCategory) because the scraper
      // leaves the column NULL on most rows — pull the full active set.
      limit: "1000",
    });
    // Central IL scope — never surface non-CIL deals on the public page.
    viewParams.set("city", `in.${CIL_CITY_IN_LIST}`);

    const viewRes = await fetch(
      `${SUPABASE_URL}/rest/v1/active_deals_with_listings?${viewParams}`,
      {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
        next: { revalidate: 900, tags: ["deals"] },
      }
    );

    if (viewRes.ok) {
      const data = await viewRes.json();
      if (Array.isArray(data)) {
        const inCat =
          category === "all"
            ? data
            : data.filter((d: Deal) => effectiveCategory(d) === category);
        if (!city) return { deals: inCat, source: "view" };

        const metroFiltered = inCat.filter((d: Deal) =>
          isInMetro(d.city, d.slug || d.listing_slug, city)
        );
        if (metroFiltered.length > 0) {
          return { deals: metroFiltered, source: "view" };
        }
        // City filter matched nothing — don't fall through to the
        // direct-table path (it can't filter by city at all).
        return { deals: [], source: "view", metroAliases: metroCities(city) };
      }
    }
  } catch {
    // fall through to direct table query below
  }

  // Fallback: query deals table directly (no city filter available here
  // because the deals table doesn't carry a city column; only reached
  // when the view itself errors out).
  const params = new URLSearchParams({
    select: "id,title,description,category,discount_type,discount_value,discount_unit,original_price,sale_price,unit,is_recurring,recurring_days,expires_at,source,listing_slug",
    project_tag: "eq.green",
    is_active: "eq.true",
    order: "discount_value.desc.nullslast",
    limit: "1000",
  });

  if (category !== "all") {
    params.set("category", `eq.${category}`);
  }

  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/deals?${params}`,
    {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
      next: { revalidate: 900, tags: ["deals"] },
    }
  );

  if (!res.ok) return { deals: [], source: "none" };
  const deals = await res.json();
  return { deals: Array.isArray(deals) ? deals : [], source: "table" };
}

const formatSavings = (deal: Deal) => formatSavingsDollars(deal);

/**
 * Single source of truth for expiration copy. Returns null when the
 * deal has no expiration, when it's already expired, or when the date
 * is far enough out that highlighting it would be noise (>30 days).
 *
 * Never render two of these at once on the same card.
 *   today     → ⚡ Expires today  (red)
 *   tomorrow  → ⏱ Expires tomorrow (amber)
 *   < 7 days  → Expires Tuesday   (slate)
 *   < 30 days → Expires Apr 28    (slate)
 */
function getExpiryUrgency(expiresAt?: string | null) {
  if (!expiresAt) return null;
  const now = new Date();
  const expiry = new Date(expiresAt);
  if (!Number.isFinite(expiry.getTime())) return null;
  const diffMs = expiry.getTime() - now.getTime();
  if (diffMs < 0) return null;
  const dayMs = 24 * 60 * 60 * 1000;
  const daysLeft = Math.floor(diffMs / dayMs);

  if (daysLeft === 0) return { key: "today", text: "Expires today", bg: "var(--pp-stop-bg)", fg: "var(--pp-stop-fg)" };
  if (daysLeft === 1) return { key: "tomorrow", text: "Expires tomorrow", bg: "var(--pp-note-bg)", fg: "var(--pp-note-fg)" };
  if (daysLeft < 7) {
    const weekday = expiry.toLocaleDateString("en-US", { timeZone: "America/Chicago", weekday: "long" });
    return { key: "weekday", text: `Expires ${weekday}`, bg: "var(--pp-paper)", fg: "var(--pp-muted)" };
  }
  if (daysLeft < 30) {
    const md = expiry.toLocaleDateString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric" });
    return { key: "date", text: `Expires ${md}`, bg: "var(--pp-paper)", fg: "var(--pp-muted)" };
  }
  return null;
}

type Trend = "better" | "worse" | "stable" | "unknown";

async function getTrendsForSlugs(slugs: string[]): Promise<Record<string, Trend>> {
  if (slugs.length === 0) return {};
  try {
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const inList = slugs.map((s) => `"${s}"`).join(",");
    const url = `${SUPABASE_URL}/rest/v1/deal_price_history?select=listing_slug,discount_value,recorded_at&listing_slug=in.(${inList})&recorded_at=gte.${since}&project_tag=eq.green&order=recorded_at.asc&limit=2000`;
    const res = await fetch(url, {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
      next: { revalidate: 600 },
    });
    if (!res.ok) return {};
    const rows = (await res.json()) as Array<{
      listing_slug: string;
      discount_value: number | null;
      recorded_at: string;
    }>;
    const bySlug = new Map<string, typeof rows>();
    for (const r of rows) {
      if (!r.listing_slug) continue;
      const list = bySlug.get(r.listing_slug) || [];
      list.push(r);
      bySlug.set(r.listing_slug, list);
    }
    const out: Record<string, Trend> = {};
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    for (const slug of slugs) {
      const list = bySlug.get(slug);
      if (!list || list.length < 2) {
        out[slug] = "unknown";
        continue;
      }
      const latest = list[list.length - 1];
      const baseline = [...list].reverse().find((r) => new Date(r.recorded_at).getTime() <= weekAgo) || list[0];
      const a = latest.discount_value;
      const b = baseline.discount_value;
      if (a == null || b == null) {
        out[slug] = "unknown";
        continue;
      }
      const diff = a - b;
      out[slug] = diff > 1 ? "better" : diff < -1 ? "worse" : "stable";
    }
    return out;
  } catch {
    return {};
  }
}

async function getListingCtaFields(
  slug: string | null | undefined
): Promise<{ website: string | null; address1: string | null; city: string | null } | null> {
  if (!slug) return null;
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/master_listings?slug=eq.${encodeURIComponent(slug)}&project_tag=eq.green&is_active=eq.true&select=website,address1,city&limit=1`,
      {
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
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

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ category: string }>;
  searchParams: Promise<{ city?: string | string[] }>;
}) {
  const { category } = await params;
  const sp = await searchParams;
  const rawCity = Array.isArray(sp?.city) ? sp.city[0] : sp?.city;
  const cityFromUrl = rawCity ? toCityCase(rawCity) : null;
  const cookieLoc = await getServerLocation();
  const city = cityFromUrl || (cookieLoc?.city ? toCityCase(cookieLoc.city) : null);
  const label = CATEGORY_LABELS[category] || "Cannabis deals";
  const ogImage = `${brand.url}/og-image.png`;
  const title = city
    ? category === "all"
      ? `${city} Dispensary Deals Today`
      : `${city} ${SEARCH_LABELS[category] || label} Deals Today`
    : category === "all"
      ? "Every Cannabis Deal in Central Illinois Today"
      : `${SEARCH_LABELS[category] || label} Deals Today in Central Illinois`;
  const description = city
    ? `Browse today's best dispensary deals in ${city}, Illinois. Save money on cannabis with live offers.`
    : category === "all"
      ? "Every active dispensary deal in Central Illinois, biggest everyday savings first. Read from the stores' own sites daily."
      : `Today's ${(SEARCH_LABELS[category] || label).toLowerCase()} deals at Central Illinois dispensaries in Peoria, Springfield, Champaign-Urbana, Bloomington-Normal and Pekin, read from each store's own site. Nobody pays to rank.`;
  // Canonical never carries ?city= (Search Console, Oct 29-Nov 25, 2026:
  // /deals/all?city=Peoria, /deals/flower?city=Peoria etc. were indexed as
  // their own pages, competing with /city/peoria under the same title).
  // All deals in a public city → that city's page, the canonical city URL.
  // One category → the category page. A location cookie never changes it.
  const urlCitySlug = cityFromUrl ? citySlug(cityFromUrl) : null;
  const url =
    category === "all" && urlCitySlug && CENTRAL_IL_PUBLIC_CITY_SLUGS.includes(urlCitySlug)
      ? `${brand.url}/city/${urlCitySlug}`
      : `${brand.url}/deals/${category}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      siteName: "PuffPrice",
      images: [{ url: ogImage, width: 1200, height: 630 }],
      locale: "en_US",
      type: "website" as const,
    },
    twitter: {
      card: "summary_large_image" as const,
      title,
      description,
      images: [ogImage],
    },
  };
}

// Dec 27, 2026 (Vercel CPU): not force-dynamic any more. force-dynamic also
// turned off the cache on every data read below. The page still renders per visit
// (it reads ?city= and the location cookie); the deal list is cached 15 min.

function buildItemListSchema(deals: Deal[], categoryLabel: string, category: string) {
  // Plain list items, not Product: most deals are "% off" with no single
  // price, and a Product whose Offer has no price is a critical error in
  // Google's Product snippets / Merchant listings reports (Dec 12, 2026).
  // The old fallback also put a percentage (discount_value) in `price`.
  const top = deals.slice(0, 4).map((d, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: d.deal_title || d.title || `${categoryLabel} deal`,
    ...(d.id ? { url: `https://puffprice.com/deal/${d.id}` } : {}),
  }));
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `Best ${categoryLabel} Deals in Central Illinois`,
    description: `Top cannabis ${category === "all" ? "" : categoryLabel.toLowerCase() + " "}deals at Central Illinois dispensaries today`,
    itemListElement: top,
  };
}

function buildSpecialAnnouncements(deals: Deal[]) {
  // SpecialAnnouncement signals to AI crawlers that deals are live, fresh,
  // time-boxed. The expires date is the key Zone 4 signal.
  return deals.slice(0, 10).map((d) => ({
    "@context": "https://schema.org",
    "@type": "SpecialAnnouncement",
    name: d.deal_title || d.title || "Cannabis deal",
    text: d.deal_description || d.description || `${d.discount_value ?? ""}${d.discount_unit === "percent" ? "%" : ""} off ${d.category || "cannabis"} at ${d.name || d.listing_slug || "Illinois dispensary"}`,
    ...(d.expires_at ? { expires: d.expires_at } : {}),
    announcementLocation: {
      "@type": "LocalBusiness",
      name: d.name || d.listing_slug || "Illinois cannabis dispensary",
      address: {
        "@type": "PostalAddress",
        ...(d.city ? { addressLocality: d.city } : {}),
        addressRegion: d.state_abbrev || "IL",
        addressCountry: "US",
      },
    },
  }));
}

function buildBreadcrumbSchema(categoryLabel: string, category: string) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: brand.url },
      { "@type": "ListItem", position: 2, name: "Deals", item: `${brand.url}/deals/all` },
      { "@type": "ListItem", position: 3, name: categoryLabel, item: `${brand.url}/deals/${category}` },
    ],
  };
}

const VALID_CATEGORIES = new Set(["flower", "edibles", "vapes", "concentrate", "all"]);
const CATEGORY_ALIASES: Record<string, string> = {
  concentrates: "concentrate", dabs: "concentrate", dab: "concentrate", wax: "concentrate", "dabs-wax": "concentrate", "dabs-and-wax": "concentrate", extracts: "concentrate", rosin: "concentrate", "live-resin": "concentrate",
  vape: "vapes", carts: "vapes", cart: "vapes", cartridges: "vapes", cartridge: "vapes", "vape-carts": "vapes",
  edible: "edibles", gummies: "edibles", gummy: "edibles",
  bud: "flower", flowers: "flower", eighths: "flower", eighth: "flower",
  deals: "all", everything: "all",
};

export default async function DealsPage({
  params,
  searchParams,
}: {
  params: Promise<{ category: string }>;
  searchParams: Promise<{ city?: string | string[] }>;
}) {
  const { category } = await params;
  const sp = await searchParams;

  // Flow C fix: users landing on /deals/chicago (or any non-category path)
  // from Google previously saw "No active deals" — the category filter
  // matched nothing. Treat an unknown category segment that looks like a
  // city name as a city filter instead, and redirect to /deals/all?city=X.
  // Heuristic: alphabetic + hyphens + short (<= 40 chars), not a recognized
  // category slug.
  // Dec 29, 2026: near-miss category words ("concentrates", "dabs", "vape")
  // were read as a town ("No deals within 15 miles of Concentrates, IL").
  // Send them to the real category first; only then try the town guess.
  const alias = CATEGORY_ALIASES[category.toLowerCase()];
  if (alias) {
    const c = Array.isArray(sp?.city) ? sp.city[0] : sp?.city;
    redirect(`/deals/${alias}${c ? `?city=${encodeURIComponent(c)}` : ""}`);
  }
  if (!VALID_CATEGORIES.has(category)) {
    const looksLikeCity =
      category.length <= 40 && /^[a-z][a-z-]*$/i.test(category);
    if (looksLikeCity) {
      const cityParam = category.replace(/-/g, " ");
      redirect(`/deals/all?city=${encodeURIComponent(cityParam)}`);
    }
    // Otherwise fall through — the page will render its empty state.
  }

  const rawCity = Array.isArray(sp?.city) ? sp.city[0] : sp?.city;
  const cityFromUrl = rawCity ? toCityCase(rawCity) : null;
  const cookieLoc = await getServerLocation();
  const city = cityFromUrl || (cookieLoc?.city ? toCityCase(cookieLoc.city) : null);

  const [{ deals: rawDeals, source }, firstSeen] = await Promise.all([getDeals(category, city), getNewDealTimes()]);
  // Full-menu dollar figures (Dec 30, 2026, Matthew: "why doesnt this have dollar amounts for ALL of the Stores?").
  const deals = await withDealMoney(await withMenuTotals(dedupeDeals(filterExpired(rawDeals))));
  const slugs = Array.from(
    new Set(
      deals
        .map((d: Deal) => (d.slug || d.listing_slug) as string | undefined)
        .filter(Boolean) as string[]
    )
  );
  const trends = await getTrendsForSlugs(slugs);

  const categoryLabel = CATEGORY_LABELS[category] || "Deals";
  const subtitle = city
    ? citySubtitle(category, city)
    : CATEGORY_SUBTITLES[category] || "Best deals near you";
  // Lead with the biggest everyday saving; bundles/conditional deals follow.
  // Same rule as the homepage orb (lib/exhale nearestExhale): with the
  // visitor's city known, the biggest everyday saving nearest them first, with
  // an honest distance; with no city, the Central-IL-wide pick, labeled so.
  const origin = city
    ? {
        city,
        // Saved GPS only applies when the city is the cookie's own, not a ?city= browse.
        lat: !cityFromUrl || cityFromUrl.toLowerCase() === (cookieLoc?.city || "").toLowerCase() ? cookieLoc?.lat ?? null : null,
        lng: !cityFromUrl || cityFromUrl.toLowerCase() === (cookieLoc?.city || "").toLowerCase() ? cookieLoc?.lng ?? null : null,
      }
    : null;
  const openBySlug = await getOpenBySlug();
  // The top pick in dollars (Dec 30, 2026; lib/cheapestDeal, the four-way team's rule A): the lowest Puff Price
  // for the page's everyday size (eighth / 1g cart / 100mg edible; "all" leads with the eighth). Nothing at that
  // size priced -> the older pick (biggest advertised discount), labeled as exactly that.
  const everyday: EverydaySize | null = sizeForCategory(category);
  let cheap = everyday ? cheapestDealPick(deals, everyday, origin) : null;
  // No town (Central IL): the eighth is exactly today's Deal of the Day (Dec 31, 2026), so /deals/flower and
  // /deals/all, the homepage, /deal-of-the-day, its share images and the daily post name the same deal.
  if (cheap && cheap.scope === "region" && everyday === "eighth") {
    const dotd = pickDealOfTheDay(deals as unknown as LiveDeal[]);
    if (dotd.status === "ok" && dotd.cheapest) cheap = { ...cheap, deal: dotd.pick as unknown as typeof cheap.deal, count: dotd.cheapest.count, stores: dotd.cheapest.stores, older: dotd.cheapest.older };
  }
  const topPick = cheap ?? pickOpenFirst(deals, origin, openBySlug);
  const topDeal = topPick?.deal || deals[0] || null;
  const topScope = topPick && topPick.deal === topDeal ? topPick.scope : city ? "near" : "region";
  const topMiles = topPick && topPick.deal === topDeal ? milesLabel(topPick.miles) : null;
  const hasPoint = origin?.lat != null && origin?.lng != null;
  const pickWhere = !cheap || cheap.scope === "region" ? "in Central IL" : cheap.scope === "widened" ? `within ${cheap.radius} miles` : hasPoint ? "near you" : `near ${city}`;
  // With a GPS point the label says "near you", as the count line does (and the homepage); a town picked by name says it.
  const placeTail = topScope === "region" ? " · Central IL" : cheap?.scope === "widened" ? ` within ${cheap.radius} mi` : hasPoint ? " near you" : ` near ${city}`;
  const pickLabel = cheap && everyday
    ? `Cheapest ${EVERYDAY[everyday].short} deal${placeTail}`
    : `${topPick ? "Biggest advertised discount" : "A deal"}${topScope === "region" ? " · Central IL" : ` near ${city}`}`;
  // /deals/all: under the eighth, the cheapest 1g cart and 100mg edible deals by the same rule and reach (Dec 31,
  // 2026; GPT-1's mixed-page design: each size labeled, no winner across types). Central IL uses Deal of the Day's order.
  const sizeRows = category === "all"
    ? (["cart_1g", "edible_100mg"] as const).map((size) => {
        let c = cheapestDealPick(deals, size, origin);
        if (c && c.scope === "region") {
          const r = regionPickAtSize(deals as unknown as LiveDeal[], size);
          c = r ? { ...c, deal: r.deal as unknown as typeof c.deal, count: r.count, stores: r.stores, older: r.older } : null;
        }
        if (!c) return null;
        const tail = c.scope === "region" ? " · Central IL" : c.scope === "widened" ? ` within ${c.radius} mi` : hasPoint ? " near you" : ` near ${city}`;
        const where = c.scope === "region" ? "in Central IL" : c.scope === "widened" ? `within ${c.radius} miles` : hasPoint ? "near you" : `near ${city}`;
        return { size, label: `Cheapest ${EVERYDAY[size].short} deal${tail}`, deal: c.deal, miles: c.miles, count: c.count, stores: c.stores, older: c.older, where };
      })
    : [];
  // The ChatGPT pair wanted regular menu prices in the race; the pick stays a deal (Claude 1's call), so when any
  // menu we read lists a lower total at that size, the ticket says so and links the full list.
  const REF_OF: Record<EverydaySize, RefUnit> = { eighth: "eighth", cart_1g: "cart_1g", edible_100mg: "gummies_100mg" };
  const board = cheap && everyday
    ? await getCheapestBoard(hasPoint ? { origin: { lat: origin!.lat as number, lng: origin!.lng as number } } : city ? { nearCity: citySlugOf(city) } : {}).catch(() => null)
    : null;
  const lowListed = board && everyday ? board.byRef[REF_OF[everyday]]?.[0] ?? null : null;
  const pickPuff = cheap?.deal.money?.puffPrice ?? null;
  const lowerOnMenu = lowListed && pickPuff != null && Math.round(lowListed.otd * 100) < Math.round(pickPuff * 100) ? lowListed : null;
  const pickNotes = cheap && everyday
    ? [
        countLine(cheap, everyday, pickWhere),
        menuReadLine(cheap.deal),
        lowerOnMenu ? (
          <>
            Lowest {EVERYDAY[everyday].anyMenu} on any menu we read {hasPoint ? "near you" : city ? `near ${city}` : "in Central IL"}: {usd(lowerOnMenu.otd)} tax in at {lowerOnMenu.storeName}
            {lowerOnMenu.onSale ? "" : ", not a special"}. <Link href={city ? `/cheapest/${citySlugOf(city)}` : "/cheapest"}>Every store&apos;s price →</Link>
          </>
        ) : null,
      ]
    : undefined;
  // Fairness: the four cards above the fold hold at most STORE_CAP.shortList
  // from any one store (top deal included); the store page has the rest.
  const ordered = topDeal ? [topDeal, ...deals.filter((d: Deal) => d !== topDeal)] : deals;
  const capped = capPerStore(ordered, STORE_CAP.shortList);
  const alternatives = capped.kept.filter((d: Deal) => d !== topDeal).slice(0, 3);
  const visibleCards = topDeal ? [topDeal, ...alternatives] : alternatives;
  const cardOverflow = overflowFor(visibleCards, capped.totals);
  const schemaDeals = capPerStore(deals, STORE_CAP.highlight).kept;

  // The view doesn't include website/address1 — fetch them for the
  // primary CTA so the "Visit dispensary" / "Get directions" button
  // can route externally.
  const topListing = topDeal
    ? await getListingCtaFields(topDeal.slug || topDeal.listing_slug)
    : null;
  const showStatewideFallback = !!city && deals.length > 0 && deals.length < 3;
  const noLocalMatches = !!city && deals.length === 0;
  const itemListSchema = deals.length > 0 ? buildItemListSchema(visibleCards, categoryLabel, category) : null;
  const breadcrumbSchema = buildBreadcrumbSchema(categoryLabel, category);
  const specialAnnouncements = deals.length > 0 ? buildSpecialAnnouncements(schemaDeals) : [];

  // Zone 4 Phase 1: direct factual answer above the fold.
  // Count unique dispensaries from the current result set.
  const dispensaryCount = new Set(
    deals.map((d: Deal) => d.listing_slug || d.slug).filter(Boolean)
  ).size;
  // The default result set is now scoped to the 12 Central IL cities
  // (see CIL_CITY_IN_LIST above). Label without-city views accordingly
  // so the "N deals at X dispensaries in …" answer string matches what
  // the user actually sees in the cards below.
  // The default proximity radius (15 mi) wraps every CIL metro alias —
  // see lib/proximity.ts. Phrasing the empty state as "within 15 miles
  // of <city>" instead of "near <city>" matches what the metro-alias
  // filter actually does and rules out the trust-killing "advertised on
  // homepage but missing from /deals" gap that surfaced in the audit.
  const scopeLabel = city ? `within 15 miles of ${city}, IL` : "in Central Illinois";
  const answerText = deals.length > 0
    ? `${deals.length} deal${deals.length !== 1 ? "s" : ""} at ${dispensaryCount} store${dispensaryCount !== 1 ? "s" : ""} ${scopeLabel} right now.`
    : `No active ${categoryLabel.toLowerCase()} deals ${scopeLabel} right now — check back soon.`;

  return (
    <>
      {itemListSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListSchema) }}
        />
      )}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      {specialAnnouncements.map((s, i) => (
        <script
          key={`sa-${i}`}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(s) }}
        />
      ))}
      {topDeal && <TrackView event="deal_view" params={{ dispensary: topDeal.name || topDeal.listing_slug, category }} />}

      <Band
        eyebrow="Today's deals"
        title={category === "all" ? "Every deal" : categoryLabel}
        italic={city ? `near ${city}` : "in Central IL"}
        leaf={category === "all"}
        aside={
          topDeal ? (
            <>
              <HeroTicket
                deal={topDeal}
                miles={topPick && topPick.deal === topDeal ? topPick.miles : null}
                scope={topScope as "near" | "widened" | "region"}
                status={openBySlug[(topDeal.slug || topDeal.listing_slug) as string] || null}
                label={pickLabel}
                notes={pickNotes}
              />
              <SizePicks rows={sizeRows} />
            </>
          ) : undefined
        }
      >
        {category !== "all" && (
          <span className="g-band-art" aria-hidden="true">
            <CategoryArt category={category} />
          </span>
        )}
        {/* Zone 4: the one factual answer, for people and AI crawlers. Said once. */}
        <p className="g-band-count">{answerText}</p>
        <nav className="g-cat-switch" aria-label="Deal type">
          {Object.entries(CATEGORY_LABELS).map(([slug, label]) => (
            <Link
              key={slug}
              href={city ? `/deals/${slug}?city=${encodeURIComponent(city)}` : `/deals/${slug}`}
              className={slug === category ? "on" : ""}
              aria-current={slug === category ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
      </Band>

      <main className="g-page">
        <div className="g-wrap">
          {deals.length > 0 ? (
            <div className="g-block">
              <div className="g-eyebrow">Every one, by store</div>
              <h2 className="g-display">{category === "all" ? "All of today's deals" : `All ${categoryLabel.toLowerCase()} deals`}</h2>
              {/* One category per page, so the same picture on every line says nothing; "all" mixes kinds and keeps them. */}
              <StoreDeals deals={deals.map((d: Deal) => ({ ...d, is_new: !!firstSeen[String(d.deal_id || d.id || "")] }))} cityParam={city || undefined} art={category === "all"} />
              {showStatewideFallback && (
                <p className="g-note">
                  Only {deals.length} near {city} right now. <Link href={`/deals/${category}`}>See all of Central Illinois</Link> or{" "}
                  <Link href="/alerts">get free alerts</Link>.
                </p>
              )}
              {city && !showStatewideFallback && (
                <p className="g-note">
                  <Link href={`/deals/${category}`}>See every Central IL deal</Link>
                </p>
              )}
              <p className="g-note">
                Read from the stores&apos; own sites. No store pays to rank. <Link href="/how-we-rank">How we rank</Link> ·{" "}
                <Link href="/deals/submit">Submit your deal</Link>
              </p>
            </div>
          ) : (
            <div className="g-block g-empty">
              <CastPortrait who="dot" size={88} />
              <div>
              <p className="g-answer">
                {noLocalMatches
                  ? `No ${categoryLabel.toLowerCase()} deals within 15 miles of ${city} right now. A wider look usually turns one up.`
                  : `No ${categoryLabel.toLowerCase()} deals posted on a store's own site right now. Stores post overnight; we check daily.`}
              </p>
              <div className="g-near" style={{ marginTop: 12 }}>
                {noLocalMatches && <Link href={`/deals/${category}`}>See all Central IL deals</Link>}
                {category !== "all" && !noLocalMatches && <Link href="/deals/all">See every deal today</Link>}
                <Link href="/alerts">Get free alerts</Link>
              </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
