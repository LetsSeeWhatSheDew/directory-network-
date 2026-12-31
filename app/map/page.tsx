import LoadingPuff from "../components/LoadingPuff";
import Link from "next/link";
import MapClient from "./MapClient";
import { cityFromSlug } from "@/lib/cityNormalize";

import { brand } from "@/lib/brand";
const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  "https://hnbjufmtmrhexmdrfubw.supabase.co";
const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhuYmp1Zm10bXJoZXhtZHJmdWJ3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ3NzQ3MTksImV4cCI6MjA4MDM1MDcxOX0.-HzY9AayfTnAKAEwKNovWgFCxdYJkwEPptzR7DHj300";

export const revalidate = 600;

export const metadata = {
  alternates: { canonical: `${brand.url}/map` },
  title: "Central Illinois cannabis map — every dispensary + live deals",
  description:
    "Every Central Illinois cannabis dispensary on one map. Green pins mark live deals. Click any pin to see that store's biggest advertised discount today.",
};

type Listing = {
  slug: string;
  name: string | null;
  city: string | null;
  lat: number | null;
  lng: number | null;
};

type Deal = {
  listing_slug: string;
  deal_title: string;
  category: string | null;
  discount_value: number | null;
  discount_unit: string | null;
};

async function getListings(): Promise<Listing[]> {
  // Column names are lat/lng, NOT latitude/longitude — wrong column names
  // were 400ing the PostgREST query and emptying the map silently.
  try {
    // Central IL scope — the map publicly surfaces the 12-city
    // allow-list only; out-of-scope dispensaries stay in the DB but
    // never receive a pin.
    const CIL_CITY_IN_LIST = `("Peoria","East Peoria","Peoria Heights","Pekin","Bartonville","Morton","Washington","Bloomington","Normal","Champaign","Urbana","Springfield")`;
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/master_listings?select=slug,name,city,lat,lng&project_tag=eq.green&state=eq.IL&is_active=eq.true&city=in.${encodeURIComponent(CIL_CITY_IN_LIST)}&lat=not.is.null&limit=500`,
      {
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
        next: { revalidate: 600 },
      }
    );
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

async function getDeals(): Promise<Deal[]> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/deals?select=listing_slug,title,category,discount_value,discount_unit&is_active=eq.true&project_tag=eq.green&limit=1000`,
      {
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
        next: { revalidate: 600 },
      }
    );
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data)) return [];
    return data.map((d: Record<string, unknown>) => ({
      listing_slug: d.listing_slug as string,
      deal_title: d.title as string,
      category: d.category as string | null,
      discount_value: d.discount_value as number | null,
      discount_unit: d.discount_unit as string | null,
    }));
  } catch {
    return [];
  }
}

export default async function MapPage() {
  const [listings, deals] = await Promise.all([getListings(), getDeals()]);
  // Each store's biggest advertised discount (highest discount_value); not the dollar pick (lib/cheapestDeal).
  const bestDeal: Record<string, Deal> = {};
  for (const d of deals) {
    const cur = bestDeal[d.listing_slug];
    if (!cur || (d.discount_value ?? 0) > (cur.discount_value ?? 0)) {
      bestDeal[d.listing_slug] = d;
    }
  }

  const points = listings
    .filter((l) => l.lat && l.lng)
    .map((l) => ({
      slug: l.slug,
      name: l.name || l.slug,
      city: l.city || cityFromSlug(l.slug) || "",
      lat: Number(l.lat),
      lng: Number(l.lng),
      deal: bestDeal[l.slug] || null,
    }));

  return (
    <>
      <style>{`
        *{box-sizing:border-box;margin:0;padding:0}
        html,body{height:100%;font-family:var(--font-display), system-ui, sans-serif;background:var(--pp-paper)}
        .nav{display:flex;justify-content:space-between;align-items:center;padding:14px 28px;background:var(--pp-surface);border-bottom:1px solid var(--pp-border)}
        .logo{color:var(--pp-ink);text-decoration:none;font-weight:700;letter-spacing:-.02em}
        .logo span{color:var(--pp-signal)}
        .back{font-size:.82rem;color:var(--pp-muted);text-decoration:none;font-family:var(--font-body)}
        .back:hover{color:var(--pp-ink)}
        .map-list-link{position:absolute;left:50%;bottom:22px;transform:translateX(-50%);z-index:500;display:inline-flex;align-items:center;min-height:48px;padding:0 20px;border-radius:999px;background:#10291C;color:#F4EAD5;font-weight:700;font-size:15px;text-decoration:none;white-space:nowrap;box-shadow:0 10px 30px rgba(0,0,0,.25)}
        .map-shell{position:relative;width:100%;height:calc(100vh - 60px);min-height:520px;background:var(--pp-border)}
        .map-loading{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:var(--pp-border);font-family:var(--font-body);color:var(--pp-body);z-index:1;pointer-events:none}
      `}</style>

      {/* The map is the page; this heading is for crawlers and screen readers. */}
      <h1 className="sr-only">Central Illinois cannabis dispensary map</h1>

      {/* When we have fewer than 3 geocoded dispensaries there's nothing
          a map adds over the list view — most dispensaries have null
          lat/lng until the Google Places backfill runs. Show a prominent
          link to /dispensaries rather than an empty map. */}
      {points.length < 3 ? (
        <div
          style={{
            padding: "64px 28px",
            textAlign: "center",
            fontFamily: "var(--font-body)",
            background: "var(--pp-surface)",
            borderTop: "1px solid var(--pp-border)",
          }}
        >
          <h2
            style={{
              fontSize: "1.5rem",
              color: "var(--pp-ink)",
              fontFamily: "var(--font-display), system-ui, sans-serif",
              marginBottom: 10,
              letterSpacing: "-0.02em",
            }}
          >
            Map view coming soon
          </h2>
          <p style={{ color: "var(--pp-muted)", marginBottom: 22, maxWidth: 480, margin: "0 auto 22px", lineHeight: 1.5 }}>
            We&apos;re adding map pins for every Central Illinois dispensary. Browse the full list below while we finish geocoding.
          </p>
          <Link
            href="/dispensaries"
            style={{
              display: "inline-block",
              background: "var(--pp-btn)",
              color: "var(--pp-btn-fg)",
              border: "1px solid var(--pp-btn-border)",
              padding: "12px 28px",
              borderRadius: 10,
              textDecoration: "none",
              fontWeight: 700,
              fontSize: ".95rem",
            }}
          >
            Browse all Central IL dispensaries →
          </Link>
        </div>
      ) : (
        <div className="map-shell">
          {/* On a phone the map is the whole screen: keep a way to the list. */}
          <Link href="/deals" className="map-list-link">See today&apos;s deals as a list →</Link>
          {/* Baseline loader rendered at the page level so the user sees
              feedback even if Leaflet fails to download. MapClient paints
              on top of this as soon as tiles arrive. */}
          <div className="map-loading">
            <LoadingPuff label="Loading the map…" />
          </div>
          <MapClient points={points} />
        </div>
      )}
    </>
  );
}
