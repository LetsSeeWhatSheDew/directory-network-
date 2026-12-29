// GET /og/deal/<uuid> — the link preview for one deal page (1200×630):
// the saving, the product and the store, on the cream coupon.
//
// No leaf in this image. Illinois cannabis advertising rules bar pictures of
// the leaf or bud, and a shared deal link is advertising, so this route does
// NOT use shared.tsx's Backdrop or Wordmark (they once drew the leaf; now the pre-roll mark).
// Text and the coupon only.
//
// Real data only: a deal we can't read (retired, out of scope, bad id) gets a
// plain "Central Illinois deals" card instead of an invented number.
import { ImageResponse } from "next/og";
import { C, loadFonts, IMG_HEADERS } from "../../shared";
import { amountOf, productOf, cleanDealTitle, type ExDeal } from "../../../../lib/exhale";
import { displayDispensaryName } from "../../../../lib/dispensaryName";
import { isInCentralIL } from "../../../../lib/visibility";
import { otdParts } from "../../../../lib/otd";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// The wink seal (Dec 27, 2026): stamped on the coupon only when we read the
// deal on the store's own site today, same rule as the site (checkedToday).
let sealUri: string | null = null;
function seal(): string | null {
  if (sealUri) return sealUri;
  try {
    sealUri = `data:image/png;base64,${readFileSync(join(process.cwd(), "app/og/wink-seal.png")).toString("base64")}`;
  } catch {
    sealUri = null;
  }
  return sealUri;
}
function isToday(iso: string | null): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  const f = (x: Date) => x.toLocaleDateString("en-US", { timeZone: "America/Chicago" });
  return f(d) === f(new Date());
}

export const runtime = "nodejs";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hnbjufmtmrhexmdrfubw.supabase.co";
const ANON =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhuYmp1Zm10bXJoZXhtZHJmdWJ3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ3NzQ3MTksImV4cCI6MjA4MDM1MDcxOX0.-HzY9AayfTnAKAEwKNovWgFCxdYJkwEPptzR7DHj300";
const H = { apikey: ANON, Authorization: `Bearer ${ANON}` };

// The deal page's cream coupon (.savings-block / .g-ticket): cream stock,
// forest type, gold-ink label, dashed perforation.
const CREAM = "#F4EAD5";
const FOREST = "#10291C";
const GOLD_INK = "#7A5214";
const INK_2 = "#3C4A40";

type Row = {
  id: string;
  title: string | null;
  listing_slug: string | null;
  discount_value: number | null;
  discount_unit: string | null;
  discount_type: string | null;
  category: string | null;
  verified_at: string | null;
  source: string | null;
};
type Listing = { name: string | null; city: string | null };

async function load(id: string): Promise<{ deal: Row; listing: Listing } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  try {
    const dr = await fetch(
      `${SUPABASE_URL}/rest/v1/deals?id=eq.${id}&project_tag=eq.green&is_active=eq.true&select=id,title,listing_slug,discount_value,discount_unit,discount_type,category,verified_at,source&limit=1`,
      { headers: H, next: { revalidate: 900, tags: ["deals"] } },
    );
    if (!dr.ok) return null;
    const deal = ((await dr.json()) as Row[])[0];
    if (!deal?.listing_slug) return null;
    const lr = await fetch(
      `${SUPABASE_URL}/rest/v1/master_listings?slug=eq.${encodeURIComponent(deal.listing_slug)}&project_tag=eq.green&is_active=eq.true&select=name,city&limit=1`,
      { headers: H, next: { revalidate: 3600, tags: ["listings"] } },
    );
    if (!lr.ok) return null;
    const listing = ((await lr.json()) as Listing[])[0];
    if (!listing || !isInCentralIL(listing.city)) return null;
    return { deal, listing };
  } catch {
    return null;
  }
}

function clip(s: string, n: number) {
  return s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s;
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [fonts, got] = await Promise.all([loadFonts(), load(id)]);
  const W = 1200, Hh = 630;

  const ex: ExDeal | null = got
    ? { ...got.deal, deal_title: got.deal.title, name: got.listing.name, city: got.listing.city }
    : null;
  const amount = ex ? amountOf(ex) : null;
  const title = got?.deal.title ? cleanDealTitle(got.deal.title) : "";
  const product = ex ? clip(productOf(ex) || title || got?.deal.category || "Today's deal", 60) : "";
  const store = got
    ? displayDispensaryName({ name: got.listing.name, slug: got.deal.listing_slug, listing_slug: got.deal.listing_slug })
    : null;
  const city = got?.listing.city || null;
  const otd = ex ? otdParts({ ...ex, listing_slug: got?.deal.listing_slug }) : null;
  const sealed = !!got && got.deal.source !== "store_submitted" && isToday(got.deal.verified_at);
  const sealSrc = sealed ? seal() : null;

  const wordmark = (
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <div style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: C.canopy, display: "flex" }} />
      <span style={{ fontFamily: "Sans", fontWeight: 700, fontSize: 40, letterSpacing: "-0.02em", color: C.ink, lineHeight: 1 }}>PuffPrice</span>
    </div>
  );

  // The cream coupon. Big saving when the deal states one; otherwise the deal's own words.
  const coupon = (
    <div
      style={{
        width: 460, height: 460, display: "flex", flexDirection: "column", position: "relative",
        backgroundColor: CREAM, borderRadius: 34, border: `3px dashed ${GOLD_INK}`, color: FOREST,
      }}
    >
      {sealSrc && (
        <div style={{ position: "absolute", top: -34, right: -30, width: 112, height: 112, borderRadius: 56, backgroundColor: CREAM, border: "4px solid #D9AC4F", display: "flex", alignItems: "center", justifyContent: "center", transform: "rotate(8deg)" }}>
          <img src={sealSrc} width={92} height={92} alt="" />
        </div>
      )}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flex: 1, padding: "30px 34px 18px", textAlign: "center" }}>
        <span style={{ fontSize: 17, letterSpacing: "0.24em", textTransform: "uppercase", color: GOLD_INK, fontWeight: 700 }}>
          {got ? (amount ? `You're saving${amount.upTo ? " up to" : ""}` : "Deal at the store") : "Central Illinois"}
        </span>
        {got && amount ? (
          <div style={{ display: "flex", alignItems: "baseline", marginTop: 10 }}>
            <span style={{ fontWeight: 700, fontSize: amount.big.length > 3 ? 128 : 150, letterSpacing: "-0.055em", lineHeight: 1 }}>{amount.big}</span>
            <span style={{ fontWeight: 600, fontSize: 34, marginLeft: 10, color: GOLD_INK }}>off</span>
          </div>
        ) : (
          <span style={{ fontFamily: "Serif", fontSize: got ? 52 : 60, lineHeight: 1.05, marginTop: 14 }}>
            {got ? clip(title || product, 44) : "Deals checked every morning"}
          </span>
        )}
      </div>
      <div style={{ display: "flex", borderTop: `2px dashed ${GOLD_INK}`, margin: "0 26px" }} />
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "18px 30px 28px", textAlign: "center" }}>
        <span style={{ fontSize: 24, color: FOREST, fontWeight: 600, lineHeight: 1.25 }}>
          {got ? (amount ? clip(product, 46) : "Seen on the store's own site") : "on the stores' own sites"}
        </span>
        {otd ? (
          <div style={{ display: "flex", marginTop: 12, borderRadius: 8, border: `2px solid ${FOREST}`, overflow: "hidden" }}>
            <span style={{ display: "flex", alignItems: "center", backgroundColor: FOREST, color: CREAM, fontSize: 15, fontWeight: 700, letterSpacing: "0.16em", textTransform: "uppercase", padding: "6px 12px" }}>Your Puff Price</span>
            <span style={{ display: "flex", alignItems: "baseline", gap: 8, padding: "5px 12px", color: FOREST }}>
              <span style={{ fontSize: 24, fontWeight: 700 }}>{otd.value}</span>
              <span style={{ fontSize: 16, color: INK_2 }}>{otd.note}</span>
            </span>
          </div>
        ) : (
          <span style={{ fontSize: 18, color: INK_2, marginTop: 6 }}>The counter always has the final word.</span>
        )}
      </div>
    </div>
  );

  return new ImageResponse(
    (
      <div
        style={{
          width: W, height: Hh, display: "flex", position: "relative", overflow: "hidden",
          backgroundColor: C.paper, fontFamily: "Sans", color: C.ink,
          backgroundImage: "linear-gradient(135deg, rgba(217,172,79,0.16) 0%, rgba(16,41,28,0) 55%)",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "58px 0 52px 72px", width: 640, height: Hh }}>
          {wordmark}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 18, letterSpacing: "0.26em", textTransform: "uppercase", color: C.body, fontWeight: 500 }}>
              {city ? `Deal in ${city}, IL` : "Central Illinois deals"}
            </span>
            <span style={{ fontFamily: "Serif", fontSize: store && store.length > 26 ? 56 : 68, lineHeight: 1.02, color: C.ink, marginTop: 16 }}>
              {store ? clip(store, 44) : "Best Bud For Your Buck$."}
            </span>
            <span style={{ fontSize: 27, color: C.body, marginTop: 18, lineHeight: 1.3 }}>
              {got ? (sealed ? "Checked on the store's own site today. Directions, hours and the full deal at puffprice.com." : "Checked on the store's own site. Directions, hours and the full deal at puffprice.com.") : "Every deal checked on the stores' own sites."}
            </span>
          </div>
          <span style={{ fontFamily: "Mono", fontSize: 20, color: C.muted }}>puffprice.com · Nobody pays us to rank. 21+.</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: W - 640, height: Hh }}>{coupon}</div>
      </div>
    ),
    { width: W, height: Hh, fonts, headers: got ? IMG_HEADERS : { "Cache-Control": "public, max-age=0, s-maxage=60" } },
  );
}
