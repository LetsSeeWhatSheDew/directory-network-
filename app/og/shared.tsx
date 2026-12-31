// app/og/shared.tsx — the share-image kit (link previews, the daily image,
// campaign pictures). Rendered with next/og. Real data only: each route reads
// its deals itself (Deal of the Day and the town pick since Dec 31, 2026: the
// cheapest eighth deal by Puff Price, else the biggest advertised discount);
// if nothing qualifies, images say what's true instead.


// Gold Leaf (2026-11-11): one look for every share image, day or night —
// deep forest, cream type, gold for the money. Day and night keys map to the
// same palette so older routes that still pass ?theme=night stay on brand.
export const C = {
  paper: "#10291C", paperTop: "#10291C", surface: "#173A28", ink: "#F4EAD5", body: "rgba(244,234,213,0.82)", muted: "rgba(244,234,213,0.62)",
  border: "rgba(217,172,79,0.45)", canopy: "#D9AC4F", peach: "#F2CDB3", peachDot: "#D9AC4F", sage: "#CFE2CF",
  nPaper: "#10291C", nSurface: "#173A28", nInk: "#F4EAD5", nBody: "rgba(244,234,213,0.82)", nMuted: "rgba(244,234,213,0.62)", mint: "#D9AC4F", firefly: "#F6DC8F",
};

import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Fonts ship in the repo (OFL); next.config traces app/og/fonts into the /og functions.
let fontCache: Promise<Buffer[]> | null = null;
export async function loadFonts() {
  const f = (p: string) => readFile(join(process.cwd(), "app/og/fonts", p.replace("./fonts/", "")));
  fontCache = fontCache || Promise.all([
    f("./fonts/InstrumentSans-Medium.ttf"),
    f("./fonts/InstrumentSans-SemiBold.ttf"),
    f("./fonts/InstrumentSans-Bold.ttf"),
    f("./fonts/InstrumentSerif-Regular.ttf"),
    f("./fonts/InstrumentSerif-Italic.ttf"),
    f("./fonts/IBMPlexMono-Medium.ttf"),
  ]);
  const [sans5, sans6, sans7, serif, serifI, mono] = await fontCache.catch((e) => {
    fontCache = null; // don't pin a failed read for the life of the function
    throw e;
  });
  return [
    { name: "Sans", data: sans5, weight: 500 as const, style: "normal" as const },
    { name: "Sans", data: sans6, weight: 600 as const, style: "normal" as const },
    { name: "Sans", data: sans7, weight: 700 as const, style: "normal" as const },
    { name: "Serif", data: serif, weight: 400 as const, style: "normal" as const },
    { name: "Serif", data: serifI, weight: 400 as const, style: "italic" as const },
    { name: "Mono", data: mono, weight: 500 as const, style: "normal" as const },
  ];
}

// The gold leaf from the Nov 10 flyers (public/puffprice-mark.svg), inlined for Satori.
let leafUri = "";
try {
  leafUri = `data:image/svg+xml;base64,${readFileSync(join(process.cwd(), "public/puffprice-mark.svg")).toString("base64")}`;
} catch {}
export const LEAF_URI = leafUri;

export const REGION = ["Peoria", "East Peoria", "Peoria Heights", "Pekin", "Bloomington", "Normal", "Champaign", "Urbana", "Springfield"];
export const CITY_SLUGS: Record<string, string> = Object.fromEntries(REGION.map((c) => [c.toLowerCase().replace(/\s+/g, "-"), c]));

export function todayLabel(d = new Date()) {
  return new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", weekday: "long", month: "long", day: "numeric" }).format(d);
}

/** Mark C — the P with a breath dot. `crop` trims to the letter for lockups. */
export function Mark({ size, night = false, crop = false }: { size: number; night?: boolean; crop?: boolean }) {
  const stroke = night ? C.mint : C.canopy;
  const dot = night ? C.firefly : C.peachDot;
  const vb = crop ? "11 5 26 40" : "0 0 48 48";
  const w = crop ? Math.round((size * 26) / 40) : size;
  return (
    <svg width={w} height={size} viewBox={vb}>
      <circle cx="24" cy="18" r="8.2" fill={dot} fillOpacity={0.22} />
      <path d="M14 42 V8 H24 A10 10 0 0 1 24 28 H14" stroke={stroke} strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="24" cy="18" r="4.6" fill={dot} />
    </svg>
  );
}

export function Wordmark({ size = 40 }: { size?: number; night?: boolean }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: Math.round(size * 0.25) }}>
      <img src={LEAF_URI} width={Math.round(size * 1.05)} height={Math.round(size * 1.05)} alt="" />
      <span style={{ fontFamily: "Sans", fontWeight: 700, fontSize: size, letterSpacing: "-0.02em", color: C.ink, lineHeight: 1 }}>PuffPrice</span>
    </div>
  );
}

/** Paper background with the morning light (day) or deep green with a glow (night).
 *  (Satori note: radial-gradient takes "circle, stops" only — no closest-side.) */
export function Backdrop({ children, w, h }: { night?: boolean; children: React.ReactNode; w: number; h: number }) {
  const g = Math.round(Math.max(w, h) * 0.9);
  const leaf = Math.round(Math.min(w, h) * 0.95);
  return (
    <div
      style={{
        width: w, height: h, display: "flex", position: "relative", overflow: "hidden",
        backgroundColor: C.paper, fontFamily: "Sans", color: C.ink,
      }}
    >
      <div
        style={{
          position: "absolute", left: -g * 0.42, top: -g * 0.5, width: g, height: g, display: "flex",
          backgroundImage: "radial-gradient(circle, rgba(217,172,79,0.22) 0%, rgba(16,41,28,0) 70%)",
        }}
      />
      <img src={LEAF_URI} width={leaf} height={leaf} alt="" style={{ position: "absolute", right: -leaf * 0.28, bottom: -leaf * 0.22, opacity: 0.22 }} />
      {children}
    </div>
  );
}

/** The deal card (was the Breathe orb): forest-green coupon, gold dashed edge. */
export function Orb({ size, children }: { size: number; night?: boolean; children: React.ReactNode }) {
  return (
    <div
      style={{
        width: size, height: size, display: "flex", position: "relative",
        backgroundColor: C.surface, borderRadius: Math.round(size * 0.08),
        border: `3px dashed ${C.border}`,
      }}
    >
      <div
        style={{
          position: "absolute", left: 0, top: 0, width: size, height: size, padding: size * 0.1,
          display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center",
        }}
      >
        {children}
      </div>
    </div>
  );
}

export const IMG_HEADERS = { "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400" };

/** The pick's face inside the coupon (Dec 31, 2026), one drawing for every share image: a dollar pick leads with its
 *  Puff Price, the ticket's own figure and words (lib/dealOfTheDay dollarOf); a percent pick with the saving as the
 *  store states it. Never a dollar made from a percent. `w` is the coupon's width; every size scales from it. */
export function PickFace({ label, dollar, saving, upTo = false, product, store, w }: {
  label: string;
  dollar: { num: string; label: string; thc: string | null; shelf: string | null } | null;
  saving: string | null;
  upTo?: boolean;
  product: string;
  store?: string | null;
  w: number;
}) {
  const px = (k: number) => Math.round(w * k);
  const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
      <span style={{ fontSize: px(0.033), letterSpacing: "0.26em", textTransform: "uppercase", color: C.body, fontWeight: 600 }}>{label}</span>
      {dollar ? (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <span style={{ fontWeight: 700, fontSize: px(dollar.num.length > 5 ? 0.215 : 0.25), letterSpacing: "-0.05em", lineHeight: 1, color: C.firefly, marginTop: px(0.02) }}>{dollar.num}</span>
          <span style={{ fontSize: px(0.034), letterSpacing: "0.16em", textTransform: "uppercase", color: C.ink, fontWeight: 700, marginTop: px(0.012) }}>{dollar.label}</span>
          {dollar.thc && <span style={{ fontSize: px(0.03), letterSpacing: "0.14em", textTransform: "uppercase", color: C.body, fontWeight: 600, marginTop: px(0.008) }}>{dollar.thc}</span>}
        </div>
      ) : (
        <div style={{ display: "flex", alignItems: "baseline", marginTop: px(0.017), color: C.ink }}>
          <span style={{ fontWeight: 700, fontSize: px(saving && saving.length > 3 ? 0.27 : 0.32), letterSpacing: "-0.055em", lineHeight: 1 }}>{saving}</span>
          <span style={{ fontWeight: 600, fontSize: px(0.066), marginLeft: px(0.02) }}>off</span>
        </div>
      )}
      <span style={{ fontSize: px(0.043), color: C.body, marginTop: px(0.026), lineHeight: 1.3 }}>{clip(`${upTo && !dollar ? "Up to, on " : ""}${product}`, 48)}</span>
      {dollar?.shelf && <span style={{ fontSize: px(0.031), letterSpacing: "0.1em", textTransform: "uppercase", color: C.muted, marginTop: px(0.01) }}>{dollar.shelf}</span>}
      {store && <span style={{ fontSize: px(0.043), color: C.ink, fontWeight: 600, marginTop: px(0.01) }}>{clip(store, 40)}</span>}
    </div>
  );
}
