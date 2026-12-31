// app/og/social/templates.tsx — the six daily social templates, in Breathe.
// Day: cream paper with morning haze. Night: deep green with firefly glow.
// The savings figure (or the one key figure) is the only bold element.
// No product photos, no smoke, no people. Every image carries its
// "As of … CT" line, "21+" and "puffprice.com".
//
// Satori notes (docs/brand/2026-09-24-breathe-everywhere.md): any div with
// more than one child needs display:flex; radial-gradient(circle, …) only.

import { C, Wordmark, Backdrop, Orb } from "../shared";
import { SOCIAL_SIZES, TEMPLATE_LABEL, type CheapestData, type CityData, type DriveThruData, type IndexData, type LawData, type SavingData, type SocialSize, type SocialTemplate } from "../../../lib/social/types";
import { lawDateLabel } from "../../../lib/social/laws";
import { countLine } from "../../../lib/cheapestDeal";
import { monthDay, weekdayShort } from "../../../lib/social/time";
import { hostOfDay, type CastName } from "../../components/gold/Mascot";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Today's host and the wink seal, as data URIs (share images take PNG, not webp).
// Same daily rotation as the home page (hostOfDay). Dec 27, 2026.
const CAST_PNG: Record<CastName, string> = { dealguy: "deal-guy", dot: "dot", emcee: "emcee", pops: "pops" };
const pngCache = new Map<string, string | null>();
function pngUri(rel: string): string | null {
  if (pngCache.has(rel)) return pngCache.get(rel) ?? null;
  let v: string | null = null;
  try {
    v = `data:image/png;base64,${readFileSync(join(process.cwd(), rel)).toString("base64")}`;
  } catch {
    v = null;
  }
  pngCache.set(rel, v);
  return v;
}

type P = { size: SocialSize; night: boolean };

function tone(night: boolean) {
  return {
    ink: night ? C.nInk : C.ink,
    body: night ? C.nBody : C.body,
    muted: night ? C.nMuted : C.muted,
    accent: night ? C.mint : C.canopy,
    big: night ? C.firefly : C.ink,
    glow: night ? "0 0 28px rgba(238,243,176,0.25)" : "none",
    surface: night ? C.nSurface : C.surface,
    border: night ? "rgba(168,230,191,0.14)" : C.border,
    bar: night ? "rgba(168,230,191,0.45)" : C.sage,
    barNow: night ? C.firefly : C.canopy,
  };
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const money = (n: number) => `$${n.toFixed(2)}`;

function Frame({ size, night, template, asOf, sample, children }: P & { template: SocialTemplate; asOf: string; sample?: boolean; children: React.ReactNode }) {
  const [W, H] = SOCIAL_SIZES[size];
  const story = size === "story";
  const t = tone(night);
  return (
    <Backdrop w={W} h={H} night={night}>
      <div style={{ display: "flex", flexDirection: "column", width: W, height: H, padding: story ? "200px 76px 230px" : "62px 72px 54px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Wordmark size={44} night={night} />
          <span style={{ fontFamily: "Mono", fontSize: 22, letterSpacing: "0.12em", textTransform: "uppercase", color: t.muted }}>{TEMPLATE_LABEL[template]}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center" }}>{children}</div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 22, color: t.muted, borderTop: `1px solid ${t.border}`, paddingTop: 18 }}>
          <span style={{ fontFamily: "Mono" }}>{asOf ? `As of ${asOf}` : "puffprice.com"}</span>
          <span style={{ fontFamily: "Mono" }}>21+ · puffprice.com</span>
        </div>
      </div>
      {sample && (
        <div style={{ position: "absolute", right: 24, top: story ? 130 : 14, display: "flex", fontSize: 20, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", padding: "6px 14px", borderRadius: 999, background: night ? "rgba(240,138,100,0.18)" : "#F8E4DC", color: night ? "#F5B097" : "#8A2E1B", border: `1px solid ${night ? "#F08A64" : "#C24A1E"}` }}>
          Sample data · not live
        </div>
      )}
    </Backdrop>
  );
}

function Serif({ a, b, size, night, center = false }: { a: string; b?: string; size: number; night: boolean; center?: boolean }) {
  const t = tone(night);
  return (
    <div style={{ display: "flex", flexDirection: "column", fontFamily: "Serif", fontSize: size, lineHeight: 1.04, color: t.ink, alignItems: center ? "center" : "flex-start", textAlign: center ? "center" : "left" }}>
      <span>{a}</span>
      {b && <span style={{ fontStyle: "italic", color: t.accent }}>{b}</span>}
    </div>
  );
}

// ── 1. Deal of the day (Dec 31, 2026: the cheapest eighth deal by Puff Price, else the biggest advertised discount) ──

export function SavingCard({ d, size, night }: P & { d: SavingData }) {
  const t = tone(night);
  const story = size === "story";
  const orb = story ? 860 : 690;
  let inner: React.ReactNode;
  if (d.status === "ok") {
    // Dec 27, 2026: the biggest saving as a cream coupon, today's host beside it,
    // the Out-the-Door stub and the wink seal (every deal in a post is checked today).
    const x = d.deal;
    const dollar = d.cheapest ? x.dollar ?? null : null;
    const host = hostOfDay();
    const hostSrc = pngUri(`app/og/cast/${CAST_PNG[host]}.png`);
    const sealSrc = pngUri("app/og/wink-seal.png");
    const CREAM = "#F4EAD5", FOREST = "#10291C", GOLD_INK = "#7A5214";
    const cw = story ? 900 : 860;
    return (
      <Frame size={size} night={night} template="saving" asOf={d.asOf} sample={d.sample}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          {hostSrc && (
            <div style={{ display: "flex", alignItems: "flex-end", gap: 22, marginBottom: story ? 34 : 18 }}>
              <img src={hostSrc} width={story ? 330 : 270} height={story ? 270 : 220} style={{ objectFit: "cover", borderRadius: 26, border: "5px solid #D9AC4F" }} alt="" />
              <div style={{ display: "flex", backgroundColor: CREAM, color: FOREST, borderRadius: 26, padding: "22px 28px", fontFamily: "Serif", fontSize: story ? 46 : 40, lineHeight: 1.1, maxWidth: story ? 470 : 440, marginBottom: 20 }}>
                {host === "dot" ? "Psst. Over here." : host === "emcee" ? "Presenting today's deal." : host === "pops" ? "Checked it myself." : "Pal, I found one."}
              </div>
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column", position: "relative", width: cw, backgroundColor: CREAM, borderRadius: 40, border: `4px dashed ${GOLD_INK}`, color: FOREST }}>
            {sealSrc && (
              <div style={{ position: "absolute", top: -50, right: -36, width: 150, height: 150, borderRadius: 75, backgroundColor: CREAM, border: "6px solid #D9AC4F", display: "flex", alignItems: "center", justifyContent: "center", transform: "rotate(8deg)" }}>
                <img src={sealSrc} width={124} height={124} alt="" />
              </div>
            )}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: story ? "54px 50px 30px" : "40px 46px 22px", textAlign: "center" }}>
              <span style={{ fontSize: 22, letterSpacing: "0.26em", textTransform: "uppercase", color: GOLD_INK, fontWeight: 700 }}>{dollar ? "Cheapest eighth deal · Central IL" : "Biggest advertised discount · Central IL"}</span>
              {dollar ? (
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: 6 }}>
                  <span style={{ fontWeight: 700, fontSize: dollar.value.length > 5 ? 170 : 200, letterSpacing: "-0.05em", lineHeight: 1 }}>{dollar.value}</span>
                  <span style={{ fontSize: 26, letterSpacing: "0.16em", textTransform: "uppercase", fontWeight: 700, color: GOLD_INK, marginTop: 8 }}>{dollar.label}</span>
                  {dollar.thc && <span style={{ fontSize: 22, letterSpacing: "0.14em", textTransform: "uppercase", fontWeight: 600, color: "#3C4A40", marginTop: 4 }}>{dollar.thc}</span>}
                </div>
              ) : (
                <div style={{ display: "flex", alignItems: "baseline", marginTop: 6 }}>
                  <span style={{ fontWeight: 700, fontSize: (x.saving || "").length > 3 ? 190 : 220, letterSpacing: "-0.055em", lineHeight: 1 }}>{x.saving}</span>
                  <span style={{ fontWeight: 600, fontSize: 52, marginLeft: 12, color: GOLD_INK }}>off</span>
                </div>
              )}
              <span style={{ fontSize: 32, marginTop: 10, lineHeight: 1.25 }}>{clip(x.product, 46)}</span>
              {dollar?.shelf && <span style={{ fontSize: 22, letterSpacing: "0.1em", textTransform: "uppercase", color: "#3C4A40", marginTop: 6 }}>{dollar.shelf}</span>}
            </div>
            <div style={{ display: "flex", borderTop: `3px dashed ${GOLD_INK}`, margin: "0 34px" }} />
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: story ? "26px 40px 40px" : "20px 40px 30px" }}>
              <span style={{ fontSize: 34, fontWeight: 700 }}>{clip(`${x.store}, ${x.city}`, 40)}</span>
              {!dollar && x.otd && (
                <div style={{ display: "flex", marginTop: 16, borderRadius: 12, border: `3px solid ${FOREST}`, overflow: "hidden" }}>
                  <span style={{ display: "flex", alignItems: "center", backgroundColor: FOREST, color: CREAM, fontSize: 22, fontWeight: 700, letterSpacing: "0.16em", textTransform: "uppercase", padding: "10px 18px" }}>Your Puff Price</span>
                  <span style={{ display: "flex", alignItems: "baseline", padding: "8px 18px" }}>
                    <span style={{ fontSize: 36, fontWeight: 700 }}>{x.otd.value}</span>
                    <span style={{ fontSize: 22, marginLeft: 10, color: "#3C4A40" }}>{x.otd.note}</span>
                  </span>
                </div>
              )}
            </div>
          </div>
          <span style={{ fontSize: story ? 28 : 24, color: t.body, marginTop: story ? 44 : 22, textAlign: "center" }}>
            {d.cheapest && dollar
              ? d.cheapest.older
                ? countLine({ count: d.cheapest.count, stores: d.cheapest.stores, older: d.cheapest.older }, "eighth", "in Central IL")
                : d.cheapest.count === 1
                ? "The one eighth deal in Central IL with a price we can check, read from the store's own site."
                : `Lowest of ${d.cheapest.count} priced eighth deals at ${d.cheapest.stores} stores, each checked on the store's own site.`
              : `One of ${d.live} deals at ${d.stores} stores, each checked on the store's own site.`}
          </span>
        </div>
      </Frame>
    );
  } else if (d.status === "none") {
    inner = (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
        <span style={{ fontFamily: "Mono", fontSize: 170, color: t.accent, lineHeight: 1 }}>{String(d.live)}</span>
        <span style={{ fontSize: 30, color: t.body, marginTop: 8 }}>deals checked this morning</span>
        <span style={{ fontSize: 26, color: t.muted, marginTop: 12 }}>No single everyday discount stood out.</span>
      </div>
    );
  } else {
    inner = <span style={{ fontFamily: "Serif", fontSize: 72, color: t.accent }}>Checked daily</span>;
  }
  return (
    <Frame size={size} night={night} template="saving" asOf={d.asOf} sample={d.sample}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        <Orb size={orb} night={night}>{inner}</Orb>
        <div style={{ display: "flex", marginTop: story ? 56 : 18 }}>
          <Serif a="Best Bud For" b="Your Buck$." size={story ? 66 : 54} night={night} center />
        </div>
      </div>
    </Frame>
  );
}

// ── 2. City roundup ─────────────────────────────────────────────────────────

export function CityCard({ d, size, night }: P & { d: CityData }) {
  const t = tone(night);
  const story = size === "story";
  const n = d.deals.length;
  return (
    <Frame size={size} night={night} template="city" asOf={d.asOf} sample={d.sample}>
      <Serif a={`${d.city}, today.`} b={d.cheapest ? "Cheapest eighth deal first." : n > 1 ? `The ${n} biggest savings.` : n === 1 ? "The biggest saving." : d.status === "unknown" ? "Back in a few minutes." : "A quiet day."} size={story ? 96 : 84} night={night} />
      <div style={{ display: "flex", flexDirection: "column", gap: story ? 26 : 20, marginTop: story ? 64 : 44 }}>
        {d.deals.map((x, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 30, background: t.surface, border: `1px solid ${t.border}`, borderRadius: 30, padding: story ? "34px 36px" : "26px 32px" }}>
            {x.dollar ? (
              <div style={{ display: "flex", flexDirection: "column", width: 300, color: t.big, textShadow: t.glow }}>
                <span style={{ fontWeight: 700, fontSize: x.dollar.value.length > 5 ? 84 : 96, letterSpacing: "-0.05em", lineHeight: 1 }}>{x.dollar.value}</span>
                <span style={{ fontSize: 20, letterSpacing: "0.14em", textTransform: "uppercase", fontWeight: 700, marginTop: 6 }}>{/tax in/i.test(x.dollar.label) ? "Tax in" : "Before tax"}</span>
              </div>
            ) : (
              <div style={{ display: "flex", alignItems: "baseline", width: 300, color: t.big, textShadow: t.glow }}>
                <span style={{ fontWeight: 700, fontSize: i === 0 ? 118 : 92, letterSpacing: "-0.05em", lineHeight: 1 }}>{x.saving}</span>
                <span style={{ fontWeight: 600, fontSize: i === 0 ? 34 : 28, marginLeft: 8 }}>off</span>
              </div>
            )}
            <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
              {x.dollar && <span style={{ fontSize: 20, letterSpacing: "0.2em", textTransform: "uppercase", color: t.muted, fontWeight: 600, marginBottom: 4 }}>Cheapest eighth deal</span>}
              <span style={{ fontSize: 30, color: t.body, lineHeight: 1.25 }}>{clip(x.product, 40)}</span>
              <span style={{ fontSize: 30, color: t.ink, fontWeight: 600, marginTop: 6 }}>{clip(x.store, 30)}</span>
            </div>
          </div>
        ))}
        {n === 0 && (
          <span style={{ fontSize: 32, color: t.body, lineHeight: 1.4 }}>
            {d.status === "unknown" ? "We couldn't read today's deals just now." : `No everyday discounts posted in ${d.city} this morning.`}
          </span>
        )}
      </div>
      {d.status === "ok" && (
        <span style={{ fontSize: 25, color: t.body, marginTop: story ? 40 : 28 }}>{`${d.live} deals live in ${d.city} in all. One per store, from each store's own site.`}</span>
      )}
    </Frame>
  );
}

// ── 3. Deal Index weekly ────────────────────────────────────────────────────

function WeekBars({ week, night, height }: { week: { day: string; deals: number }[]; night: boolean; height: number }) {
  const t = tone(night);
  const max = Math.max(1, ...week.map((w) => w.deals));
  const last = week.length - 1;
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 14, height, borderBottom: `2px solid ${t.border}` }}>
        {week.map((w, i) => {
          const h = Math.max(6, Math.round((w.deals / max) * (height - 40)));
          const labelled = i === 0 || i === last;
          return (
            <div key={w.day} style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", flex: 1, height }}>
              {labelled && <span style={{ fontFamily: "Mono", fontSize: 22, color: i === last ? t.ink : t.muted, marginBottom: 6 }}>{String(w.deals)}</span>}
              <div style={{ display: "flex", width: "100%", height: h, background: i === last ? t.barNow : t.bar, borderTopLeftRadius: 4, borderTopRightRadius: 4 }} />
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", gap: 14, marginTop: 8 }}>
        {week.map((w) => (
          <div key={w.day} style={{ display: "flex", flex: 1, justifyContent: "center", fontFamily: "Mono", fontSize: 18, color: t.muted }}>{weekdayShort(w.day)}</div>
        ))}
      </div>
    </div>
  );
}

export function IndexCard({ d, size, night }: P & { d: IndexData }) {
  const t = tone(night);
  const story = size === "story";
  if (d.status !== "ok") {
    return (
      <Frame size={size} night={night} template="index" asOf={d.asOf} sample={d.sample}>
        <Serif a="The Deal Index is" b="still being tallied." size={84} night={night} />
      </Frame>
    );
  }
  const heroPct = d.avgPct != null;
  const rows = d.cities.slice(0, story ? 9 : 6);
  const cell = (s: string, w: number, color: string = t.ink) => (
    <div style={{ display: "flex", width: w, justifyContent: "flex-end", fontFamily: "Mono", fontSize: 24, color }}>{s}</div>
  );
  return (
    <Frame size={size} night={night} template="index" asOf={d.asOf} sample={d.sample}>
      <Serif a="Central Illinois," b={`the week to ${monthDay(d.day)}.`} size={story ? 84 : 70} night={night} />
      <div style={{ display: "flex", alignItems: "flex-end", gap: 40, marginTop: story ? 44 : 26 }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontWeight: 700, fontSize: story ? 200 : 170, letterSpacing: "-0.055em", lineHeight: 0.9, color: t.big, textShadow: t.glow }}>{heroPct ? `${d.avgPct}%` : String(d.deals)}</span>
          <span style={{ fontSize: 26, color: t.body, marginTop: 10 }}>{heroPct ? `average discount, ${monthDay(d.day)}` : `deals live, ${monthDay(d.day)}`}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 40 }}>
          {heroPct && <span style={{ fontFamily: "Mono", fontSize: 30, color: t.ink }}>{`${d.deals} deals live`}</span>}
          <span style={{ fontFamily: "Mono", fontSize: 30, color: t.ink }}>{`${d.stores} stores discounting`}</span>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: story ? 50 : 28 }}>
        <span style={{ fontSize: 22, color: t.muted, marginBottom: 10 }}>Deals live, day by day</span>
        <WeekBars week={d.week} night={night} height={story ? 220 : 150} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: story ? 50 : 26, background: t.surface, border: `1px solid ${t.border}`, borderRadius: 24, padding: "14px 26px" }}>
        <div style={{ display: "flex", padding: "6px 0", borderBottom: `1px solid ${t.border}` }}>
          <span style={{ flex: 1, fontSize: 20, color: t.muted, textTransform: "uppercase", letterSpacing: "0.1em" }}>City</span>
          {cell("Deals", 130, t.muted)}
          {cell("Stores", 140, t.muted)}
          {cell("Avg off", 170, t.muted)}
        </div>
        {rows.map((c) => (
          <div key={c.city} style={{ display: "flex", padding: "7px 0" }}>
            <span style={{ flex: 1, fontSize: 26, color: t.ink, fontWeight: 600 }}>{c.city}</span>
            {cell(String(c.deals), 130)}
            {cell(String(c.stores), 140)}
            {cell(c.avgPct != null ? `${c.avgPct}%` : "—", 170)}
          </div>
        ))}
      </div>
      {d.coverageNote && <span style={{ fontSize: 20, color: t.muted, marginTop: 14, lineHeight: 1.35 }}>{d.coverageNote}</span>}
    </Frame>
  );
}

// ── 4. Cheapest out-the-door eighth by city ────────────────────────────────

export function CheapestCard({ d, size, night }: P & { d: CheapestData }) {
  const t = tone(night);
  const story = size === "story";
  if (d.status !== "ok") {
    return (
      <Frame size={size} night={night} template="cheapest" asOf={d.asOf} sample={d.sample}>
        <Serif a="No fresh menu prices" b="to report right now." size={80} night={night} />
      </Frame>
    );
  }
  const rows = d.rows.slice(0, story ? 9 : 7);
  return (
    <Frame size={size} night={night} template="cheapest" asOf={d.asOf} sample={d.sample}>
      <Serif a="The cheapest eighth," b="city by city." size={story ? 96 : 82} night={night} />
      {/* Every row is figured as flower at 35% THC or under (lib/menuPrices REF_DEF.eighth), so the THC words are said
          once here; each dollar carries its own label in its row (money-label rule, Dec 30, and Dec 31, 2026). */}
      <span style={{ fontSize: 26, color: t.body, marginTop: 14 }}>3.5g of flower, any brand, from each store&rsquo;s own menu. Puff Prices at 35% THC or under.</span>
      <div style={{ display: "flex", flexDirection: "column", marginTop: story ? 50 : 32, background: t.surface, border: `1px solid ${t.border}`, borderRadius: 28, padding: "8px 30px" }}>
        {rows.map((r, i) => (
          <div key={r.city} style={{ display: "flex", alignItems: "center", padding: story ? "22px 0" : "16px 0", borderTop: i ? `1px solid ${t.border}` : "none" }}>
            <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
              <span style={{ fontSize: 30, color: t.ink, fontWeight: 600 }}>{r.city}</span>
              <span style={{ fontSize: 23, color: t.muted, marginTop: 2 }}>{clip(r.store, 34)}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
              <span style={{ fontWeight: i === 0 ? 700 : 600, fontSize: i === 0 ? 64 : 46, letterSpacing: "-0.04em", color: i === 0 ? t.big : t.ink, textShadow: i === 0 ? t.glow : "none", lineHeight: 1 }}>{money(r.otd)}</span>
              <span style={{ fontSize: 19, color: t.muted, marginTop: 4 }}>{`Puff Price, tax in · shelf price ${money(r.pretax)} before tax`}</span>
            </div>
          </div>
        ))}
      </div>
      <span style={{ fontSize: 21, color: t.muted, marginTop: 16, lineHeight: 1.4 }}>
        Puff Price = the shelf price plus every Illinois and local tax, at the store&rsquo;s own address, figured at 35% THC or under. Only cities where we could read a menu are listed.
      </span>
    </Frame>
  );
}

// ── 5. Law you should know ─────────────────────────────────────────────────

export function LawCard({ d, size, night }: P & { d: LawData }) {
  const t = tone(night);
  const story = size === "story";
  const f = d.fact;
  return (
    <Frame size={size} night={night} template="law" asOf={d.asOf} sample={d.sample}>
      <span style={{ fontFamily: "Mono", fontSize: 24, color: t.accent, letterSpacing: "0.08em" }}>{lawDateLabel(f)}</span>
      <div style={{ display: "flex", marginTop: 16 }}>
        <Serif a={f.headline} size={story ? 88 : 76} night={night} />
      </div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 24, marginTop: story ? 56 : 36 }}>
        <span style={{ fontWeight: 700, fontSize: f.figure.length > 5 ? 150 : 190, letterSpacing: "-0.05em", lineHeight: 0.95, color: t.big, textShadow: t.glow }}>{f.figure}</span>
      </div>
      <span style={{ fontSize: 28, color: t.body, marginTop: 8 }}>{f.figureNote}</span>
      <div style={{ display: "flex", background: t.surface, border: `1px solid ${t.border}`, borderRadius: 28, padding: "28px 32px", marginTop: story ? 56 : 36 }}>
        <span style={{ fontSize: story ? 32 : 29, color: t.ink, lineHeight: 1.45 }}>{f.body}</span>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 20, fontSize: 22, color: t.muted }}>
        <span>{`Source: ${f.sourceName}`}</span>
        <span>Not legal advice</span>
      </div>
    </Frame>
  );
}

// ── 6. Drive-thru tracker ──────────────────────────────────────────────────

export function DriveThruCard({ d, size, night }: P & { d: DriveThruData }) {
  const t = tone(night);
  const story = size === "story";
  if (d.status !== "ok") {
    return (
      <Frame size={size} night={night} template="drive-thru" asOf={d.asOf} sample={d.sample}>
        <Serif a="Drive-thru tracker" b="is updating." size={84} night={night} />
      </Frame>
    );
  }
  const n = d.open.length;
  return (
    <Frame size={size} night={night} template="drive-thru" asOf={d.asOf} sample={d.sample}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        <Orb size={story ? 800 : 620} night={night}>
          <span style={{ fontSize: 26, letterSpacing: "0.22em", textTransform: "uppercase", color: t.body, fontWeight: 600 }}>Drive-thrus open</span>
          <span style={{ fontSize: 26, letterSpacing: "0.22em", textTransform: "uppercase", color: t.body, fontWeight: 600 }}>in Central Illinois</span>
          <span style={{ fontWeight: 700, fontSize: story ? 330 : 270, lineHeight: 0.9, letterSpacing: "-0.06em", color: t.big, textShadow: t.glow, marginTop: 8 }}>{String(n)}</span>
          <span style={{ fontSize: 28, color: t.body, marginTop: 6 }}>{`of the ${d.tracked} stores we track`}</span>
        </Orb>
        <div style={{ display: "flex", marginTop: story ? 50 : 20 }}>
          <Serif a="Legal since June 12, 2026." b={n === 0 ? "Not one here, yet." : "The first ones are here."} size={story ? 64 : 52} night={night} center />
        </div>
        <span style={{ fontSize: story ? 29 : 26, color: t.body, marginTop: story ? 36 : 18, textAlign: "center", lineHeight: 1.4, maxWidth: 860 }}>
          {n === 0
            ? `A city has to update its cannabis ordinance before a store can apply.${d.announced ? ` ${d.announced === 1 ? "One store has" : `${d.announced} stores have`} announced one.` : ""}`
            : clip(d.open.map((o) => `${o.store}, ${o.city}`).join(" · "), 90)}
        </span>
      </div>
    </Frame>
  );
}

