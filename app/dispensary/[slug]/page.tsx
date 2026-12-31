// app/dispensary/[slug]/page.tsx
// Full dispensary profile page — the canonical listing URL (/l/[slug] 308s here)
// which is the "GO HERE confirmation screen" for the core flow.
//
// This page ranks for "[Dispensary] deals" / "[Dispensary] hours" and
// serves as the bookmark/permalink destination for repeat visitors.

import OrderMenuLink from "../../components/OrderMenuLink";
import { stripRatingClaims } from "../../../lib/ratingClaims";
import { getRecentScraperRuns } from "../../../lib/scraperRuns";
import { storeUnreadable } from "../../../lib/storeReadStatus";
import Link from "next/link";
import { Band, HeroTicket, DealLine, menuReadLine, SizePicks } from "../../components/gold/Kit";
import { cheapestDealPick, countLine, EVERYDAY, STORE_SIZES, storeCheapestDeal } from "../../../lib/cheapestDeal";
import StoreAvatar from "@/app/components/StoreAvatar";
import { storeImageUrl } from "@/lib/storeImage";
import { getFeaturesForSlug, FEATURE_LABEL } from "@/lib/waysToBuy";
import AmenityRow from "../../components/AmenityRow";
import DealFreshnessBadge from "../../components/DealFreshnessBadge";
import ReportIssueLink from "../../components/ReportIssueLink";
import ReviewsSection from "../../components/ReviewsSection";
import TrustLine from "../../components/TrustLine";
import { dealContextTag } from "../../../lib/dealContext";
import { getListingDealHistory, historyIsMeaningful, dayCountsReliable } from "../../../lib/dealHistory";
import { getFeedbackToday } from "../../../lib/confirmations";
import { totalNo } from "../../../lib/dealFeedback";
import { getStoreAccuracy } from "../../../lib/dealAccuracy";
import { isNewDeal } from "../../../lib/newDeals";
import { NewTag, NewTodayStyles } from "../../components/gold/NewToday";
import DealAccuracy from "../../components/DealAccuracy";
import { getApprovedReviews, getReviewStats, reviewsEnabled } from "../../../lib/reviews";
import { MapPin, Phone, Menu as MenuIcon } from "lucide-react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { storeMeta } from "../../../lib/storeMeta";
import { formerName } from "../../../lib/formerNames";
import { brand } from "../../../lib/brand";
import { estimateSavings, formatSavingsDollars } from "../../../lib/dealScoring";
import { cleanDealTitle, amountOf, nearestExhale, stripStaleDealClaims } from "../../../lib/exhale";
import { Spot, Stamp } from "../../components/gold/Mascot";
import OtdLine from "../../components/OtdLine";
import WatchControl from "../../components/WatchControl";
import StarStore from "../../components/gold/StarStore";
import { nowInCT, isOpen, formatTime as formatHourTime } from "../../../lib/hours";
import { visitDispensaryHref } from "../../../lib/links";
import { cityFromSlug } from "../../../lib/cityNormalize";
import { isInCentralIL } from "../../../lib/visibility";
import TrackPage from "../../components/TrackPage";
import { buildDispensaryLocalBusiness, nameWithCity } from "../../../lib/dispensarySchema";
import { getCheapestBoard, REF_UNITS, REF_DEF, money, checkedLabel, type CheapestBoard, type CheapestItem } from "../../../lib/menuPrices";
import { getBoardComparisons } from "../../../lib/menuHistory";
import { usualLine, usualTag, usualBasis, type UsualComparison } from "../../../lib/usualPrice";
import { isStoreVerified } from "../../../lib/claims";
import { withDealMoney } from "../../../lib/dealMoneyHome";


/** Unsourced store descriptions stay hidden until each claim has a source (Dec 29, 2026). */
const SHOW_STORE_PROSE = false;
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

type Listing = {
  id: string;
  slug: string;
  name: string | null;
  city: string | null;
  state: string | null;
  address1: string | null;
  phone: string | null;
  website: string | null;
  lat?: number | null;
  lng?: number | null;
  short_description: string | null;
  long_description: string | null;
  menu_url?: string | null;
  type: string | null;
  plan: string | null;
  logo_url: string | null;
  delivery: boolean | null;
  drive_thru: boolean | null;
  online_ordering: boolean | null;
  accepts_credit: boolean | null;
  cash_only: boolean | null;
  atm_onsite: boolean | null;
  wheelchair_accessible: boolean | null;
  parking: boolean | null;
  loyalty_program: boolean | null;
};

type Hours = {
  weekday: number;
  opens_at: string | null;
  closes_at: string | null;
  is_closed: boolean | null;
};

type Deal = {
  id: string;
  title: string | null;
  description: string | null;
  category: string | null;
  discount_value: number | null;
  discount_unit: string | null;
  discount_type: string | null;
  original_price: number | null;
  sale_price: number | null;
  expires_at: string | null;
  is_recurring: boolean | null;
  source_url: string | null;
  verified_at: string | null;
  status_reason: string | null;
  /** First seen by the scraper (lib/newDeals.ts). */
  created_at?: string | null;
};

async function sbFetch<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
      next: { revalidate: 900, tags: ["deals", "listings"] },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/** This store's cheapest eighth, cart and gummies today, each against the
 *  store's own usual price (lib/menuHistory). Empty on any read failure. */
async function getStoreShelf(slug: string): Promise<{ items: CheapestItem[]; cmp: Record<string, UsualComparison> }> {
  try {
    const board = await getCheapestBoard();
    const items = REF_UNITS.map((r) => board.byRef[r].find((it) => it.listingSlug === slug)).filter(Boolean) as CheapestItem[];
    if (!items.length) return { items, cmp: {} };
    const mine: CheapestBoard = {
      byRef: { eighth: [], cart_1g: [], gummies_100mg: [] },
      stores: 1,
      newest: null,
      oldest: null,
    };
    for (const it of items) mine.byRef[it.ref].push(it);
    return { items, cmp: await getBoardComparisons(mine) };
  } catch {
    return { items: [], cmp: {} };
  }
}

async function getListing(slug: string): Promise<Listing | null> {
  const rows = await sbFetch<Listing[]>(
    `master_listings?slug=eq.${encodeURIComponent(slug)}&project_tag=eq.green&is_active=eq.true&select=*&limit=1`
  );
  return rows && rows[0] ? rows[0] : null;
}

async function getHours(listingId: string): Promise<Hours[]> {
  const rows = await sbFetch<Hours[]>(
    `listing_hours?listing_id=eq.${encodeURIComponent(listingId)}&project_tag=eq.green&select=weekday,opens_at,closes_at,is_closed&order=weekday.asc`
  );
  return rows || [];
}

/** A store's deals as the ticket reads them: Kit fields plus full-menu money (lib/dealMoneyHome, cached per store
 *  15 min). The page and its search title both use it. */
function kitDealsFor(deals: Deal[], listing: { lat?: number | null; lng?: number | null }, name: string, slug: string, city: string | null) {
  return withDealMoney(deals.map((d) => ({ ...d, deal_id: String(d.id), deal_title: d.title, name, slug, listing_slug: slug, city, lat: listing.lat ?? null, lng: listing.lng ?? null })));
}

async function getDeals(slug: string): Promise<Deal[]> {
  const rows = await sbFetch<Deal[]>(
    `deals?listing_slug=eq.${encodeURIComponent(slug)}&is_active=eq.true&project_tag=eq.green&select=id,title,description,category,discount_value,discount_unit,discount_type,original_price,sale_price,expires_at,is_recurring,source_url,verified_at,status_reason,created_at&order=discount_value.desc.nullslast&limit=500`
  );
  // Defensive: strip expired rows even if is_active wasn't flipped yet
  const now = Date.now();
  return (rows || []).filter(
    (d) => !d.expires_at || new Date(d.expires_at).getTime() > now
  );
}

const formatTime = formatHourTime;

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function todayOpenStatus(hours: Hours[], ct: ReturnType<typeof nowInCT>): { open: boolean; label: string } {
  const row = hours.find((h) => h.weekday === ct.weekday);
  if (!row || row.is_closed || !row.opens_at || !row.closes_at) {
    return { open: false, label: "Closed today" };
  }
  if (isOpen(row, ct)) {
    return { open: true, label: `Open until ${formatTime(row.closes_at)}` };
  }
  const [oh, om] = row.opens_at.split(":").map(Number);
  if (ct.minutes < oh * 60 + om) {
    return { open: false, label: `Opens at ${formatTime(row.opens_at)}` };
  }
  return { open: false, label: "Closed now" };
}

function mapsHref(parts: Array<string | null | undefined>): string {
  const q = parts.filter(Boolean).join(", ");
  return `https://maps.google.com/?q=${encodeURIComponent(q)}`;
}

/** The always-visible part of a store-page deal card, under its tappable face. */
function StoreDealExtras({
  d,
  confirmedCount,
  visit,
  slug,
  hasWebsite,
  reportContext,
}: {
  d: Deal;
  confirmedCount: number;
  visit: { href: string; label: string };
  slug: string;
  hasWebsite: boolean;
  reportContext: string;
}) {
  return (
    <div className="sd-after">
      {confirmedCount > 0 && (
        <div className="confirmed">
          ✓ {confirmedCount} {confirmedCount === 1 ? "person" : "people"} confirmed this today
        </div>
      )}
      {d.description && <p className="deal-desc">{d.description}</p>}
      <div style={{ margin: "6px 0 8px", display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
        <DealFreshnessBadge verifiedAt={d.verified_at} statusReason={d.status_reason} />
        {d.source_url && (
          <a
            href={d.source_url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            style={{ fontFamily: "var(--font-body)", fontSize: "0.72rem", color: "var(--pp-muted)", textDecoration: "none" }}
          >
            Sourced from menu ↗
          </a>
        )}
      </div>
      <a
        href={visit.href}
        target="_blank"
        rel="noopener noreferrer"
        className="deal-cta"
        data-track={hasWebsite ? "website_tap" : "directions_tap"}
        data-track-slug={slug}
        data-track-deal={d.id}
        data-track-from="store_deal"
      >
        {visit.label}
      </a>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <Link href={`/deal/${d.id}`} className="deal-details" data-track="deal_tap" data-track-slug={slug} data-track-deal={d.id} data-track-from="store">
          Deal details →
        </Link>
        <ReportIssueLink
          context={reportContext}
          url={`${brand.url}/dispensary/${slug}`}
          dealId={d.id}
        />
      </div>
    </div>
    );
}

function formatDealTitle(d: Deal): string {
  if (d.title) return cleanDealTitle(d.title);
  if (d.discount_unit === "percent" && d.discount_value) {
    return `${Math.round(d.discount_value)}% off${d.category ? " " + d.category : ""}`;
  }
  if (d.discount_unit === "dollars" && d.discount_value) {
    return `$${d.discount_value} off`;
  }
  return "Active deal";
}

function formatExpires(exp: string | null): string | null {
  if (!exp) return null;
  const d = new Date(exp);
  const now = new Date();
  const diffDays = Math.floor((d.getTime() - now.getTime()) / 86400000);
  if (diffDays < 0) return null;
  if (diffDays === 0) return "Expires today";
  if (diffDays === 1) return "Expires tomorrow";
  if (diffDays < 7) return `Expires ${d.toLocaleDateString("en-US", { timeZone: "America/Chicago", weekday: "long" })}`;
  return `Expires ${d.toLocaleDateString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric" })}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const listing = await getListing(slug);
  if (!listing) {
    return { title: "Dispensary not found", robots: { index: false } };
  }
  // Central IL scope gate — non-CIL profile pages are hidden publicly.
  if (!isInCentralIL(listing.city)) {
    return { robots: { index: false, follow: false } };
  }
  const name = listing.name || slug;
  const city = listing.city || cityFromSlug(slug) || null;
  // Store-name searches are the biggest pool in Search Console; lead with the
  // town, IL and today's deal count (lib/storeMeta.ts).
  // With money (the ticket's own rows), so the title can name the ticket's deal (lib/storeMeta, Dec 31, 2026).
  const deals = await kitDealsFor(await getDeals(slug), listing, name, slug, city);
  const { title, description } = storeMeta(name.replace(/^nuera\b/i, "nuEra"), city, deals, formerName(slug, name));
  const url = `${brand.url}/dispensary/${slug}`;
  const safeImg = storeImageUrl(listing.logo_url, listing.slug);
  const ogImage = safeImg ? (safeImg.startsWith("/") ? `${brand.url}${safeImg}` : safeImg) : `${brand.url}/og-image.png`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      siteName: brand.name,
      images: [{ url: ogImage, width: 1200, height: 630 }],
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

export default async function DispensaryProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const listing = await getListing(slug);
  if (!listing) notFound();
  // Central IL scope gate — non-CIL listings are hidden publicly.
  if (!isInCentralIL(listing.city)) notFound();

  const [hours, deals, reviews, reviewStats, reviewsOn, dealHistoryRaw] = await Promise.all([
    getHours(listing.id),
    getDeals(slug),
    getApprovedReviews(slug),
    getReviewStats(slug),
    reviewsEnabled(),
    getListingDealHistory(slug),
  ]);
  const waysToBuy = (await getFeaturesForSlug(slug)).filter((r) => r.status === "yes" || r.status === "announced");
  const dealHistory = historyIsMeaningful(dealHistoryRaw) ? dealHistoryRaw : null;
  const [feedback, accuracy, verified] = await Promise.all([getFeedbackToday(deals.map((d) => d.id)), getStoreAccuracy(slug, deals), isStoreVerified(slug)]);
  const confirmed: Record<string, number> = Object.fromEntries(Object.entries(feedback).map(([id, t]) => [id, t.yes]));
  const offToday = totalNo(feedback, deals.map((d) => d.id));
  // No deals: did we read the site and find nothing, or not read it at all?
  const cantRead = deals.length === 0 && storeUnreadable(slug, await getRecentScraperRuns());
  const shelf = await getStoreShelf(slug);

  const ct = nowInCT();
  const status = todayOpenStatus(hours, ct);
  const name = listing.name || slug;
  const city = listing.city || cityFromSlug(slug) || null;
  const todayIdx = ct.weekday;

  // LocalBusiness schema (lib/dispensarySchema.ts) — real listing fields
  // only; sameAs is the store's own website, geo only when we have it.
  const schemaImage = storeImageUrl(listing.logo_url, listing.slug);
  const schemaLocal = buildDispensaryLocalBusiness({
    pageUrl: `${brand.url}/dispensary/${slug}`,
    ownHost: brand.domain,
    name,
    alternateName: formerName(slug, name),
    listing,
    image: schemaImage ? schemaImage.replace(/^\//, `${brand.url}/`) : null,
    hours,
    // Stars in search: only from real, approved PuffPrice-user reviews.
    ratingFields:
      reviewStats && reviewStats.review_count > 0
        ? {
            aggregateRating: {
              "@type": "AggregateRating",
              ratingValue: reviewStats.avg_rating,
              reviewCount: reviewStats.review_count,
              bestRating: 5,
              worstRating: 1,
            },
            review: reviews.slice(0, 5).map((r) => ({
              "@type": "Review",
              reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5, worstRating: 1 },
              author: { "@type": "Person", name: r.display_name || "PuffPrice user" },
              datePublished: r.created_at.slice(0, 10),
              ...(r.body ? { reviewBody: r.body } : {}),
            })),
          }
        : undefined,
  });

  // Amenity icons live in <AmenityRow /> per brand spec 2.5; this just
  // tracks whether anything qualifies so the section renders only when
  // there's at least one amenity to show.
  const hasAmenities = [
    listing.delivery,
    listing.online_ordering,
    listing.drive_thru,
    listing.atm_onsite,
    listing.wheelchair_accessible,
    listing.parking,
    listing.loyalty_program,
    listing.accepts_credit,
    listing.cash_only,
  ].some((v) => v === true);

  const newCount = deals.filter((d) => isNewDeal(d.created_at)).length;
  const citySlugStr = city ? city.toLowerCase().trim().replace(/\s+/g, "-") : null;
  // Full-menu dollar figures, as on the homepage tickets (Dec 30, 2026).
  const kitDeals = await kitDealsFor(deals, listing, name, slug, city);
  // The top pick in dollars (Dec 30, 2026; lib/cheapestDeal, rule A): this store's cheapest eighth deal, else its
  // cheapest 1g cart deal, else its cheapest 100mg edible deal (Claude 2: the first type with a priced deal). None
  // priced -> its biggest advertised discount, labeled so.
  const cheapHere = storeCheapestDeal(kitDeals);
  const heroPick = cheapHere?.pick ?? nearestExhale(kitDeals, null);
  const heroId = heroPick?.deal.deal_id || null;
  // Under the ticket: this store's cheapest deal at each other everyday size (Dec 31, 2026; GPT-1: a store page shows
  // the store's own price per size, no overall winner).
  const sizeRows = STORE_SIZES.filter((size) => size !== cheapHere?.size).map((size) => {
    const c = cheapestDealPick(kitDeals, size, null);
    if (!c) return null;
    return { size, label: `Cheapest ${EVERYDAY[size].short} deal at this store`, deal: c.deal, miles: null, count: c.count, stores: c.stores, where: "at this store" };
  });
  const restDeals = kitDeals
    .filter((d) => d.deal_id !== heroId)
    .sort((a, b) => (amountOf(b)?.value || 0) - (amountOf(a)?.value || 0));
  const directions = listing.address1 ? mapsHref([listing.address1, listing.city, listing.state]) : null;
  const menuHref = listing.menu_url || listing.website || null;

  const storeLogoSrc = schemaImage;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaLocal) }} />
      <TrackPage type="store_view" slug={slug} city={city} />

      {/* Dec 30, 2026 art build: Pops hosts every store page (the page's one face); the lone storefront circle is gone. */}
      <Band cast="pops"
        eyebrow={<Link href={citySlugStr ? `/city/${citySlugStr}` : "/deals"} style={{ color: "inherit", textDecoration: "none" }}>{city ? `← ${city} deals` : "← All deals"}</Link>}
        title={name}
        sub={`${listing.address1 ? `${listing.address1.replace(/,\s*IL\s*\d{5}.*$/, "")}${city && !listing.address1.includes(city) ? `, ${city}` : ""}` : city ? `${city}, IL` : "Illinois"}${formerName(slug, name) ? ` · Formerly ${formerName(slug, name)}` : ""}`}
      >
        <div className="g-band-logo">
        {/* The store's own logo, full colour, beside its numbers (not beside its name: Dec 27). */}
        {storeLogoSrc && <StoreAvatar src={storeLogoSrc} name={name} size={52} />}
        <div className="g-stats">
          <span className="g-stat" style={{ color: status.open ? "#9fe3b4" : "#f2b48f", fontWeight: 700 }}>
            <span className={`g-dot${status.open ? "" : " closed"}`} />
            {status.label}
          </span>
          <span className="g-stat"><b>{deals.length}</b> deal{deals.length === 1 ? "" : "s"} today</span>
          {newCount > 0 && <span className="g-stat"><b>{newCount}</b> new since yesterday</span>}
          {dealHistory?.best_discount_pct != null && <span className="g-stat">best seen <b>{dealHistory.best_discount_pct}%</b></span>}
        </div>
        </div>
        <div className="g-sc-actions" style={{ marginTop: 18 }}>
          {directions && (
            <a className="g-btn g-btn-gold g-btn-sm" href={directions} target="_blank" rel="noopener noreferrer" data-track="directions_tap" data-track-slug={slug} data-track-from="store">
              <MapPin size={18} strokeWidth={2.2} /> Directions
            </a>
          )}
          {listing.phone && (
            <a className="g-btn g-btn-ghost g-btn-sm" href={`tel:${listing.phone}`} data-track="call_tap" data-track-slug={slug} data-track-from="store">
              <Phone size={18} strokeWidth={2.2} /> Call
            </a>
          )}
          {menuHref && (
            <a className="g-btn g-btn-ghost g-btn-sm" href={menuHref} target="_blank" rel="noopener noreferrer" data-track={listing.menu_url ? "order_tap" : "website_tap"} data-track-slug={slug} data-track-from="store">
              <MenuIcon size={18} strokeWidth={2.2} /> {listing.menu_url ? "Menu" : "Website"}
            </a>
          )}
          <StarStore slug={slug} name={name} />
        </div>
        {verified && (
          <p className="g-verified">
            <Stamp kind="verified" decorative />
            <span><b>Store-verified.</b> {name} confirmed this listing is theirs. It doesn&apos;t change the ranking: nobody pays to rank.</span>
          </p>
        )}
        {heroPick && (
          <NewTag isNew={isNewDeal((heroPick.deal as { created_at?: string | null }).created_at)}>
            {/* One stamp per card: a new pick shows the New tag, not the checked stamp too. */}
            <HeroTicket deal={heroPick.deal} miles={null} scope="near" label={cheapHere ? `Cheapest ${EVERYDAY[cheapHere.size].short} deal at this store` : "Biggest advertised discount at this store"} notes={cheapHere ? [countLine(cheapHere.pick, cheapHere.size, "at this store"), menuReadLine(cheapHere.pick.deal)] : undefined} status={{ isOpen: status.open, label: status.label }} seal={!isNewDeal((heroPick.deal as { created_at?: string | null }).created_at)} />
          </NewTag>
        )}
        {heroPick && <SizePicks rows={sizeRows} />}
        {newCount > 0 && <NewTodayStyles />}
      </Band>

      <main className="g-page">
        <div className="g-wrap">
          {waysToBuy.length > 0 && (
            <div className="g-block" aria-label="Ways to buy">
              <div className="g-near">
                {waysToBuy.map((w) => (
                  <Link key={w.feature} href={w.feature === "drive_thru" ? "/drive-thru" : w.feature === "medical" ? "/medical" : "/ways-to-buy#compare"} title={w.evidence}>
                    {w.status === "announced" ? "Coming: " : "✓ "}{FEATURE_LABEL[w.feature]}
                  </Link>
                ))}
              </div>
              <details className="g-rest">
                <summary>How we know</summary>
                <ul className="g-note" style={{ paddingLeft: 18 }}>
                  {waysToBuy.map((w) => (
                    <li key={w.feature}>
                      {FEATURE_LABEL[w.feature]}: {w.evidence} (<a href={w.source_url} target="_blank" rel="nofollow noopener noreferrer">store&apos;s site</a>, checked {new Date(w.verified_at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/Chicago" })})
                    </li>
                  ))}
                </ul>
              </details>
            </div>
          )}

          <section className="g-block" aria-label="Active deals">
            <div className="g-eyebrow">On their own site today</div>
            <h2 className="g-display"><Spot name="storefront" size={30} className="g-h2-spot" />{restDeals.length > 0 ? (heroPick ? "More deals here" : "Today's deals") : deals.length > 0 ? "That's the one deal today" : cantRead ? "Check their menu" : "No deal today"}</h2>
            {cantRead ? (
              <div className="g-answer g-empty">
                <Spot name="binoculars" size={72} className="g-empty-spot" />
                <div>
                We can&apos;t read this store&apos;s deals automatically.{" "}
                {menuHref ? (
                  <a href={menuHref} target="_blank" rel="noopener noreferrer" data-track="website_tap" data-track-slug={slug} data-track-from="store-unreadable">
                    Check their menu →
                  </a>
                ) : (
                  <>Check their menu or call the store.</>
                )}
                <div className="g-near" style={{ marginTop: 12 }}>
                  {citySlugStr && <Link href={`/city/${citySlugStr}`}>See deals in {city}</Link>}
                  <Link href="/deals">Every deal today</Link>
                </div>
                </div>
              </div>
            ) : deals.length === 0 ? (
              <div className="g-answer g-empty">
                <Spot name="calendar" size={72} className="g-empty-spot" />
                <div>
                {name} doesn&apos;t have a deal on its own site today. We check daily; watch this store below and we&apos;ll
                email you when one posts.
                <div className="g-near" style={{ marginTop: 12 }}>
                  {citySlugStr && <Link href={`/city/${citySlugStr}`}>See deals in {city}</Link>}
                  <Link href="/deals">Every deal today</Link>
                </div>
                </div>
              </div>
            ) : restDeals.length > 0 ? (
              <div className="g-group">
                <div className="g-lines">
                  {restDeals.slice(0, 8).map((d) => (
                    <DealLine key={d.deal_id} deal={{ ...d, is_new: isNewDeal(d.created_at) }} href={`/deal/${d.deal_id}`} />
                  ))}
                </div>
                {restDeals.length > 8 && (
                  <details className="g-rest">
                    <summary>{restDeals.length - 8} more deals here</summary>
                    <div className="g-lines">
                      {restDeals.slice(8).map((d) => (
                        <DealLine key={d.deal_id} deal={{ ...d, is_new: isNewDeal(d.created_at) }} href={`/deal/${d.deal_id}`} />
                      ))}
                    </div>
                  </details>
                )}
              </div>
            ) : null}
            {dealHistory && (
              <div className="g-near" style={{ marginTop: 14 }}>
                {dayCountsReliable() && <span className="g-chip">{dealHistory.deal_days_30d} of the last 30 days with a deal</span>}
                {dealHistory.typical_discount_pct != null && dealHistory.deal_days_30d > 0 && <span className="g-chip">Typical {dealHistory.typical_discount_pct}% off</span>}
              </div>
            )}
            {deals.length > 0 && <TrustLine />}
            <DealAccuracy accuracy={accuracy} />
            {heroId && (confirmed[heroId] || 0) > 0 && (
              <p className="g-note">✓ {confirmed[heroId]} {confirmed[heroId] === 1 ? "person" : "people"} confirmed the top deal today</p>
            )}
            {offToday > 0 && (
              <p className="g-note">
                {offToday} {offToday === 1 ? "shopper" : "shoppers"} said a deal here was off today (over or a different price). Check the store&apos;s menu before you go.
              </p>
            )}
            <div style={{ marginTop: 14 }}>
              <WatchControl kind="store" slug={slug} storeName={name} />
            </div>
          </section>

          {shelf.items.length > 0 && (
            <section className="g-block" aria-label="Shelf prices here today">
              <div className="g-eyebrow">On their menu today · tax included</div>
              <h2 className="g-display">Is it a deal?</h2>
              <div className="g-hours">
                {shelf.items.map((it) => {
                  const c = shelf.cmp[`${it.ref}|${slug}`];
                  return (
                    <div key={it.ref} className="g-hr" style={{ alignItems: "baseline", gap: 12 }}>
                      <span>
                        Cheapest {REF_DEF[it.ref].short} <span>({REF_DEF[it.ref].size})</span>
                        {c && <><br /><b style={{ fontSize: ".85rem" }}>{usualTag(c)}</b></>}
                        <br />
                        <OrderMenuLink it={it} from="store" />
                      </span>
                      <span style={{ textAlign: "right" }}>
                        {c ? usualLine(c) : `${money(it.otd)} today`}
                      </span>
                    </div>
                  );
                })}
              </div>
              <p className="g-note">
                Puff Prices, tax in, from {name}&apos;s own online menu, read {checkedLabel(shelf.items[0].checkedAt)} Central.{" "}
                {(() => {
                  const c = shelf.items.map((it) => shelf.cmp[`${it.ref}|${slug}`]).find(Boolean);
                  return c ? usualBasis(c) : "We don't have enough days of this store's menu yet to say what's usual, so we don't.";
                })()}{" "}
                <Link href="/cheapest#usual">How we work it out</Link>
              </p>
            </section>
          )}

          <div className="g-two">
          {hours.length > 0 && (
            <section className="g-block" aria-label="Weekly hours">
              <div className="g-eyebrow">When to go</div>
              <h2 className="g-display"><Spot name="calendar" size={30} className="g-h2-spot" />Hours</h2>
              <div className="g-hours">
                {DAY_NAMES.map((day, i) => {
                  const row = hours.find((h) => h.weekday === i);
                  const isToday = i === todayIdx;
                  const closed = !row || row.is_closed || !row.opens_at || !row.closes_at;
                  return (
                    <div key={day} className={`g-hr${isToday ? " today" : ""}`}>
                      <span>{day}{isToday ? " · today" : ""}</span>
                      <span>{closed ? "Closed" : `${formatTime(row!.opens_at)} – ${formatTime(row!.closes_at)}`}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Dec 29, 2026 (Matthew: "Hide them"): the written store descriptions
              (parking, payment, pre-order...) aren't sourced or re-checked, so
              they're off the page; the text stays in master_listings. */}
          {SHOW_STORE_PROSE && (listing.long_description || listing.short_description) && (
            <section className="g-block" aria-label={`About ${name}`}>
              <div className="g-eyebrow">The store</div>
              <h2 className="g-display"><Spot name="pin" size={30} className="g-h2-spot" />About {name}</h2>
              <p className="g-answer" style={{ borderLeftColor: "var(--g-line-ink)" }}>{stripRatingClaims(stripStaleDealClaims(listing.long_description || listing.short_description))}</p>
            </section>
          )}

          </div>

          {hasAmenities && (
            <section className="g-block" aria-label="Amenities">
              <div className="g-eyebrow">Good to know</div>
              <AmenityRow listing={listing} variant="pill" />
            </section>
          )}

          <div className="g-block">
            <ReviewsSection slug={slug} name={name} reviews={reviews} stats={reviewStats} enabled={reviewsOn} />
          </div>

          <p className="g-block g-note">
            Own {name}? <Link href={`/claim/${slug}`}>Claim this listing</Link>
          </p>
        </div>
      </main>
    </>
  );
}
