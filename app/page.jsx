import { brand } from "../lib/brand";
import GoldHome, { GoldFaq } from "./components/gold/GoldHome";
import { getGoldHome } from "../lib/home/goldData";
import { withMenuTotals } from "../lib/menuDealTotals";
import { withDealMoney } from "../lib/dealMoneyHome";
import { getServerLocation } from "../lib/location";
import { getStarredSlugs } from "../lib/stars";
import { getCheapestBoard, cityCenter, REF_UNITS } from "../lib/menuPrices";
import { CENTRAL_IL_PUBLIC_CITIES } from "../lib/constants/regions";

// Price check (Nov 28): the cheapest eighth / cart / gummies at each store near
// the visitor's town, shown below the deals (the deal coupon stays the hero). Distances run from the same point the deal cards use (the
// saved GPS point, else the town center), so a store reads the same miles
// everywhere. No town yet → all of Central Illinois (Dec 29, 2026; was Peoria),
// with a pointer to pick a town.
async function getPriceHero(loc, unitParam) {
  const saved = loc?.city ? CENTRAL_IL_PUBLIC_CITIES.find((c) => c.name.toLowerCase() === loc.city.toLowerCase()) : null;
  const unit = REF_UNITS.includes(unitParam) ? unitParam : "eighth";
  // Dec 29, 2026: no town picked = the whole region, same as the deals above it
  // (was Peoria, which mixed a local price box into a regional page).
  if (!saved) {
    const region = await getCheapestBoard().catch(() => null);
    return region ? { board: region, unit, city: "Central Illinois", guessed: true, region: true } : null;
  }
  const town = saved;
  const point =
    typeof loc?.lat === "number" && typeof loc?.lng === "number" ? { lat: loc.lat, lng: loc.lng } : cityCenter(town.slug);
  if (!point) return null;
  const board = await getCheapestBoard({ nearCity: town.slug, origin: point }).catch(() => null);
  return board ? { board, unit, city: town.name, guessed: !saved } : null;
}

// Home (Gold Leaf, 2026-11-11): the best deal near you as a coupon, a short
// row of runners-up, the visual category menu, towns, free alerts, and the
// FAQ that backs FAQ_SCHEMA. Header and footer come from app/layout.tsx.

export const metadata = {
  // The layout's "%s | PuffPrice" template doesn't apply to a page in the
  // same segment as the root layout, so the brand goes in by hand here.
  title: { absolute: `Dispensary & Weed Deals Today in Central Illinois | ${brand.name}` },
  description:
    "Today's dispensary deals in Peoria, Bloomington-Normal, Champaign-Urbana, Pekin and Springfield, checked on each store's own site twice a day. Free, no account, and nobody pays to rank.",
  alternates: { canonical: brand.url },
  // Live link preview: today's longest exhale (app/og/today), refreshed through the day.
  openGraph: {
    title: "Best Bud For Your Buck$ | PuffPrice",
    description: "Central Illinois dispensary deals, checked on the stores' own sites daily.",
    url: brand.url,
    siteName: brand.name,
    images: [{ url: `${brand.url}/og/today?size=og`, width: 1200, height: 630, alt: "The best cannabis deal near you on PuffPrice" }],
    type: "website",
  },
  twitter: { card: "summary_large_image", images: [`${brand.url}/og/today?size=og`] },
};

export const revalidate = 900;

const FAQ_ENTRIES = [
  {
    q: "How do I find dispensary deals near me in Central Illinois?",
    a: "Allow location access or select your city and you'll see the cheapest active dispensary deals in your area. Each deal shows the offer the store posted and which Central Illinois dispensary is running it. When the store lists an item price, we show it; when it doesn't, we don't guess.",
  },
  {
    q: "How often are deals updated?",
    a: "We check each store's own site several times a day where its menu can be read. A deal we can't re-confirm for 72 hours is marked as waiting on a check, and after 7 days without a confirmation it comes down on its own. A deal with an end date comes down when it ends.",
  },
  {
    q: "Is PuffPrice free to use?",
    a: "Yes. Browsing deals and every alert is free, with no account required. Stores can't pay to rank.",
  },
  {
    q: "Which Central Illinois cities does PuffPrice cover?",
    a: "Peoria and East Peoria, Bloomington-Normal, Champaign-Urbana, Pekin, Peoria Heights, and Springfield — the Central Illinois markets where licensed dispensaries are operating today. If you're in a smaller Central IL town, the nearest licensed dispensary is usually 5–15 minutes from one of those metros.",
  },
];

const FAQ_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ_ENTRIES.map((e) => ({
    "@type": "Question",
    name: e.q,
    acceptedAnswer: { "@type": "Answer", text: e.a },
  })),
};

// Organization schema — identifies the brand entity to Google's Knowledge
// Graph and to AI crawlers (Zone 4 goal: be the source cited for IL
// cannabis deals). Every field is real data sourced from lib/brand.ts;
// areaServed is the locked Central Illinois public scope, not a claim of
// statewide coverage. No fabricated ratings, founders, or addresses.
const ORG_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": `${brand.url}/#organization`,
  name: brand.name,
  url: brand.url,
  logo: `${brand.url}/apple-touch-icon.png`,
  description: brand.description,
  email: brand.supportEmail,
  areaServed: { "@type": "AdministrativeArea", name: "Central Illinois" },
  sameAs: [`https://twitter.com/${brand.social.twitter.replace("@", "")}`],
};

// WebSite schema — names the site entity (Google site name, AI entity
// resolution) and declares the real /search?q= endpoint (app/search/page.tsx).
const WEBSITE_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${brand.url}/#website`,
  name: brand.name,
  url: brand.url,
  description: brand.description,
  inLanguage: "en-US",
  publisher: { "@id": `${brand.url}/#organization` },
  potentialAction: {
    "@type": "SearchAction",
    target: { "@type": "EntryPoint", urlTemplate: `${brand.url}/search?q={search_term_string}` },
    "query-input": "required name=search_term_string",
  },
};

// Prefer user-city deals when we know the city; otherwise fall back to the
// statewide list. Haversine scoring would be ideal but only 1 of 61 IL
// dispensaries has lat/lng populated — city-match is the strongest signal
// we have until the Google Places backfill runs.

export default async function HomePage({ searchParams }) {
  const sp = (await searchParams) || {};
  // The location cookie is instant; the deals and the price check then load side by side.
  const loc = await getServerLocation();
  const [data, price, starred] = await Promise.all([getGoldHome(async (ds) => withDealMoney(await withMenuTotals(ds))), getPriceHero(loc, sp.unit), getStarredSlugs()]);
  const origin = loc ? { city: loc.city, lat: loc.lat ?? null, lng: loc.lng ?? null } : null;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ORG_SCHEMA) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(WEBSITE_SCHEMA) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_SCHEMA) }} />
      <GoldHome data={data} origin={origin} price={price} starred={starred} gps={loc?.source === "gps"} faq={<GoldFaq entries={FAQ_ENTRIES} inline />} />
    </>
  );
}
