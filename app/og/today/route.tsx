// GET /og/today — the daily share image.
//   ?size=post (1080×1350, default) | story (1080×1920) | og (1200×630)
//   ?theme=day (default) | night
// Live data, refreshed every 15 minutes. Since Dec 31, 2026 it leads with
// today's Deal of the Day (lib/dealOfTheDay: the cheapest eighth deal by Puff
// Price, else the biggest advertised discount, labeled so), the same deal as
// /deal-of-the-day, the homepage with no location and the daily post. If
// nothing qualifies, the coupon shows the true deal count instead of inventing
// a number.
import { ImageResponse } from "next/og";
import { amountOf, productOf, storeName, cleanDealTitle } from "../../../lib/exhale";
import { getDealOfTheDay, dotdCopy, dollarOf } from "../../../lib/dealOfTheDay";
import { C, loadFonts, todayLabel, Wordmark, Backdrop, Orb, PickFace, IMG_HEADERS } from "../shared";

export const runtime = "nodejs";

const SIZES = { post: [1080, 1350], story: [1080, 1920], og: [1200, 630] } as const;

export async function GET(req: Request) {
  const u = new URL(req.url);
  const want = u.searchParams.get("size") || "post";
  const size = (Object.hasOwn(SIZES, want) ? want : "post") as keyof typeof SIZES;
  const night = u.searchParams.get("theme") === "night";
  const [W, H] = SIZES[size];
  const [fonts, r] = await Promise.all([loadFonts(), getDealOfTheDay()]);
  const unknown = r.status === "unknown";
  const n = r.status === "unknown" ? { deals: 0, stores: 0 } : { deals: r.live, stores: r.stores };
  const ink = night ? C.nInk : C.ink, body = night ? C.nBody : C.body, muted = night ? C.nMuted : C.muted;
  const accent = night ? C.mint : C.canopy;
  const dollarPick = r.status === "ok" && !!r.cheapest;
  const pick = r.status === "ok" ? dotdCopy(r.pick, dollarPick) : null;
  const more = r.status === "ok" ? r.runnersUp : [];
  const orbW = size === "og" ? 470 : size === "story" ? 800 : 700;

  const orbInner = pick && r.status === "ok" ? (
    <PickFace
      label={pick.label}
      dollar={dollarPick ? pick.dollar : null}
      saving={r.amount ? r.amount.big : null}
      upTo={!!r.amount?.upTo}
      product={dollarPick ? pick.title : pick.product}
      store={pick.store}
      w={orbW}
    />
  ) : (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
      {unknown ? (
        <span style={{ fontFamily: "Serif", fontSize: 72, color: accent }}>Checked daily</span>
      ) : (
        <span style={{ fontFamily: "Mono", fontSize: 160, color: accent }}>{n.deals}</span>
      )}
      <span style={{ fontSize: 30, color: body }}>{unknown ? "on the stores' own sites" : "deals checked this morning"}</span>
    </div>
  );

  if (size === "og") {
    return new ImageResponse(
      (
        <Backdrop w={W} h={H} night={night}>
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "60px 0 56px 72px", width: 640, height: H }}>
            <Wordmark size={44} night={night} />
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", flexDirection: "column", fontFamily: "Serif", fontSize: 78, lineHeight: 1.0, color: ink }}>
                <span>Best Bud For</span>
                <span style={{ fontStyle: "italic", color: accent }}>Your Buck$.</span>
              </div>
              <div style={{ fontSize: 26, color: body, marginTop: 24, lineHeight: 1.35 }}>
                {unknown ? "Central Illinois deals, checked on the stores' own sites daily." : `${n.deals} Central Illinois deals, checked on the stores' own sites daily.`}
              </div>
            </div>
            <div style={{ fontFamily: "Mono", fontSize: 22, color: muted }}>puffprice.com</div>
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: W - 640, height: H }}>
            <Orb size={orbW} night={night}>{orbInner}</Orb>
          </div>
        </Backdrop>
      ),
      { width: W, height: H, fonts, headers: unknown ? { "Cache-Control": "public, max-age=0, s-maxage=60" } : IMG_HEADERS }
    );
  }

  const story = size === "story";
  return new ImageResponse(
    (
      <Backdrop w={W} h={H} night={night}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: W, height: H, padding: story ? "120px 72px 110px" : "64px 72px 56px" }}>
          <div style={{ display: "flex", width: "100%", justifyContent: "space-between", alignItems: "center" }}>
            <Wordmark size={46} night={night} />
            <span style={{ fontFamily: "Mono", fontSize: 24, color: muted }}>{todayLabel()}</span>
          </div>
          <div style={{ display: "flex", marginTop: story ? 110 : 36 }}>
            <Orb size={orbW} night={night}>{orbInner}</Orb>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", fontFamily: "Serif", fontSize: story ? 64 : 54, lineHeight: 1.05, color: ink, marginTop: story ? 60 : 20, textAlign: "center" }}>
            <span>Best Bud For</span>
            <span style={{ fontStyle: "italic", color: accent }}>Your Buck$.</span>
          </div>
          {more.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", width: "100%", marginTop: story ? 70 : 30, gap: 12 }}>
              {more.slice(0, story ? 3 : 2).map((d, i) => {
                const dl = dollarPick ? dollarOf(d) : null;
                const a = amountOf(d);
                const pill = dl ? `${dl.num} ${dl.label.includes("tax in") ? "tax in" : "before tax"}` : a ? `Save ${a.upTo ? "up to " : ""}${a.big}` : "";
                return (
                  <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: night ? C.nSurface : C.surface, border: `1px solid ${night ? "rgba(168,230,191,.14)" : C.border}`, borderRadius: 26, padding: "20px 26px" }}>
                    <div style={{ display: "flex", flexDirection: "column" }}>
                      <span style={{ fontSize: 28, fontWeight: 600, color: ink }}>{storeName(d)}{d.city && !storeName(d).toLowerCase().includes(String(d.city).toLowerCase()) ? ` · ${d.city}` : ""}</span>
                      <span style={{ fontSize: 23, color: body, marginTop: 2 }}>{(dl ? cleanDealTitle(d.deal_title) : productOf(d)).slice(0, 44)}</span>
                    </div>
                    {pill && <span style={{ fontSize: 26, fontWeight: 700, padding: "10px 18px", borderRadius: 999, background: C.firefly, color: "#10291C" }}>{pill}</span>}
                  </div>
                );
              })}
            </div>
          )}
          <div style={{ display: "flex", flex: 1 }} />
          <div style={{ display: "flex", width: "100%", justifyContent: "space-between", alignItems: "center", fontSize: 22, color: muted }}>
            <span style={{ fontFamily: "Mono" }}>{unknown ? "puffprice.com" : `${n.deals} deals · ${n.stores} stores · puffprice.com`}</span>
            <span>Nobody pays us to rank. 21+.</span>
          </div>
        </div>
      </Backdrop>
    ),
    { width: W, height: H, fonts, headers: unknown ? { "Cache-Control": "public, max-age=0, s-maxage=60" } : IMG_HEADERS }
  );
}
