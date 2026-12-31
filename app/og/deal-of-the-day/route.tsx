// GET /og/deal-of-the-day — today's deal of the day as a share image.
//   ?size=og (1200×630 link preview, default) | post (1080×1350 Instagram portrait)
//   ?theme=day (default) | night
//   ?download=1  sends it as a file (the /deal-of-the-day download buttons)
// Selection: lib/dealOfTheDay.ts, the same pick as the page, the homepage with no
// location, /og/today, the daily post, llms-full.txt and the MCP tool. Since
// Dec 31, 2026 that's the cheapest eighth deal by Puff Price (the ticket's own
// figure and words); with none priced, the biggest advertised discount, labeled
// so. Real data only; if nothing qualifies the image says so.
import { ImageResponse } from "next/og";
import { C, loadFonts, todayLabel, Wordmark, Backdrop, Orb, PickFace, IMG_HEADERS } from "../shared";
import { getDealOfTheDay, dotdCopy, dollarOf, checkedLabel } from "../../../lib/dealOfTheDay";
import { amountOf, productOf, storeWithCity, cleanDealTitle } from "../../../lib/exhale";
import { countLine as pickCountLine } from "../../../lib/cheapestDeal";

export const runtime = "nodejs";

const SIZES = { og: [1200, 630], post: [1080, 1350] } as const;

export async function GET(req: Request) {
  const u = new URL(req.url);
  const want = u.searchParams.get("size") || "og";
  const size = (Object.hasOwn(SIZES, want) ? want : "og") as keyof typeof SIZES;
  const night = u.searchParams.get("theme") === "night";
  const download = u.searchParams.get("download") === "1";
  const [W, H] = SIZES[size];
  const [fonts, r] = await Promise.all([loadFonts(), getDealOfTheDay()]);

  const ink = night ? C.nInk : C.ink, body = night ? C.nBody : C.body, muted = night ? C.nMuted : C.muted;
  const accent = night ? C.mint : C.canopy;
  const og = size === "og";
  const dollarPick = r.status === "ok" && !!r.cheapest;
  const pick = r.status === "ok" ? dotdCopy(r.pick, dollarPick) : null;
  const checked = r.status === "ok" ? checkedLabel(r.pick.verified_at) : null;
  const orbW = og ? 470 : 660;
  const checkedLine = pick ? (checked ? `Checked on the store's own site, ${checked} CT` : "Checked on the store's own site") : "Every deal checked on the stores' own sites";
  const countLine = r.status === "ok" && r.cheapest ? pickCountLine(r.cheapest, "eighth", "in Central IL") : null;

  const orbInner = pick && r.status === "ok" ? (
    <PickFace
      label={pick.label}
      dollar={dollarPick ? pick.dollar : null}
      saving={r.amount ? r.amount.big : null}
      product={dollarPick ? pick.title : pick.product}
      w={orbW}
    />
  ) : (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
      <span style={{ fontFamily: "Serif", fontSize: og ? 50 : 70, color: accent, lineHeight: 1.05 }}>
        {r.status === "unknown" ? "Checked daily" : "No clear winner today"}
      </span>
      <span style={{ fontSize: og ? 20 : 28, color: body, marginTop: 12 }}>
        {r.status === "none" ? `${r.live} deals live; none cleared the bar today` : "on the stores' own sites"}
      </span>
    </div>
  );

  const headers: Record<string, string> = r.status === "unknown" ? { "Cache-Control": "public, max-age=0, s-maxage=60" } : { ...IMG_HEADERS };
  if (download) headers["Content-Disposition"] = `attachment; filename="puffprice-deal-of-the-day-${r.day}-${size === "og" ? "1200x630" : "1080x1350"}.png"`;

  if (og) {
    return new ImageResponse(
      (
        <Backdrop w={W} h={H} night={night}>
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "58px 0 52px 72px", width: 650, height: H }}>
            <Wordmark size={44} night={night} />
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontFamily: "Mono", fontSize: 20, color: muted }}>{todayLabel()}</span>
              <div style={{ display: "flex", flexDirection: "column", fontFamily: "Serif", fontSize: dollarPick || !pick ? 70 : 58, lineHeight: 1.0, color: ink, marginTop: 12 }}>
                <span>Deal of the day.</span>
                <span style={{ fontStyle: "italic", color: accent }}>{dollarPick || !pick ? "Cheapest eighth deal." : "Biggest advertised discount."}</span>
              </div>
              <div style={{ fontSize: 28, color: ink, fontWeight: 600, marginTop: 24 }}>{pick ? pick.store : "Central Illinois"}</div>
              <div style={{ fontSize: 22, color: body, marginTop: 6, lineHeight: 1.35 }}>{countLine || checkedLine}</div>
            </div>
            <div style={{ fontFamily: "Mono", fontSize: 20, color: muted }}>puffprice.com · Nobody pays us to rank. 21+.</div>
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: W - 650, height: H }}>
            <Orb size={orbW} night={night}>{orbInner}</Orb>
          </div>
        </Backdrop>
      ),
      { width: W, height: H, fonts, headers }
    );
  }

  const more = r.status === "ok" ? r.runnersUp.slice(0, 2) : [];
  return new ImageResponse(
    (
      <Backdrop w={W} h={H} night={night}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: W, height: H, padding: "64px 72px 56px" }}>
          <div style={{ display: "flex", width: "100%", justifyContent: "space-between", alignItems: "center" }}>
            <Wordmark size={46} night={night} />
            <span style={{ fontFamily: "Mono", fontSize: 24, color: muted }}>{todayLabel()}</span>
          </div>
          <div style={{ display: "flex", marginTop: 30 }}>
            <Orb size={orbW} night={night}>{orbInner}</Orb>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", marginTop: 14 }}>
            <span style={{ fontFamily: "Serif", fontSize: 58, lineHeight: 1.05, color: ink }}>{pick ? pick.store : "Central Illinois"}</span>
            <span style={{ fontSize: 24, color: body, marginTop: 10 }}>{checkedLine}</span>
            {countLine && <span style={{ fontSize: 22, color: muted, marginTop: 6 }}>{countLine}</span>}
            {!dollarPick && pick?.otdEstimate && <span style={{ fontSize: 22, color: muted, marginTop: 6 }}>{pick.otdEstimate}</span>}
          </div>
          {more.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", width: "100%", marginTop: 30, gap: 12 }}>
              <span style={{ fontSize: 18, letterSpacing: "0.22em", textTransform: "uppercase", color: muted }}>{dollarPick ? "Next-lowest eighth deals" : "Also good today"}</span>
              {more.map((d, i) => {
                const dl = dollarPick ? dollarOf(d) : null;
                const m = amountOf(d);
                const pill = dl ? `${dl.num} ${dl.label.includes("tax in") ? "tax in" : "before tax"}` : m ? `Save ${m.big}` : "";
                return (
                  <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: night ? C.nSurface : C.surface, border: `1px solid ${night ? "rgba(168,230,191,.14)" : C.border}`, borderRadius: 26, padding: "18px 26px" }}>
                    <div style={{ display: "flex", flexDirection: "column" }}>
                      <span style={{ fontSize: 27, fontWeight: 600, color: ink }}>{storeWithCity(d).slice(0, 38)}</span>
                      <span style={{ fontSize: 22, color: body, marginTop: 2 }}>{(dl ? cleanDealTitle(d.deal_title) : productOf(d)).slice(0, 44)}</span>
                    </div>
                    {pill && <span style={{ fontSize: 25, fontWeight: 700, padding: "10px 18px", borderRadius: 999, background: C.firefly, color: "#10291C" }}>{pill}</span>}
                  </div>
                );
              })}
            </div>
          )}
          <div style={{ display: "flex", flex: 1 }} />
          <div style={{ display: "flex", width: "100%", justifyContent: "space-between", alignItems: "center", fontSize: 22, color: muted }}>
            <span style={{ fontFamily: "Mono" }}>puffprice.com/deal-of-the-day</span>
            <span>Nobody pays us to rank. 21+.</span>
          </div>
        </div>
      </Backdrop>
    ),
    { width: W, height: H, fonts, headers }
  );
}
