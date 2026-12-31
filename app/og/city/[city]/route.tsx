// GET /og/city/peoria — the link preview for a city page (1200×630).
// Since Dec 31, 2026 it leads with the town page's own ticket: the cheapest eighth
// deal in town by Puff Price (lib/cheapestDeal townCheapestDeal, the same function
// as the page), else the biggest advertised discount, open stores first (the
// page's pickOpenFirst), labeled so. A slug that isn't one of our towns gets
// today's Deal of the Day. Live data only.
import { ImageResponse } from "next/og";
import { C, loadFonts, CITY_SLUGS, Wordmark, Backdrop, Orb, PickFace, IMG_HEADERS } from "../../shared";
import { readLiveDealsWithMoney, pickDealOfTheDay, isLive, dotdCopy, dollarOf, type LiveDeal } from "../../../../lib/dealOfTheDay";
import { townCheapestDeal } from "../../../../lib/cheapestDeal";
import { getOpenBySlug, pickOpenFirst } from "../../../../lib/home/goldData";
import { amountOf, productOf, storeWithCity, cleanDealTitle } from "../../../../lib/exhale";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ city: string }> }) {
  const { city: slug } = await params;
  const city = CITY_SLUGS[slug.toLowerCase()] || "Central Illinois";
  const scoped = city === "Central Illinois" ? null : city;
  const [fonts, got, open] = await Promise.all([loadFonts(), readLiveDealsWithMoney(), scoped ? getOpenBySlug().catch(() => ({})) : Promise.resolve({})]);
  const unknown = got === null;
  const now = Date.now();
  const live = (got || []).filter((d) => isLive(d, now));
  const pool = scoped ? live.filter((d) => String(d.city || "").toLowerCase() === scoped.toLowerCase()) : live;
  const n = { deals: pool.length, stores: new Set(pool.map((d) => d.listing_slug || d.slug)).size };

  // The pick: the town page's own rule, or Deal of the Day for Central IL.
  let deal: LiveDeal | null = null;
  let cheapest = false;
  if (scoped) {
    const cheap = townCheapestDeal(pool, scoped);
    if (cheap) {
      deal = cheap.deal;
      cheapest = true;
    } else {
      deal = (pickOpenFirst(pool, { city: scoped }, open)?.deal as LiveDeal | undefined) ?? null;
    }
  } else if (got) {
    const r = pickDealOfTheDay(got, { now });
    if (r.status === "ok") {
      deal = r.pick;
      cheapest = !!r.cheapest;
    }
  }
  const c = deal ? dotdCopy(deal, cheapest) : null;
  const a = deal ? amountOf(deal) : null;
  const dollar = deal && cheapest ? dollarOf(deal) : null;

  const W = 1200, H = 630;
  return new ImageResponse(
    (
      <Backdrop w={W} h={H}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "60px 0 56px 72px", width: 640, height: H }}>
          <Wordmark size={44} />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 18, letterSpacing: "0.26em", textTransform: "uppercase", color: C.body, fontWeight: 500 }}>{`${city} · dispensary deals`}</div>
            <div style={{ display: "flex", flexDirection: "column", fontFamily: "Serif", fontSize: 76, lineHeight: 1.0, marginTop: 18, color: C.ink }}>
              <span>Best Bud For</span>
              <span style={{ fontStyle: "italic", color: C.canopy }}>Your Buck$.</span>
            </div>
            <div style={{ fontSize: 26, color: C.body, marginTop: 24, lineHeight: 1.35 }}>
              {!unknown && n.deals > 0
                ? `${n.deals} deal${n.deals === 1 ? "" : "s"} at ${n.stores} ${city} store${n.stores === 1 ? "" : "s"}, checked on their own sites daily.`
                : `Every ${city} store, checked on its own site daily.`}
            </div>
          </div>
          <div style={{ fontFamily: "Mono", fontSize: 22, color: C.muted }}>{`puffprice.com/city/${slug}`}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: W - 640, height: H }}>
          <Orb size={470}>
            {deal && c && (dollar || a) ? (
              <PickFace
                label={c.label}
                dollar={dollar}
                saving={a ? a.big : null}
                upTo={!!a?.upTo}
                product={dollar ? cleanDealTitle(deal.deal_title) : productOf(deal)}
                store={storeWithCity(deal)}
                w={470}
              />
            ) : (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
                <span style={{ fontFamily: unknown ? "Serif" : "Mono", fontSize: unknown ? 54 : 110, color: C.canopy }}>{unknown ? "Checked daily" : String(n.deals)}</span>
                <span style={{ fontSize: 22, color: C.body }}>{unknown ? "on each store's own site" : "deals checked this morning"}</span>
              </div>
            )}
          </Orb>
        </div>
      </Backdrop>
    ),
    { width: W, height: H, fonts, headers: unknown ? { "Cache-Control": "public, max-age=0, s-maxage=60" } : IMG_HEADERS }
  );
}
