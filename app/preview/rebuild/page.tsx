// /preview/rebuild — a new look for the homepage, on live data. Not public
// (noindex, not linked). Direction: a price board for the parking lot.
// Dollars first, the cheapest store first, loud enough to read at arm's
// length. Every number comes from the database; nothing is filled in.

import type { Metadata } from "next";
import Link from "next/link";
import { Archivo } from "next/font/google";
import { leafSvg } from "./leaf";
import {
  getCheapestBoard,
  REF_DEF,
  REF_UNITS,
  money,
  checkedLabel,
  cityName,
  type RefUnit,
  type CheapestItem,
} from "../../../lib/menuPrices";
import {
  amountOf,
  isConditional,
  needsQuantity,
  cleanDealTitle,
  storeName,
  storeHref,
  milesTo,
  type ExDeal,
} from "../../../lib/exhale";
import { filterActiveDeals } from "../../../lib/dealActiveFilter";
import { CENTRAL_IL_CITIES, CENTRAL_IL_PUBLIC_CITIES } from "../../../lib/constants/regions";
import { getServerLocation } from "../../../lib/location";

export const metadata: Metadata = {
  title: { absolute: "Rebuild preview | PuffPrice" },
  robots: { index: false, follow: false },
};
export const revalidate = 300;

const display = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--rb-font", display: "swap" });

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hnbjufmtmrhexmdrfubw.supabase.co";
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const CITY_IN = `(${CENTRAL_IL_CITIES.map((c) => `"${c.name}"`).join(",")})`;

type Deal = ExDeal & { expires_at?: string | null; recurring_days?: string[] | null };

async function getDeals(): Promise<Deal[]> {
  try {
    const url =
      `${SUPABASE_URL}/rest/v1/active_deals_with_listings?select=deal_id,deal_title,category,discount_type,discount_value,discount_unit,expires_at,recurring_days,is_recurring,listing_slug,slug,verified_at,name,city,lat,lng` +
      `&city=in.${encodeURIComponent(CITY_IN)}&order=discount_value.desc.nullslast&limit=1000`;
    const r = await fetch(url, { headers: { apikey: ANON, Authorization: `Bearer ${ANON}` }, next: { revalidate: 60, tags: ["deals"] } });
    if (!r.ok) return [];
    const rows = await r.json();
    if (!Array.isArray(rows)) return [];
    const now = Date.now();
    return filterActiveDeals(rows.filter((d: Deal) => !d.expires_at || new Date(d.expires_at).getTime() > now)) as Deal[];
  } catch {
    return [];
  }
}

const CATS = [
  { key: "all", label: "All" },
  { key: "flower", label: "Flower" },
  { key: "vape", label: "Vapes" },
  { key: "edible", label: "Edibles" },
  { key: "concentrate", label: "Concentrates" },
  { key: "preroll", label: "Pre-rolls" },
] as const;

const catOf = (d: Deal) => {
  const c = (d.category || "").toLowerCase();
  if (c.startsWith("vape") || c.includes("cart")) return "vape";
  if (c.startsWith("edible")) return "edible";
  if (c.startsWith("concentrate")) return "concentrate";
  if (c.startsWith("pre")) return "preroll";
  if (c.startsWith("flower")) return "flower";
  return c;
};

const mapsHref = (it: CheapestItem) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${it.storeName} ${it.city} IL`)}`;

function q(base: Record<string, string>, patch: Record<string, string>) {
  const p = new URLSearchParams({ ...base, ...patch });
  for (const [k, v] of [...p.entries()]) if (!v || v === "all") p.delete(k);
  const s = p.toString();
  return `/preview/rebuild${s ? `?${s}` : ""}`;
}

export default async function RebuildPreview({
  searchParams,
}: {
  searchParams: Promise<{ city?: string; unit?: string; cat?: string }>;
}) {
  const sp = await searchParams;
  const loc = await getServerLocation();
  const fromCookie = loc?.city ? CENTRAL_IL_PUBLIC_CITIES.find((c) => c.name.toLowerCase() === loc.city.toLowerCase())?.slug : undefined;
  const citySlug = CENTRAL_IL_PUBLIC_CITIES.some((c) => c.slug === sp.city) ? sp.city! : fromCookie || "peoria";
  const city = cityName(citySlug) || "Peoria";
  const unit: RefUnit = (REF_UNITS as string[]).includes(sp.unit || "") ? (sp.unit as RefUnit) : "eighth";
  const cat = CATS.some((c) => c.key === sp.cat) ? sp.cat! : "all";
  const base = { city: citySlug, unit, cat };

  const [board, deals] = await Promise.all([getCheapestBoard({ nearCity: citySlug }), getDeals()]);
  const ladder = board.byRef[unit];
  const best = ladder[0];
  const worst = ladder[ladder.length - 1];
  const spread = best && worst && ladder.length > 1 ? worst.otd - best.otd : 0;

  // Deals near the city: everyday savings first, one per store, closest first on ties.
  const origin = { city };
  const pool = deals
    .filter((d) => amountOf(d) && !isConditional(d))
    .filter((d) => cat === "all" || catOf(d) === cat)
    .map((d) => ({ d, mi: milesTo(d, origin) }))
    .filter((x) => x.mi == null || x.mi <= 30)
    .sort((a, b) => {
      const qa = needsQuantity(a.d) ? 1 : 0;
      const qb = needsQuantity(b.d) ? 1 : 0;
      if (qa !== qb) return qa - qb;
      return amountOf(b.d)!.value - amountOf(a.d)!.value || (a.mi ?? 99) - (b.mi ?? 99);
    });
  const seen = new Set<string>();
  const cards: { d: Deal; mi: number | null }[] = [];
  for (const x of pool) {
    const k = (x.d.listing_slug || x.d.slug || "").toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    cards.push(x);
    if (cards.length >= 8) break;
  }
  const nearCount = pool.length;
  const nearStores = new Set(pool.map((x) => x.d.listing_slug)).size;

  const leaf = leafSvg({ mode: "solid", color: "#C8F031", bg: "#0D1A12", stroke: 7, title: "PuffPrice leaf" });
  const priceMax = worst?.otd || 1;

  return (
    <div className={`rb ${display.variable}`}>
      <style>{CSS}</style>

      <header className="rb-top">
        <Link href="/preview/rebuild" className="rb-logo" aria-label="PuffPrice home">
          <span className="rb-leaf" dangerouslySetInnerHTML={{ __html: leaf }} />
          <span className="rb-word">PuffPrice</span>
        </Link>
        <details className="rb-city">
          <summary>
            <span className="rb-pin" aria-hidden>●</span> {city}
          </summary>
          <div className="rb-city-list">
            {CENTRAL_IL_PUBLIC_CITIES.map((c) => (
              <Link key={c.slug} href={q(base, { city: c.slug })} aria-current={c.slug === citySlug ? "true" : undefined}>
                {c.name}
              </Link>
            ))}
          </div>
        </details>
      </header>

      {/* 1. The answer: the cheapest one, in dollars, out the door. */}
      <section className="rb-hero" aria-labelledby="rb-h1">
        <nav className="rb-units" aria-label="What are you buying?">
          {REF_UNITS.map((u) => (
            <Link key={u} href={q(base, { unit: u })} aria-current={u === unit ? "true" : undefined}>
              {REF_DEF[u].short === "cart" ? "Vape cart" : REF_DEF[u].short === "gummies" ? "Gummies" : "Eighth"}
              <small>{REF_DEF[u].size}</small>
            </Link>
          ))}
        </nav>

        {best ? (
          <>
            <p className="rb-kicker" id="rb-h1">
              Cheapest {REF_DEF[unit].short} near {city} today
            </p>
            <p className="rb-price">
              <span className="rb-dollar">$</span>
              {best.otd.toFixed(2)}
            </p>
            <p className="rb-where">
              <strong>{best.storeName}</strong> · {best.city}
              {best.milesFrom != null && best.milesFrom > 0 ? ` · ${best.milesFrom} mi` : ""}
              <br />
              <span>Out the door, tax in. {best.brand ? `${best.brand} · ` : ""}{best.product}</span>
            </p>
            {spread > 0 && (
              <p className="rb-keep">
                <span className="rb-keep-amt">{money(spread)}</span> less than the priciest store near you ({worst.storeName}, {money(worst.otd)}).
              </p>
            )}
            <div className="rb-ctas">
              <a className="rb-btn rb-btn-go" href={mapsHref(best)}>Directions</a>
              <Link className="rb-btn rb-btn-ghost" href={`/dispensary/${best.listingSlug}`}>Store page</Link>
            </div>
          </>
        ) : (
          <>
            <p className="rb-kicker" id="rb-h1">Cheapest {REF_DEF[unit].short} near {city}</p>
            <p className="rb-insufficient">INSUFFICIENT DATA</p>
            <p className="rb-where">No store within 15 miles had a fresh menu read for this size. We don&apos;t guess.</p>
          </>
        )}
      </section>

      {/* 2. Everyone else, ranked by price. Nobody pays for a spot. */}
      {ladder.length > 1 && (
        <section className="rb-sec" aria-labelledby="rb-ladder">
          <div className="rb-sec-head">
            <h2 data-keep-font id="rb-ladder">Every store near {city}, cheapest first</h2>
            <p>{REF_DEF[unit].label}, any brand, lowest price per store. Tax included.</p>
          </div>
          <ol className="rb-ladder">
            {ladder.map((it, i) => (
              <li key={it.listingSlug} className={i === 0 ? "is-best" : ""}>
                <span className="rb-rank">{i + 1}</span>
                <div className="rb-row-main">
                  <Link href={`/dispensary/${it.listingSlug}`} className="rb-row-store">{it.storeName}</Link>
                  <span className="rb-row-sub">
                    {it.city}
                    {it.milesFrom != null && it.milesFrom > 0 ? ` · ${it.milesFrom} mi` : ""}
                    {it.onSale ? " · on sale" : ""}
                  </span>
                  <span className="rb-bar" aria-hidden>
                    <span style={{ width: `${Math.max(18, (it.otd / priceMax) * 100)}%` }} />
                  </span>
                </div>
                <div className="rb-row-price">
                  <strong>{money(it.otd)}</strong>
                  <span>{i === 0 ? "cheapest" : `+${money(it.otd - best.otd)}`}</span>
                </div>
              </li>
            ))}
          </ol>
          {board.newest && <p className="rb-fine">Prices read from each store&apos;s own menu, newest {checkedLabel(board.newest)}. The counter always has the final word.</p>}
        </section>
      )}

      {/* 3. Today's deals, biggest first. */}
      <section className="rb-sec" aria-labelledby="rb-deals">
        <div className="rb-sec-head">
          <h2 data-keep-font id="rb-deals">Deals near {city} today</h2>
          <p>
            {nearCount} deals at {nearStores} stores within 30 miles. Biggest first, one per store.
          </p>
        </div>
        <nav className="rb-chips" aria-label="Filter deals">
          {CATS.map((c) => (
            <Link key={c.key} href={q(base, { cat: c.key })} aria-current={c.key === cat ? "true" : undefined}>
              {c.label}
            </Link>
          ))}
        </nav>
        {cards.length ? (
          <ul className="rb-cards">
            {cards.map(({ d, mi }) => {
              const a = amountOf(d)!;
              return (
                <li key={d.deal_id}>
                  <Link href={storeHref(d)} className="rb-card">
                    <span className={`rb-tag ${a.kind === "dollars" ? "is-dollars" : ""}`}>
                      <b>{a.big}</b>
                      <small>OFF</small>
                    </span>
                    <span className="rb-card-body">
                      <span className="rb-card-title">{cleanDealTitle(d.deal_title)}</span>
                      <span className="rb-card-store">
                        {storeName(d)} · {d.city}
                        {mi != null && mi > 0 ? ` · ${mi.toFixed(mi < 10 ? 1 : 0)} mi` : ""}
                      </span>
                      {needsQuantity(d) && <span className="rb-card-note">When you buy more than one</span>}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rb-empty">No {cat === "all" ? "" : CATS.find((c) => c.key === cat)?.label.toLowerCase() + " "}deals found near {city} today.</p>
        )}
        <Link className="rb-btn rb-btn-dark rb-wide" href={`/city/${citySlug}`}>All deals in {city}</Link>
      </section>

      {/* 4. Why trust it. */}
      <section className="rb-proof" aria-label="How PuffPrice works">
        <div><b>{board.stores}</b><span>stores&apos; menus read near {city}</span></div>
        <div><b>Daily</b><span>from each store&apos;s own site</span></div>
        <div><b>$0</b><span>paid by any store to rank</span></div>
      </section>

      <footer className="rb-foot">Independent. Nobody pays us to rank. 21+.</footer>
    </div>
  );
}

const CSS = `
.rb{--ink:#0D1A12;--ink2:#16261C;--lime:#C8F031;--tag:#FF5A1F;--paper:#F3F2EC;--card:#FFFFFF;--line:#DEDCD2;--body:#3B4A40;--muted:#5C6A60;
  font-family:var(--rb-font),system-ui,sans-serif;background:var(--paper);color:var(--ink);min-height:100vh;font-variant-numeric:tabular-nums}
.rb a{color:inherit;text-decoration:none}
.rb h1,.rb h2,.rb h3{font-family:var(--rb-font),system-ui,sans-serif !important;font-style:normal}
.rb-top{position:sticky;top:0;z-index:5;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;background:var(--ink);color:#fff}
.rb-logo{display:flex;align-items:center;gap:8px}
.rb-leaf{width:30px;height:30px;display:block}.rb-leaf svg{width:100%;height:100%}
.rb-word{font-weight:900;font-stretch:112%;font-size:22px;letter-spacing:-.02em}
.rb-city{position:relative}
.rb-city summary{list-style:none;cursor:pointer;font-weight:700;font-size:15px;padding:8px 14px;border-radius:999px;background:var(--ink2);border:1px solid #2C4234}
.rb-city summary::-webkit-details-marker{display:none}
.rb-pin{color:var(--lime);font-size:10px;vertical-align:2px}
.rb-city-list{position:absolute;right:0;top:calc(100% + 6px);background:#fff;color:var(--ink);border-radius:14px;padding:6px;min-width:190px;box-shadow:0 12px 30px rgba(0,0,0,.25);display:grid}
.rb-city-list a{padding:10px 12px;border-radius:10px;font-weight:600}
.rb-city-list a[aria-current]{background:var(--lime)}
.rb-hero{background:var(--ink);color:#fff;padding:8px 16px 28px}
.rb-units{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;background:var(--ink2);padding:5px;border-radius:14px;max-width:560px}
.rb .rb-units a{display:flex;flex-direction:column;align-items:center;padding:9px 4px;border-radius:10px;font-weight:800;font-size:15px;color:#C9D6CC}
.rb-units a small{font-weight:600;font-size:11px;opacity:.75}
.rb .rb-units a[aria-current]{background:var(--lime);color:var(--ink)}
.rb-kicker{margin:22px 0 0;font-size:13px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--lime)}
.rb-price{margin:2px 0 0;font-weight:900;font-stretch:88%;font-size:clamp(88px,28vw,168px);line-height:.9;letter-spacing:-.045em;color:#fff}
.rb-dollar{font-size:.5em;vertical-align:.62em;margin-right:.04em;color:var(--lime)}
.rb-where{margin:12px 0 0;font-size:18px;line-height:1.4;color:#fff}
.rb-where span{display:inline-block;margin-top:4px;font-size:14px;color:#AFC0B4}
.rb-keep{margin:16px 0 0;padding:12px 14px;border-radius:12px;background:var(--ink2);border:1px solid #2C4234;font-size:15px;line-height:1.4;color:#D9E4DC}
.rb-keep-amt{display:inline-block;background:var(--lime);color:var(--ink);font-weight:900;padding:2px 8px;border-radius:6px;margin-right:4px}
.rb-insufficient{margin:10px 0 0;font-weight:900;font-size:40px;color:#fff}
.rb-ctas{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:18px;max-width:560px}
.rb-btn{display:flex;align-items:center;justify-content:center;min-height:52px;border-radius:14px;font-weight:800;font-size:17px}
.rb .rb-btn-go{background:var(--lime);color:var(--ink)}
.rb .rb-btn-ghost{border:2px solid #3A5444;color:#fff}
.rb .rb-btn-dark{background:var(--ink);color:#fff}
.rb-wide{margin-top:16px}
.rb-sec{padding:28px 16px 8px;max-width:760px;margin:0 auto}
.rb .rb-sec-head h2{color:var(--ink);margin:0;font-weight:900;font-stretch:92%;font-size:28px;line-height:1.05;letter-spacing:-.025em}
.rb-sec-head p{margin:6px 0 0;color:var(--muted);font-size:14px}
.rb-ladder{list-style:none;margin:14px 0 0;padding:0;display:grid;gap:8px}
.rb-ladder li{display:grid;grid-template-columns:32px 1fr auto;align-items:center;gap:12px;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 14px}
.rb-ladder li.is-best{border:2px solid var(--ink);background:#F7FCE4}
.rb-rank{width:32px;height:32px;border-radius:9px;display:grid;place-items:center;font-weight:900;background:var(--paper)}
.is-best .rb-rank{background:var(--lime)}
.rb-row-main{min-width:0;display:grid;gap:2px}
.rb-row-store{font-weight:800;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rb-row-sub{font-size:13px;color:var(--muted)}
.rb-bar{display:block;height:6px;border-radius:6px;background:#ECEBE3;margin-top:6px;overflow:hidden}
.rb-bar span{display:block;height:100%;background:#9AA79E;border-radius:6px}
.is-best .rb-bar span{background:var(--ink)}
.rb-row-price{text-align:right;display:grid}
.rb-row-price strong{font-weight:900;font-size:22px;letter-spacing:-.02em}
.rb-row-price span{font-size:12px;font-weight:700;color:var(--muted)}
.is-best .rb-row-price span{color:#3D6B00}
.rb-fine{font-size:12px;color:var(--muted);margin:10px 0 0}
.rb-chips{display:flex;gap:8px;overflow-x:auto;margin:14px -16px 0;padding:0 16px 4px;scrollbar-width:none}
.rb-chips a{flex:none;padding:9px 15px;border-radius:999px;border:1.5px solid var(--ink);font-weight:700;font-size:14px}
.rb .rb-chips a[aria-current]{background:var(--ink);color:#fff}
.rb-cards{list-style:none;padding:0;margin:14px 0 0;display:grid;gap:10px}
@media(min-width:720px){.rb-cards{grid-template-columns:1fr 1fr}}
.rb-card{display:grid;grid-template-columns:auto 1fr;gap:14px;align-items:center;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:12px;min-height:96px}
.rb-tag{width:84px;height:72px;border-radius:12px;background:var(--tag);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1}
.rb-tag b{font-weight:900;font-stretch:85%;font-size:30px;letter-spacing:-.03em}
.rb-tag small{font-weight:900;font-size:12px;letter-spacing:.16em;margin-top:3px}
.rb-tag.is-dollars{background:var(--ink);color:var(--lime)}
.rb-card-body{display:grid;gap:4px;min-width:0}
.rb-card-title{font-weight:800;font-size:16px;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.rb-card-store{font-size:13px;color:var(--muted);font-weight:600}
.rb-card-note{font-size:12px;font-weight:700;color:#8A3A10}
.rb-empty{margin:16px 0 0;font-weight:700}
.rb-proof{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:28px 16px;max-width:760px;margin:0 auto}
.rb-proof div{background:var(--ink);color:#fff;border-radius:14px;padding:14px 10px;display:grid;gap:4px}
.rb-proof b{font-weight:900;font-size:26px;color:var(--lime);letter-spacing:-.02em}
.rb-proof span{font-size:12px;line-height:1.3;color:#C9D6CC}
.rb-foot{padding:20px 16px 40px;text-align:center;font-size:13px;font-weight:700;color:var(--muted)}
@media(min-width:900px){.rb-hero{padding:16px max(16px,calc(50% - 380px)) 40px}}
.rb a:focus-visible,.rb summary:focus-visible{outline:3px solid var(--tag);outline-offset:2px}
`;
