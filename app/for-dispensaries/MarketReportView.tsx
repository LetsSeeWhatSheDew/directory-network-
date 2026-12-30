// app/for-dispensaries/MarketReportView.tsx: the market report, shared by
// the private store report (/for-dispensaries/<slug>/market-report, signed
// link) and the public sample (/for-dispensaries/sample-report).
//
// Every number comes from a live table (deal_observations, deals, the menu
// reader via getCheapestBoard) or from lib/searchDemand.ts (Search Console,
// copied by hand with its date). Missing data says so.
//
// sample = true (Dec 29, 2026): the same real menu prices for one real store,
// with every store name hidden ("Your store", "Store A", ...), its phone and
// website not shown. Round 13 (all four agreed, Dec 29 night): menu prices are
// public, so a local reader can still recognize the store, and the page says so;
// the store's own visitor, view and tap counts are NOT shown publicly: the
// sample shows labeled example numbers instead (SAMPLE_ACTIVITY).
import Link from "next/link";
import { notFound } from "next/navigation";
import { Host_Grotesk } from "next/font/google";
import { getRegionStores, type RegionStore } from "../../lib/waysToBuy";
import { getCheapestBoard, REF_DEF, REF_UNITS, money, citySlugOf, cleanBrand, cleanProduct, checkedLabel, type CheapestItem } from "../../lib/menuPrices";
import { getShelf } from "../../lib/brandShelf";
import { menuOtd } from "../../lib/otd";
import { sameProductNear, diffWords } from "../../lib/sameProduct";
import { cityCenter, milesBetween } from "../../lib/cityProfiles";
import { CITY_IMPRESSIONS, SEARCH_WINDOW, TOP_SEARCHES } from "../../lib/searchDemand";
import { talliesFor, tallyLine } from "../../lib/storeTally";
import { getStoreActivity, getMovesAndWeek, moveLine } from "../../lib/storeIntel";
import { watchlistFor, watchBlock, NOT_READ_LINE, WATCH_MAX, centralDay } from "../../lib/storeWatchlist";
import { getWatchObs } from "../../lib/storeWatchData";
import { briefPriceLines } from "../../lib/mondayBriefing";
import { storeAliases } from "../../lib/reportAlias";
import { PLANS } from "../../lib/storePlans";
import ReportPager from "./ReportPager";

const sans = Host_Grotesk({ subsets: ["latin"], weight: ["300", "400", "500", "600", "700"], variable: "--mr-sans" });
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hnbjufmtmrhexmdrfubw.supabase.co";
const RADIUS = 15;

export const nice = (s: Pick<RegionStore, "name" | "city">) => {
  const n = s.name.replace(/^nuera\b/i, "nuEra");
  return n.toLowerCase().includes(s.city.toLowerCase()) ? n : `${n} ${s.city}`;
};

type Obs = { observed_day: string; discount_pct: number | null; deal_id: string | null };
type Row = {
  store: RegionStore;
  mi: number;
  days: number;
  typical: number | null;
  deepest: number | null;
  distinctDeals: number;
  liveNow: number;
  browserRead: boolean;
};

function median(xs: number[]) {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** "Taps: 1 for directions. None for ordering, calls or your site." */
function tapWords(a: { orders: number; directions: number; calls: number; website: number }): string {
  const parts: [number, string, string][] = [[a.orders, "to open your online menu", "your menu"], [a.directions, "for directions", "directions"], [a.calls, "to call", "calls"], [a.website, "to visit your site", "your site"]];
  const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} or ${xs[xs.length - 1]}` : xs[0]);
  const some = parts.filter(([n]) => n > 0).map(([n, w]) => `${n} ${w}`);
  const none = parts.filter(([n]) => n === 0).map(([, , w]) => w);
  if (!some.length) return `No taps for ${list(none)}.`;
  return `Taps: ${some.join(", ")}.${none.length ? ` None for ${list(none)}.` : ""}`;
}

export default async function MarketReportView({ slug, sample = false }: { slug: string; sample?: boolean }) {
  const stores = await getRegionStores();
  const store = stores.find((s) => s.slug === slug);
  if (!store) notFound();
  const center = cityCenter(store.city);
  if (!center) notFound();
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  const H = { apikey: anon, Authorization: `Bearer ${anon}` };

  const near = stores
    .map((s) => {
      const c = cityCenter(s.city);
      return { s, mi: c ? milesBetween(center, c) : Infinity };
    })
    .filter((x) => x.mi <= RADIUS);

  // eslint-disable-next-line react-hooks/purity -- server component; "now" is the request time
  const now = Date.now();
  const since = new Date(now - 30 * 86400000).toISOString().slice(0, 10);
  const [obsByStore, liveRes, renderedRes, board] = await Promise.all([
    // One request per store: PostgREST caps a response at 1,000 rows.
    Promise.all(
      near.map(async ({ s }) => {
        try {
          const r = await fetch(
            `${SUPABASE_URL}/rest/v1/deal_observations?select=observed_day,discount_pct,deal_id&project_tag=eq.green&listing_slug=eq.${encodeURIComponent(s.slug)}&observed_day=gt.${since}&limit=1000`,
            { headers: H, next: { revalidate: 3600 } }
          );
          return (r.ok ? await r.json() : []) as Obs[];
        } catch {
          return [] as Obs[];
        }
      })
    ),
    fetch(`${SUPABASE_URL}/rest/v1/active_deals_with_listings?select=listing_slug&limit=2000`, { headers: H, next: { revalidate: 3600 } }),
    fetch(`${SUPABASE_URL}/rest/v1/deals?select=listing_slug&project_tag=eq.green&source=eq.website_rendered&limit=2000`, { headers: H, next: { revalidate: 3600 } }),
    getCheapestBoard({ nearCity: citySlugOf(store.city) }),
  ]);
  const live: Array<{ listing_slug: string }> = liveRes.ok ? await liveRes.json() : [];
  const rendered = new Set(((renderedRes.ok ? await renderedRes.json() : []) as Array<{ listing_slug: string }>).map((d) => d.listing_slug));

  const rows: Row[] = near.map(({ s, mi }, i) => {
    const obs = obsByStore[i];
    const pcts = obs.map((o) => Number(o.discount_pct)).filter((p) => p > 0 && p <= 100);
    return {
      store: s,
      mi: Math.round(mi * 10) / 10,
      days: new Set(obs.map((o) => o.observed_day)).size,
      typical: pcts.length ? Math.round(median(pcts)!) : null,
      deepest: pcts.length ? Math.max(...pcts) : null,
      distinctDeals: new Set(obs.map((o) => o.deal_id).filter(Boolean)).size,
      liveNow: live.filter((d) => d.listing_slug === s.slug).length,
      browserRead: rendered.has(s.slug),
    };
  });
  rows.sort((a, b) => b.days - a.days || (b.typical ?? -1) - (a.typical ?? -1) || a.mi - b.mi);
  const me = rows.find((r) => r.store.slug === slug)!;
  // Sample: "Your store", then Store A, B, ... in table order; any store only
  // in the price lists gets the next letter. Real report: real names.
  const alias = storeAliases(slug, rows.map((r) => r.store.slug));
  const label = (s: string, real: string) => (sample ? alias(s) : real);
  const nm = (st: RegionStore) => label(st.slug, nice(st));
  // Sample only (Dec 29, 2026): what Market Watch's Monday briefing would say
  // this morning, from the same menu read and the same code as the real email.
  const nearSlugs = new Set(near.map((x) => x.s.slug));
  const briefing = sample
    ? briefPriceLines(board, slug, (i) => nearSlugs.has(i.listingSlug), (i) => label(i.listingSlug, i.storeName)).lines
    : [];
  // Dec 29, 2026: ranks count ties (six stores with deals 30 of 30 days are all #1).
  const rank = 1 + rows.filter((r) => r.days > me.days).length;
  const rankTies = rows.filter((r) => r.days === me.days).length;
  const others = rows.filter((r) => r !== me);
  const peerDays = median(others.map((r) => r.days));
  const deepestNear = others.filter((r) => r.deepest != null).sort((a, b) => b.deepest! - a.deepest!)[0];
  const withTypical = rows.filter((r) => r.typical != null).sort((a, b) => b.typical! - a.typical!);
  const typicalRank = me.typical != null ? 1 + withTypical.filter((r) => r.typical! > me.typical!).length : null;
  const typicalTied = me.typical != null && withTypical.filter((r) => r.typical === me.typical).length > 1;

  // Shelf prices: this store's lowest out-the-door price per reference item,
  // against every store within NEAR_MILES the menu reader read in the last 36h.
  const prices = REF_UNITS.map((ref) => {
    const list: CheapestItem[] = board.byRef[ref];
    const mine = list.find((x) => x.listingSlug === slug) || null;
    const low = list[0] || null;
    return {
      ref,
      list,
      mine,
      rank: mine ? 1 + list.filter((x) => x.otd < mine.otd).length : null,
      ties: mine ? list.filter((x) => x !== mine && x.otd === mine.otd).length : 0,
      low,
    };
  });
  const pricedHere = prices.some((p) => p.mine);
  const impressions = CITY_IMPRESSIONS[citySlugOf(store.city)] ?? null;
  const CITY_WORDS = ["peoria", "springfield", "champaign", "urbana", "bloomington", "normal", "pekin"];
  const searches = TOP_SEARCHES.filter(([q]) => !CITY_WORDS.some((c) => q.includes(c)) || q.includes(store.city.toLowerCase())).slice(0, 6);
  const checks: Array<[string, boolean, string]> = [
    ["Deals on your PuffPrice page today", me.liveNow > 0, me.liveNow > 0 ? `${me.liveNow} live, re-checked several times a day` : "none found on your site right now"],
    ["Shelf prices in the price comparison", pricedHere, pricedHere ? "read from your online menu" : "we can't read your menu yet; send us its link"],
    ["Phone number", !!store.phone, store.phone ? (sample ? "on your page" : store.phone) : "missing"],
    ["Link to your website", !!store.website, store.website ? "linked from your page" : "missing"],
  ];
  const today = new Date(now).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/Chicago" });
  const name = sample ? `${/^[aeiou]/i.test(store.city) ? "An" : "A"} ${store.city}-area store` : nice(store);
  // Dec 28, 2026: the store's own shoppers on PuffPrice + price moves near it this week.
  const [activity, movesWeek, shelf] = await Promise.all([getStoreActivity(slug), getMovesAndWeek(slug, store.city), getShelf()]);
  const rawMoves = movesWeek.moves;
  // Dec 30, 2026 (round 16): Market Watch's watchlist (lib/storeWatchlist.ts): the
  // stores this customer picked, within RADIUS, in its own order. The public sample
  // shows example picks: the first three nearby stores in the table whose menu we read.
  const boardItems = REF_UNITS.flatMap((r) => board.byRef[r]);
  const readSlugs = new Set(boardItems.map((i) => i.listingSlug));
  const watchSlugs = sample
    ? rows.filter((r) => r.store.slug !== slug && readSlugs.has(r.store.slug)).slice(0, 3).map((r) => r.store.slug)
    : watchlistFor(slug).filter((w) => rows.some((r) => r.store.slug === w));
  const watchToday = centralDay(now);
  const watch = await Promise.all(
    watchSlugs.map(async (w) => {
      const r = rows.find((x) => x.store.slug === w)!;
      return { mi: r.mi, block: watchBlock({ slug: w, name: nm(r.store), items: boardItems, weekItems: movesWeek.week, obs: await getWatchObs(w), today: watchToday, countsOnly: sample }) };
    }),
  );
  // Dec 30, 2026 (GPT-2's decision-value review, all four agreed): the same
  // menu-listed product here and at the stores within RADIUS miles.
  const same = sameProductNear(shelf.rows, shelf.stores, slug, new Set(rows.map((r) => r.store.slug)), (r, s) => menuOtd(r.pretax, REF_DEF[r.ref].taxTier, s.city, s.slug), 8); // 8 rows fit the letter page with long product names
  const miOf = (s: string) => rows.find((r) => r.store.slug === s)?.mi;
  // Miles are between town centers, so 0 means the same town.
  const miLabel = (mi: number | undefined) => (mi === undefined ? "? mi" : mi === 0 ? "same town" : `${mi} mi`);
  // Sample: no town either (a town with one store would name it).
  const moves = rawMoves?.map((m) => (sample ? { ...m, store: label(m.slug, m.store), city: miLabel(rows.find((r) => r.store.slug === m.slug)?.mi) } : m)) ?? null;
  // A store's own PuffPrice counts stay in its private report; the public sample shows labeled examples.
  const act = sample ? null : activity?.last30;
  const actPrior = sample ? null : activity?.prior30;
  const tallies = sample ? [] : talliesFor(slug);

  // Plain-sentence findings, only from numbers above.
  const findings: string[] = [];
  findings.push(
    me.days > 0
      ? `You had at least one deal on your site on ${me.days} of the last 30 days. The typical store near you: ${peerDays ?? "—"} days.`
      : `We didn't find a deal on your site in the last 30 days. ${others.filter((r) => r.days > 0).length} of the ${others.length} stores near you did.`
  );
  if (me.typical != null && typicalRank)
    findings.push(`Your typical deal is ${me.typical}% off: ${typicalTied ? "tied for " : ""}#${typicalRank} of ${withTypical.length} stores near you that post a percentage, yours included.`);
  if (deepestNear && me.deepest != null && me.deepest >= deepestNear.deepest!)
    findings.push(`Your ${me.deepest}% off was the deepest deal within ${RADIUS} miles this month. Next deepest: ${deepestNear.deepest}% at ${nm(deepestNear.store)}.`);
  else if (deepestNear)
    findings.push(`The deepest deal near you this month was ${deepestNear.deepest}% off at ${nm(deepestNear.store)}${me.deepest != null ? `. Yours peaked at ${me.deepest}%` : ""}.`);
  for (const p of prices) {
    if (p.mine && p.rank && p.low)
      findings.push(
        p.rank === 1
          ? p.ties
            ? `You're tied for the lowest listed ${REF_DEF[p.ref].short} within ${RADIUS} miles, with ${p.ties} other store${p.ties === 1 ? "" : "s"}: ${money(p.mine.otd)} with tax.`
            : `You have the lowest listed ${REF_DEF[p.ref].short} within ${RADIUS} miles: ${money(p.mine.otd)} with tax.`
          : `Your lowest listed ${REF_DEF[p.ref].short} is ${money(p.mine.otd)} with tax: #${p.rank} of ${p.list.length}${p.ties ? ` (tied with ${p.ties})` : ""}. Lowest nearby: ${money(p.low.otd)} at ${label(p.low.listingSlug, p.low.storeName)}.`
      );
  }
  if (!pricedHere) findings.push(board.stores ? `We can't read your menu prices yet, so shoppers comparing an eighth, a cart or gummies don't see you. ${board.stores} store${board.stores === 1 ? " is" : "s are"} near you already in that comparison.` : `No store within ${RADIUS} miles is in our shelf-price comparison yet. Send us your menu link and you're the first one shoppers see.`);
  if (act && act.storeViews + act.dealViews > 0)
    findings.push(`${act.browsers} visitor${act.browsers === 1 ? "" : "s"} (counted by browser) looked at your store or its deals on PuffPrice in the last 30 days. ${tapWords(act)}`);
  const undercuts = (moves ?? []).filter((m) => m.undercut);
  if (undercuts.length) findings.push(`This week ${undercuts.length === 1 ? "one store near you went" : `${undercuts.length} stores near you went`} under your price: ${moveLine(undercuts[0])}`);
  if (impressions) findings.push(`Google showed PuffPrice's ${store.city} page ${impressions.toLocaleString("en-US")} times in four weeks (${SEARCH_WINDOW.from} – ${SEARCH_WINDOW.to}).`);

  // How this report was made (the last page).
  const pricedSlugs = new Set(REF_UNITS.flatMap((r) => board.byRef[r].map((x) => x.listingSlug)));
  const notPriced = rows.filter((r) => !pricedSlugs.has(r.store.slug));
  const noDeals = rows.filter((r) => r.days === 0);
  const observations = obsByStore.reduce((n, o) => n + o.length, 0);
  const at = (iso: string | null) =>
    iso ? new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Chicago" }) : "—";
  // Letter pages (Dec 30, 2026: pages 1 and 2 ran past 11in and print cut off
  // the store table, the offer and both footers). 1 cover and what stands out;
  // 2 every store near you and price moves; 3 shelf prices and your page; 4 your
  // listing, Google and the offer; then same product, watch and how it was made.
  // ReportPager moves anything that still runs long onto a continuation page.
  const pages = 5 + (same.lines.length ? 1 : 0) + (watch.length ? 1 : 0);
  const samePage = 5;
  const watchPage = same.lines.length ? 6 : 5;
  // The top bar on every page after the cover (ReportPager copies it onto a continuation page).
  const innerTop = (
    <header className="mr-top" data-inner="">
      <span className="mr-word">
        <i aria-hidden="true" />
        PuffPrice
      </span>
      <span>{name}</span>
    </header>
  );

  return (
    <div className={`mr-root ${sans.variable}`} tabIndex={0} role="region" aria-label={`Market report for ${name}`}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      <p className="mr-screen">
        {sample
          ? <>A real report for one Peoria-area store. The prices are real public menu prices, so someone local may recognize the store; names are hidden, and the visitor and tap counts are example numbers. Your store&apos;s first report is free: <Link href="/claim">claim your listing</Link>.</>
          : <>Sample market report. Print it or save as PDF (letter, &ldquo;Actual size&rdquo;, background graphics on).</>}
      </p>

      <section className="mr-page mr-cover-page">
        {/* Dec 30, 2026 art build: the cover's frame. The corner pieces are Matthew's 1950s art at a fixed size;
            the rules between them are drawn in code. No face anywhere in the report (his pick). */}
        <span className="mr-frame" aria-hidden="true">
          {["tl", "tr", "bl", "br"].map((c) => (
            // eslint-disable-next-line @next/next/no-img-element -- fixed-size print ornament
            <img key={c} className={`mr-corner ${c}`} src="/brand/mascot/frames/corner.webp" alt="" width={160} height={149} />
          ))}
        </span>
        <header className="mr-top">
          <span className="mr-word">
            {/* eslint-disable-next-line @next/next/no-img-element -- tiny print mark */}
            <img src="/brand/email/mark.png" alt="" width={26} height={26} />
            PuffPrice
          </span>
          <span className="mr-ed">Best Bud For Your Buck$<br /><b>Market report · {today}</b></span>
        </header>

        {/* The name plate: drawn in code so any store name fits and it prints sharp. */}
        <div className="mr-plate">
          {["tl", "tr", "bl", "br"].map((c) => (
            <svg key={c} className={`mr-plate-c ${c}`} viewBox="0 0 24 24" aria-hidden="true">
              <path d="M0 0H13A13 13 0 0 1 0 13Z" fill="#FFFDF8" />
              <path d="M13 0A13 13 0 0 1 0 13" fill="none" stroke="#10291C" strokeWidth="2.4" />
              <circle cx="4.2" cy="4.2" r="2.4" fill="#D9AC4F" />
            </svg>
          ))}
          <p className="mr-kicker">{sample ? "Sample report · names hidden" : "Prepared for"}</p>
          <h1 className="mr-h1" data-keep-font="">
            {name}
          </h1>
        </div>
        <p className="mr-lede">
          How your deals and prices compare with the {others.length} other stores within {RADIUS} miles of {store.city} (miles between town centers). We watch the deals on all {rows.length} stores&apos; own sites several times a day.
        </p>
        <p className="mr-cover">
          <b>{rows.filter((r) => pricedSlugs.has(r.store.slug)).length} of {rows.length}</b>
          <span>store menus we could read for prices in the latest run: yours and the {others.length} near you. Deals are watched at all {rows.length}; prices only where the menu can be read.</span>
        </p>

        <div className="mr-stats">
          <div>
            <span>Days with a deal</span>
            <b>{me.days}<small>/30</small></b>
            {/* A 1950s bar pair from the same two numbers (out of 30 days). The words below carry them for screen readers. */}
            <i className="mr-cbars" aria-hidden="true">
              <i className="mr-cl">You</i>
              <i className="mr-cbar"><i style={{ width: `${Math.min(100, (me.days / 30) * 100)}%` }} /></i>
              {peerDays != null && (
                <>
                  <i className="mr-cl">Nearby</i>
                  <i className="mr-cbar peer"><i style={{ width: `${Math.min(100, (peerDays / 30) * 100)}%` }} /></i>
                </>
              )}
            </i>
            <em>nearby typical: {peerDays ?? "—"}</em>
          </div>
          <div>
            <span>Typical deal</span>
            <b>{me.typical != null ? `${me.typical}%` : "—"}</b>
            <em>{typicalRank ? `${typicalTied ? "tied " : ""}#${typicalRank} of ${withTypical.length} near you` : "no % deals seen"}</em>
          </div>
          <div>
            <span>Deals live today</span>
            <b>{me.liveNow}</b>
            <em>on your PuffPrice page</em>
          </div>
          <div>
            <span>Deal frequency rank</span>
            <b>{rankTies > 1 ? "Tied #" : "#"}{rank}<small>/{rows.length}</small></b>
            <em>{rankTies > 1 ? `${rankTies} stores tied` : `within ${RADIUS} miles`}</em>
          </div>
        </div>

        <div className="mr-sec">
          <h2 className="mr-h2" data-keep-font="">What stands out</h2>
          <ol className="mr-find" data-split="">
            {findings.map((f, i) => (
              <li key={i}>{f}</li>
            ))}
          </ol>
        </div>
        <footer className="mr-foot">
          <span>puffprice.com · Nobody pays to rank, including you.</span>
          <span className="mr-pn">{`1 / ${pages}`}</span>
        </footer>
      </section>

      <section className="mr-page">
        {innerTop}

        <div className="mr-sec">
          <h2 className="mr-h2" data-keep-font="">Every store near you, last 30 days</h2>
          <table className="mr-t" tabIndex={0} aria-label="Every store near you, last 30 days">
            <thead>
              <tr>
                <th>Store</th>
                <th>Miles</th>
                <th>Days with a deal</th>
                <th>Typical</th>
                <th>Deepest</th>
                <th>Live today</th>
              </tr>
            </thead>
            <tbody data-split="">
              {rows.map((r) => (
                <tr key={r.store.slug} className={r === me ? "me" : ""}>
                  <td>
                    {nm(r.store)}
                    {r.browserRead ? <sup>†</sup> : null}
                  </td>
                  <td>{r.mi}</td>
                  <td>
                    <span className="mr-bar" style={{ ["--w" as string]: `${(r.days / 30) * 100}%` }} />
                    {r.days}
                  </td>
                  <td>{r.typical != null ? `${r.typical}%` : "—"}</td>
                  <td>{r.deepest != null ? `${r.deepest}%` : "—"}</td>
                  <td>{r.liveNow}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mr-note">
            Miles are between city centers. &ldquo;Typical&rdquo; is the median percent-off of the store&apos;s deals; dollar-off and bundle deals have no percent and aren&apos;t in it.
            {rows.some((r) => r.browserRead) ? " † Sites that only load in a real browser. We read those with one, and a blocked or failed read leaves that day out, so their day counts can run low." : ""}
          </p>
        </div>

        {/* Dec 30, 2026 (GPT-2): what changed near you comes before the shelf prices. */}
        <div className="mr-sec">
          <h2 className="mr-h2" data-keep-font="">Price moves near you this week</h2>
          {moves === null ? (
            <p className="mr-note">We don&apos;t have a menu read from a week ago to compare yet.</p>
          ) : moves.length ? (
            <ol className="mr-find" data-split="">
              {moves.map((m) => (
                <li key={`${m.ref}|${m.slug}`}>{m.undercut ? <b>Under you: </b> : null}{moveLine(m)}</li>
              ))}
            </ol>
          ) : (
            <p className="mr-note">No store within {RADIUS} miles dropped its lowest listed eighth, cart or gummies by $1 or more this week.</p>
          )}
        </div>
        <footer className="mr-foot">
          <span>Questions or corrections: hi@puffprice.com · puffprice.com/for-dispensaries</span>
          <span className="mr-pn">{`2 / ${pages}`}</span>
        </footer>
      </section>

      <section className="mr-page">
        {innerTop}

        <div className="mr-sec">
          <h2 className="mr-h2" data-keep-font="">Shelf prices near you, with tax</h2>
          {board.stores ? (
            <div className="mr-prices">
              {prices.map((p) => (
                <div key={p.ref} className="mr-pcol">
                  <h3 data-keep-font="">{REF_DEF[p.ref].label}</h3>
                  <ol>
                    {p.list.slice(0, 7).map((x) => (
                      <li key={x.listingSlug} className={x.listingSlug === slug ? "me" : ""}>
                        <span>{label(x.listingSlug, x.storeName)}</span>
                        <b>{money(x.otd)}</b>
                      </li>
                    ))}
                    {p.mine && p.rank! > 7 ? (
                      <li className="me">
                        <span>#{p.rank} {label(p.mine.listingSlug, p.mine.storeName)}</span>
                        <b>{money(p.mine.otd)}</b>
                      </li>
                    ) : null}
                    {!p.list.length ? <li><span>No store read in the last 36 hours</span></li> : null}
                  </ol>
                </div>
              ))}
            </div>
          ) : (
            <p className="mr-p">The menu reader hasn&apos;t read a store within {RADIUS} miles of {store.city} in the last 36 hours. This section fills in on the next read.</p>
          )}
          <p className="mr-note">
            Lowest price per store for the same size, any brand (not the same product), from each store&apos;s own online menu, with that store&apos;s own town taxes added. Flower over 35% THC and infused flower are left out (they&apos;re taxed at a higher rate), and so are carts the menu lists at 35% THC or under; a cart with no THC listed is taxed as over 35%.
            {!pricedHere ? " Your menu isn't in this read yet." : ""}
          </p>
        </div>

        <div className="mr-sec">
          <h2 className="mr-h2" data-keep-font="">Your page on PuffPrice, last 30 days</h2>
          {sample ? (
            <>
              <div className="mr-stats mr-stats-sm">
                <div><span>Visitors</span><b>31</b><em>example number</em></div>
                <div><span>Views</span><b>58</b><em>example: 40 store-page views, 18 deal-page views</em></div>
                <div><span>Menu taps</span><b>4</b><em>example number</em></div>
                <div><span>Other taps</span><b>6</b><em>example: 4 directions, 1 call, 1 to your site</em></div>
              </div>
              <p className="mr-note"><b>Example numbers, not this store&apos;s.</b> A store&apos;s real visitor and tap counts appear only in its own private report.</p>
            </>
          ) : act ? (
            <div className="mr-stats mr-stats-sm">
              <div><span>Visitors</span><b>{act.browsers}</b><em>the 30 days before: {actPrior?.browsers ?? "—"}</em></div>
              <div><span>Views</span><b>{act.storeViews + act.dealViews}</b><em>{act.storeViews} of your page, {act.dealViews} of your deals</em></div>
              <div><span>Menu taps</span><b>{act.orders}</b><em>&ldquo;Order on their menu&rdquo; to your own online menu, not orders</em></div>
              <div><span>Directions, calls, site</span><b>{act.directions + act.calls + act.website}</b><em>{act.directions} directions, {act.calls} calls, {act.website} to your site</em></div>
            </div>
          ) : (
            <p className="mr-note">Visitor counts aren&apos;t available right now.</p>
          )}
          <p className="mr-note">Counted on PuffPrice only, one count per browser: a person on a phone and a laptop counts twice, and two people on one phone count once. No names, emails or IP addresses; browsers with Do Not Track aren&apos;t counted.</p>
        </div>

        {/* Round 13 (Dec 29, 2026): the two-week staff tally, apart from the taps we count. */}
        {sample ? (
          <div className="mr-sec">
            <h2 className="mr-h2" data-keep-font="">Shopper referrals reported by your team</h2>
            <div className="mr-stats mr-stats-sm">
              <div><span>Customers asked</span><b>212</b><em>example number</em></div>
              <div><span>Answered yes</span><b>6</b><em>example number</em></div>
            </div>
            <p className="mr-note">
              <b>Example numbers.</b> During a <Link href="/for-dispensaries/tally">two-week tally</Link>, your staff ask &ldquo;Did you find us through Puff Price?&rdquo; at checkout.
              Their count shows here, from your staff&apos;s own sheet: a separate count, not matched to individual PuffPrice taps or checked store visits.
            </p>
          </div>
        ) : tallies.length ? (
          <div className="mr-sec">
            <h2 className="mr-h2" data-keep-font="">Shopper referrals reported by your team</h2>
            <ul className="mr-p" data-split="">
              {tallies.map((t) => <li key={`${t.from}-${t.to}`}>{tallyLine(t)}</li>)}
            </ul>
            <p className="mr-note">From your staff&apos;s tally sheet, typed in as you sent it; PuffPrice doesn&apos;t check it. A separate count your staff reported, not matched to individual PuffPrice taps or checked store visits.</p>
          </div>
        ) : null}
        <footer className="mr-foot">
          <span>Questions or corrections: hi@puffprice.com · puffprice.com/for-dispensaries</span>
          <span className="mr-pn">{`3 / ${pages}`}</span>
        </footer>
      </section>

      <section className="mr-page">
        {innerTop}

        <div className="mr-sec">
          <h2 className="mr-h2" data-keep-font="">Your listing, as shoppers see it today</h2>
          <ul className="mr-checks">
            {checks.map(([k, ok, v]) => (
              <li key={k} className={ok ? "ok" : "no"}>
                <i aria-hidden="true">{ok ? "✓" : "!"}</i>
                <span>{k}</span>
                <em>{v}</em>
              </li>
            ))}
          </ul>
          <p className="mr-note">Something wrong? Send the page on your site that shows the change and we fix it, usually within one business day.</p>
        </div>

        <div className="mr-sec">
          <h2 className="mr-h2" data-keep-font="">What PuffPrice showed up for on Google</h2>
          <div className="mr-search">
            <div>
              <b>{impressions != null ? impressions.toLocaleString("en-US") : "—"}</b>
              <span>
                times Google showed PuffPrice&apos;s {store.city} page, {SEARCH_WINDOW.from} – {SEARCH_WINDOW.to}
              </span>
            </div>
            <figure className="mr-search-list">
              <figcaption>Site-wide: top deal searches PuffPrice showed up for (all pages)</figcaption>
              <ul>
                {searches.map(([q, n]) => (
                  <li key={q}>
                    <span>&ldquo;{q}&rdquo;</span>
                    <b>{n}</b>
                  </li>
                ))}
              </ul>
            </figure>
          </div>
          <p className="mr-note">From Google Search Console, pulled {SEARCH_WINDOW.pulled}. Top deal searches PuffPrice appeared for, site-wide, {SEARCH_WINDOW.from} – {SEARCH_WINDOW.to}, with how many times.</p>
        </div>

        {/* The offer sits at the foot of this page (.mr-end). */}
        <div className="mr-sec mr-end">
          <div className="mr-offer">
            <div>
              <p className="mr-kicker">The monthly report</p>
              <h2 className="mr-h2 flat" data-keep-font="">This page, every month, for your store.</h2>
              <ul>
                <li>How your deals and shelf prices compare with the stores within {RADIUS} miles, and which of their menus we could read</li>
                <li>Which nearby stores ran what, and how deep</li>
                <li>The Google searches PuffPrice showed up for, and how many times</li>
                <li>One plain-English takeaway, delivered as a PDF</li>
              </ul>
            </div>
            <div className="mr-price">
              <b>${PLANS[0].price}</b>
              <span>a month, {PLANS[0].name}</span>
              <em>With a Monday briefing, a watchlist of up to 5 nearby stores and a call with us every quarter. {PLANS[1].name} (${PLANS[1].price}) covers up to 3 of your stores. This first report is free. Billed by invoice, month to month. All plans: puffprice.com/for-dispensaries/plans</em>
            </div>
          </div>
          <p className="mr-rule">
            <b>Nobody pays to rank, including you.</b> Buying the report never changes where your deals show up on PuffPrice. Being listed stays free.
          </p>
        </div>
        <footer className="mr-foot">
          <span>Questions or corrections: hi@puffprice.com · puffprice.com/for-dispensaries</span>
          <span className="mr-pn">{`4 / ${pages}`}</span>
        </footer>
      </section>
      {same.lines.length ? (
        <section className="mr-page">
          {innerTop}

          <p className="mr-kicker">In every plan, from ${PLANS[0].price} a month</p>
          <h2 className="mr-h2 flat" data-keep-font="">Same product near you</h2>
          <p className="mr-p">
            What your menu lists for a product, against the lowest shelf price for the same menu-listed product at a store within {RADIUS} miles. {same.matched === same.mineListed && same.matched > 1 ? `All ${same.matched}` : `${same.matched} of the ${same.mineListed}`} eighths, 1g carts and 100mg gummies on your menu also appear on at least one nearby menu we can read{same.matched > same.lines.length ? `; the ${same.lines.length} with the biggest difference are shown` : ""}.
          </p>
          <div className="mr-sec">
            <table className="mr-t mr-same" tabIndex={0} aria-label="Same product near you">
              <thead>
                <tr>
                  <th scope="col">Product</th>
                  <th scope="col">Your shelf price</th>
                  <th scope="col">Lowest nearby shelf price</th>
                  <th scope="col">Store</th>
                  <th scope="col">Difference</th>
                </tr>
              </thead>
              <tbody data-split="">
                {same.lines.map((l) => (
                  <tr key={l.productId}>
                    <td>
                      {cleanProduct(l.product, l.brand) || l.product}
                      <span className="sub">{[cleanBrand(l.brand), REF_DEF[l.ref].label].filter(Boolean).join(" · ")}</span>
                    </td>
                    <td data-l="Your shelf price">
                      {money(l.mine.pretax)}
                      <span className="sub">{l.mine.otd != null ? `${money(l.mine.otd)} Puff Price` : "no tax rate"}{l.mine.onSale ? " · your menu says sale" : ""}</span>
                    </td>
                    <td data-l="Lowest nearby shelf price">
                      {money(l.low.pretax)}
                      <span className="sub">{l.low.otd != null ? `${money(l.low.otd)} Puff Price` : "no tax rate"}{l.low.onSale ? " · their menu says sale" : ""}</span>
                    </td>
                    <td data-l="Store">
                      {label(l.low.slug, nice({ name: l.low.store, city: l.low.city }))}
                      <span className="sub">
                        {sample ? `${miLabel(miOf(l.low.slug))} · ` : ""}read {checkedLabel(l.low.checkedAt)}{l.stores > 1 ? ` · on ${l.stores} nearby menus` : ""}
                      </span>
                    </td>
                    <td data-l="Difference">{diffWords(l.diff, money)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mr-note">
              The difference is in shelf price, the price each store sets; the Puff Price adds that store&apos;s own town taxes. Matched by each menu&apos;s own product record (brand, product name and size), not maker SKU or barcode codes. A menu listing isn&apos;t proof of stock, and prices change. A product not shown here may still be sold at stores whose menus we couldn&apos;t read or that name it differently. Carts showing 35% THC or less on their menus are left out of this comparison. Read times are Central.
            </p>
          </div>
          <footer className="mr-foot">
            <span>Questions or corrections: hi@puffprice.com · puffprice.com/for-dispensaries</span>
            <span className="mr-pn">{`${samePage} / ${pages}`}</span>
          </footer>
        </section>
      ) : null}
      {watch.length ? (
        <section className="mr-page">
          {innerTop}

          <p className="mr-kicker">In every plan, from ${PLANS[0].price} a month</p>
          <h2 className="mr-h2 flat" data-keep-font="">The stores you watch</h2>
          <p className="mr-p">
            {sample
              ? `Example picks: a customer picks up to ${WATCH_MAX} nearby stores, and each one is named in every report and Monday briefing. These are the first ${watch.length} nearby stores in the table whose menu we read.`
              : `The ${watch.length === 1 ? "nearby store" : `${watch.length} nearby stores`} you chose to watch, in your order. For each: its latest menu read, shelf-price changes on the same products since a week ago, and the deals we saw on its own site this week and last.`}
          </p>
          <div className="mr-sec">
            <div className="mr-watch" data-split="">
              {watch.map(({ mi, block }) => (
                <div key={block.slug} className="mr-watch-store">
                  <h3 data-keep-font="">
                    {block.name} <span className="sub">{miLabel(mi)}</span>
                  </h3>
                  <p><b>Menu</b><span>{block.price ?? NOT_READ_LINE}</span></p>
                  {block.moves ? <p><b>Prices</b><span>{block.moves}</span></p> : null}
                  <p><b>Deals</b><span>{block.deals.replace(/^Deals: (.)/, (_m, c: string) => c.toUpperCase())}</span></p>
                </div>
              ))}
            </div>
            <p className="mr-note">
              Lowest listed means the cheapest item at that size on the store&apos;s menu, any brand. A price change is shown only when it&apos;s the same product both weeks; a different cheapest product isn&apos;t a price cut. &ldquo;First seen&rdquo; is when we first saw a deal, not when the store started it; &ldquo;not seen this week&rdquo; means we didn&apos;t see it on the store&apos;s own site this week, not that it ended. With tax = that store&apos;s own town taxes; the register has the final word.
            </p>
          </div>
          <footer className="mr-foot">
            <span>Questions or corrections: hi@puffprice.com · puffprice.com/for-dispensaries</span>
            <span className="mr-pn">{`${watchPage} / ${pages}`}</span>
          </footer>
        </section>
      ) : null}
      <section className="mr-page">
        {innerTop}

        <h2 className="mr-h2 first" data-keep-font="">How this report was made</h2>
        <p className="mr-p">Deals and shelf prices come from what stores post on their own websites and menus, read by PuffPrice several times a day. Prices with tax are worked out by PuffPrice: the posted price plus the store&apos;s city-area tax. Cannabis tax rates come from the Illinois Department of Revenue; each town&apos;s general sales tax comes from salestaxhandbook.com, checked against the Department&apos;s rate-change bulletins. The store&apos;s register has the final word. Where we have no reading, the report says so.</p>

        <div className="mr-sec">
          <ul className="mr-trust" data-split="">
            <li>
              <b>Menus read</b>
              <span>
                {board.stores
                  ? `${board.stores} store menus near ${store.city} read in the last 36 hours, ${at(board.oldest)} to ${at(board.newest)} Central.`
                  : `No store menu near ${store.city} was read in the last 36 hours.`}
              </span>
            </li>
            <li>
              <b>Not in the price lists</b>
              <span>
                {notPriced.length
                  ? `${notPriced.map((r) => nm(r.store)).join(", ")}: no menu we can read yet, or no read in the last 36 hours.`
                  : "Every store within 15 miles is in the price lists."}
              </span>
            </li>
            <li>
              <b>Deals</b>
              <span>
                {`${observations.toLocaleString("en-US")} store-day deal sightings across ${rows.length} stores, ${since} to today. A deal counts for a day when it was on the store's own site that morning.`}
                {noDeals.length ? ` No deal seen in 30 days: ${noDeals.map((r) => nm(r.store)).join(", ")}.` : ""}
              </span>
            </li>
            <li>
              <b>Same size, not same product</b>
              <span>Shelf prices compare each store&apos;s cheapest item at the same size (an eighth, a 1g cart, 100mg of gummies), any brand. Price moves compare each store&apos;s lowest listed price at that size a week apart, which may be a different product. They are not the same product at every store. Miles are between town centers, not storefronts.{same.lines.length ? " The “Same product near you” page is the exception: it matches each menu's own product record." : ""}</span>
            </li>
            {!same.lines.length && shelf.rows.length ? (
              <li>
                <b>Same product near you</b>
                <span>No product on your menu matched a nearby menu we could read in the last 36 hours. That doesn&apos;t mean other stores don&apos;t carry them: their menus may be unreadable or list them differently.</span>
              </li>
            ) : null}
            <li>
              <b>Tax</b>
              <span>Prices with tax add the store&apos;s city-area taxes to the shelf price. Flower over 35% THC and infused flower are left out (higher tax).</span>
            </li>
            <li>
              <b>Shopper counts</b>
              <span>Counted on PuffPrice only: no names, emails or IP addresses, and browsers with Do Not Track aren&apos;t counted. They show attention on PuffPrice, not sales.</span>
            </li>
            <li>
              <b>What a menu can&apos;t tell you</b>
              <span>A menu shows what is listed and its price. It doesn&apos;t show what sold, your margin, or whether a deal brought people in. An item that leaves a menu may be sold out or just not listed.</span>
            </li>
            <li>
              <b>Independent</b>
              <span>Nobody pays to rank, including you. We never sell personal data. Stores can buy this report; buying it never changes where anyone shows up on PuffPrice.</span>
            </li>
          </ul>
          <p className="mr-note">Something wrong? Send the page on your site that shows it and we fix it, usually within one business day: hi@puffprice.com.</p>
        </div>
        <footer className="mr-foot">
          <span>puffprice.com · Nobody pays to rank, including you.</span>
          <span className="mr-pn">{`${pages} / ${pages}`}</span>
        </footer>
      </section>
      {sample && briefing.length ? (
        <section className="mr-brief" aria-labelledby="mr-brief-h">
          <p className="mr-kicker">In every plan, from ${PLANS[0].price} a month</p>
          <h2 className="mr-h2 flat" id="mr-brief-h" data-keep-font="">A Monday briefing, by email</h2>
          <p className="mr-note">An example of this store&apos;s Monday email, from the same menu read as the report above, other stores&apos; names hidden. With a plan it comes every Monday morning, and you also name up to 5 stores to follow.</p>
          <div className="mr-mail">
            <p><b>Subject:</b> Monday price check: your store</p>
            <p><b>Your price position this week</b> (among the stores within {RADIUS} miles whose menus we read that list that size, out the door with tax)</p>
            <ul>{briefing.map((l) => <li key={l}>{l}</li>)}</ul>
            {moves && moves.length ? (
              <>
                <p>What changed near you since last Monday:</p>
                <ul>{moves.slice(0, 3).map((m) => <li key={`${m.ref}|${m.slug}`}>{m.undercut ? "Under you: " : ""}{moveLine(m)}</li>)}</ul>
              </>
            ) : null}
            <p className="mr-dim">Prices come from each store&apos;s own online menu, read this morning. Tell us if anything looks off.</p>
          </div>
        </section>
      ) : null}
      <ReportPager />
    </div>
  );
}

const CSS = `
.mr-root{--ink:#16150F;--muted:#6B6759;--rule:#E3DED2;--paper:#FFFDF8;--gold:#B08A3E;--gold-ink:#7E6025;--gold-soft:#F4ECD8;--green:#1E3A2B;
  font-family:var(--mr-sans),system-ui,sans-serif;color:var(--ink);background:#E9E5DC;padding:24px 0 48px;min-height:100vh}
.mr-screen{max-width:8.5in;margin:0 auto 14px;font-size:13px;color:#555;text-align:center}
.mr-page{width:8.5in;min-height:11in;box-sizing:border-box;margin:0 auto 24px;background:var(--paper);padding:.55in .6in .45in;display:flex;flex-direction:column;box-shadow:0 1px 2px rgba(0,0,0,.06),0 14px 40px rgba(0,0,0,.10);position:relative;overflow:hidden}
.mr-page::before,.mr-page::after{content:"";position:absolute;bottom:.14in;width:.5in;height:.5in;background:url(/brand/mascot/icons/flourish.webp) center/contain no-repeat;opacity:.55;pointer-events:none;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.mr-page::before{left:.14in;transform:scaleY(-1)}
.mr-page::after{right:.14in;transform:scale(-1,-1)}
.mr-cover-page::before,.mr-cover-page::after{display:none}
.mr-frame{position:absolute;inset:.16in;border:1.5px solid #D9AC4F;outline:.5px solid #D9AC4F;outline-offset:-5px;pointer-events:none;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.mr-corner{position:absolute;width:.4in;height:auto}
.mr-corner.tl{left:-3px;top:-3px}
.mr-corner.tr{right:-3px;top:-3px;transform:scaleX(-1)}
.mr-corner.bl{left:-3px;bottom:-3px;transform:scaleY(-1)}
.mr-corner.br{right:-3px;bottom:-3px;transform:scale(-1,-1)}
.mr-plate{position:relative;margin:.16in 0 0;padding:.07in .26in .09in;background:#FFFAF0;border:2px solid #10291C;box-shadow:inset 0 0 0 4px #FFFAF0,inset 0 0 0 5px #D9AC4F;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.mr-plate .mr-kicker{margin:0}
.mr-plate-c{position:absolute;width:.24in;height:.24in}
.mr-plate-c.tl{left:-2px;top:-2px}
.mr-plate-c.tr{right:-2px;top:-2px;transform:scaleX(-1)}
.mr-plate-c.bl{left:-2px;bottom:-2px;transform:scaleY(-1)}
.mr-plate-c.br{right:-2px;bottom:-2px;transform:scale(-1,-1)}
.mr-cbars{display:grid;grid-template-columns:auto 1fr;align-items:center;gap:3px 6px;margin:4px 0 3px;font-style:normal}
.mr-cl{font-style:normal;font-size:7pt;letter-spacing:.04em;text-transform:uppercase;color:var(--muted)}
.mr-cbar{display:block;height:7px;border:1px solid #10291C;border-radius:1px;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.mr-cbar>i{display:block;height:100%;background:#10291C}
.mr-cbar.peer>i{background:repeating-linear-gradient(135deg,#D9AC4F 0 2px,#E8C677 2px 4px)}
.mr-top{display:flex;justify-content:space-between;align-items:center;font-size:8pt;letter-spacing:.16em;text-transform:uppercase;color:#D9AC4F;background:#10291C;border-bottom:4px double #D9AC4F;padding:.1in .16in;border-radius:6px 6px 0 0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.mr-word{display:inline-flex;align-items:center;gap:8px;color:#F4EAD5;font-family:Georgia,'Times New Roman',serif;font-style:italic;font-weight:700;letter-spacing:-.01em;text-transform:none;font-size:15pt}
.mr-word img{width:26px;height:26px;display:inline-block}
.mr-ed{text-align:right;line-height:1.5}
.mr-ed b{color:#F4EAD5;font-weight:500;opacity:.85}
.mr-kicker{margin:.3in 0 0;font-size:9pt;letter-spacing:.14em;text-transform:uppercase;color:var(--gold-ink);font-weight:600}
.mr-root h1.mr-h1{margin:.04in 0 0;font-family:var(--mr-sans),sans-serif!important;font-weight:300;font-size:34pt;line-height:1.02;letter-spacing:-.035em;color:var(--ink)}
.mr-lede{margin:.1in 0 0;font-size:11pt;line-height:1.45;color:#3F3C33;max-width:6.2in}
.mr-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:.12in;margin-top:.24in}
.mr-stats div{border:1px solid var(--rule);border-radius:10px;padding:.12in .14in;display:flex;flex-direction:column;gap:2px;background:#fff}
.mr-stats span{font-size:8pt;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.mr-stats b{font-size:26pt;font-weight:400;letter-spacing:-.03em;line-height:1.05}
.mr-stats-sm{margin-top:.1in}.mr-stats-sm b{font-size:18pt}
.mr-stats small{font-size:11pt;color:var(--muted);margin-left:2px}
.mr-stats em{font-style:normal;font-size:8.5pt;color:var(--muted)}
.mr-root h2.mr-h2{margin:.26in 0 .08in;font-family:var(--mr-sans),sans-serif!important;font-weight:600;font-size:13pt;letter-spacing:-.01em;color:var(--ink)}
.mr-root h2.mr-h2.first{margin-top:.22in}
.mr-root h2.mr-h2.flat{margin:.02in 0 .06in;font-size:15pt}
.mr-find{margin:0;padding-left:.22in;font-size:10.5pt;line-height:1.45}
.mr-find li{margin:.03in 0;padding-left:.04in}
.mr-find li::marker{color:var(--gold-ink);font-weight:600}
.mr-t{width:100%;border-collapse:collapse;font-size:9.5pt}
.mr-t th{text-align:left;font-weight:500;font-size:8pt;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);border-bottom:1px solid var(--ink);padding:.05in .06in}
.mr-t td{border-bottom:1px solid var(--rule);padding:.055in .06in;font-variant-numeric:tabular-nums}
.mr-t tr.me td{background:var(--gold-soft);font-weight:600}
.mr-t sup{color:var(--gold-ink);margin-left:2px}
.mr-t .sub{display:block;font-size:8pt;font-weight:400;color:var(--muted);margin-top:1px}
.mr-same td{vertical-align:top}
.mr-watch{margin:.12in 0 0}
.mr-watch-store{border-top:1px solid var(--rule);padding:.1in 0 .08in}
.mr-root .mr-watch-store h3{margin:0 0 .04in;font-family:var(--mr-sans),sans-serif!important;font-size:10.5pt;font-weight:600;color:var(--ink)}
.mr-watch-store h3 .sub{font-weight:400;color:var(--muted);font-size:8.5pt;margin-left:6px}
.mr-watch-store p{margin:.02in 0;font-size:9pt;line-height:1.4;display:grid;grid-template-columns:.6in 1fr;column-gap:.06in}
.mr-watch-store p b{font-size:7.5pt;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);font-weight:600;padding-top:.02in}
.mr-bar{display:inline-block;width:.6in;height:6px;border-radius:3px;background:var(--rule);margin-right:6px;position:relative;vertical-align:middle;overflow:hidden}
.mr-bar::after{content:"";position:absolute;inset:0 auto 0 0;width:var(--w);background:var(--green)}
.mr-note{margin:.08in 0 0;font-size:8pt;line-height:1.4;color:var(--muted)}
.mr-p{font-size:10.5pt;line-height:1.45}
.mr-prices{display:grid;grid-template-columns:repeat(3,1fr);gap:.14in}
.mr-pcol{border:1px solid var(--rule);border-radius:10px;padding:.1in .12in;background:#fff}
.mr-root .mr-pcol h3{margin:0 0 .06in;font-family:var(--mr-sans),sans-serif!important;font-size:10pt;font-weight:600;color:var(--ink)}
.mr-pcol ol{list-style:none;margin:0;padding:0;font-size:9pt}
.mr-pcol li{display:flex;justify-content:space-between;gap:6px;padding:.035in 0;border-bottom:1px solid var(--rule)}
.mr-pcol li:last-child{border-bottom:0}
.mr-pcol li.me{background:var(--gold-soft);font-weight:600;margin:0 -.06in;padding-left:.06in;padding-right:.06in}
.mr-pcol li b{font-weight:500;font-variant-numeric:tabular-nums}
.mr-search{display:grid;grid-template-columns:2.1in 1fr;gap:.2in;align-items:start}
.mr-search>div{display:flex;flex-direction:column;gap:4px}
.mr-search>div b{font-size:34pt;font-weight:300;letter-spacing:-.035em;line-height:1}
.mr-search>div span{font-size:9pt;color:var(--muted);line-height:1.4}
.mr-search ul{list-style:none;margin:0;padding:0;font-size:9.5pt;columns:2;column-gap:.2in}
.mr-search li{display:flex;justify-content:space-between;gap:6px;padding:.035in 0;border-bottom:1px solid var(--rule);break-inside:avoid}
.mr-search-list{margin:0}.mr-search-list figcaption{font-size:7.5pt;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin:0 0 .05in}
.mr-search li b{font-weight:500;color:var(--muted)}
.mr-brief{width:8.5in;box-sizing:border-box;margin:0 auto 24px;background:var(--paper);padding:.4in .6in}
.mr-mail{border:1px solid var(--rule);border-radius:10px;background:#fff;padding:.18in .22in;font-size:10pt;line-height:1.5;margin-top:.12in}
.mr-mail p{margin:0 0 .08in}.mr-mail ul{margin:0 0 .12in;padding-left:1.1em}.mr-mail li{margin:.03in 0}
.mr-dim{color:var(--muted);font-size:9pt}
.mr-offer{margin-top:auto;display:grid;grid-template-columns:1fr 2in;gap:.2in;background:var(--green);color:#F4EFE4;border-radius:12px;padding:.2in .24in}
.mr-offer .mr-kicker{margin:0;color:#E2BE6E}
.mr-root .mr-offer h2.mr-h2{color:#F4EFE4}
.mr-offer ul{margin:0;padding-left:.18in;font-size:9.5pt;line-height:1.5;color:#DCE3DA}
.mr-price{display:flex;flex-direction:column;justify-content:center;gap:3px;border-left:1px solid rgba(244,239,228,.2);padding-left:.2in}
.mr-price b{font-size:36pt;font-weight:300;letter-spacing:-.04em;line-height:1;color:#E2BE6E}
.mr-price span{font-size:9.5pt}
.mr-price em{font-style:normal;font-size:8.5pt;color:#B9C7BB;line-height:1.4}
.mr-checks{list-style:none;margin:0;padding:0;font-size:10pt}
.mr-checks li{display:grid;grid-template-columns:.26in 2.6in 1fr;align-items:center;padding:.06in 0;border-bottom:1px solid var(--rule)}
.mr-checks i{font-style:normal;width:.18in;height:.18in;border-radius:50%;display:inline-grid;place-items:center;font-size:8pt;font-weight:700;color:#fff;background:var(--green)}
.mr-checks li.no i{background:var(--gold)}
.mr-checks em{font-style:normal;color:var(--muted);font-size:9pt}
.mr-trust{list-style:none;margin:.14in 0 0;padding:0;font-size:10pt;line-height:1.45}
.mr-trust li{display:grid;grid-template-columns:1.9in 1fr;gap:.16in;padding:.09in 0;border-bottom:1px solid var(--rule)}
.mr-trust b{font-weight:600}
.mr-trust span{color:#3F3C33}
.mr-rule{margin:.14in 0 0;font-size:9.5pt;line-height:1.45;color:#3F3C33}
.mr-foot{margin-top:.16in;padding-top:.1in;border-top:1px solid var(--rule);display:flex;justify-content:space-between;font-size:8pt;color:var(--muted)}
.mr-page>.mr-foot{margin-top:auto}
/* Dec 30, 2026 (the fit fix): a page is min-height 11in, so nothing is ever cut
   off; ReportPager keeps each page at 11in by moving overflow onto a
   continuation page (.mr-cont). A page's .mr-sec blocks are what may move. */
.mr-end{margin-top:auto}
.mr-page:has(>.mr-end)>.mr-foot{margin-top:.16in}
.mr-root .mr-top+.mr-sec>h2.mr-h2:first-child{margin-top:.22in}
.mr-root{container:mr-root/inline-size}
.mr-root.mr-letter{min-width:8.7in}
@page{size:8.5in 11in;margin:0}
@media print{
  html,body{background:#fff!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  body > *:not(.mr-root){display:none!important}
  body::after{display:none!important}
  .mr-root{background:none;padding:0}
  .mr-screen{display:none}
  .mr-page{margin:0;box-shadow:none;break-after:page}
  .mr-brief{margin:0;break-before:page}
}
/* On a phone the letter page is shrunk to fit the screen (whole page in
   view, pinch to zoom), instead of being cut off at the right edge. */
/* On a phone the report reflows like a web page (real text sizes, one
   column); printing still produces the letter pages above. */
@media screen and (max-width:8.6in){.mr-root{overflow-x:hidden;padding:12px 0}}
/* Measured on the report's own width (not the window's), so ReportPager can lay
   the letter pages out on a phone for a moment (.mr-letter) to fit them for print. */
@media screen{@container mr-root (max-width:8.6in){
  .mr-screen{padding:0 16px}
  .mr-page{width:auto;height:auto;min-height:0;margin:0 12px 16px;padding:20px 16px;overflow:visible}
  .mr-brief{width:auto;margin:0 12px 16px;padding:20px 16px}
  .mr-top{flex-wrap:wrap;gap:6px}
  .mr-root h1.mr-h1{font-size:30px}
  .mr-cover-page{padding-top:28px}
  .mr-frame{inset:6px}
  .mr-corner{width:30px}
  .mr-plate{padding:10px 16px 12px}
  .mr-lede{font-size:15px;max-width:none}
  .mr-stats{grid-template-columns:1fr 1fr}
  .mr-prices,.mr-search,.mr-offer{grid-template-columns:1fr}
  .mr-price{border-left:0;padding-left:0;border-top:1px solid rgba(244,239,228,.2);padding-top:12px}
  .mr-t{display:block;overflow-x:auto;font-size:12px;white-space:nowrap}
  /* Dec 30, 2026: on a phone each same-product row is a small card, not a sideways scroll. */
  .mr-same{white-space:normal;overflow:visible;font-size:13px}
  .mr-same thead{display:none}
  .mr-same tbody,.mr-same td{display:block}
  .mr-same tr{display:grid;grid-template-columns:1fr 1fr;column-gap:14px;border-bottom:1px solid var(--rule);padding:10px 0}
  .mr-same td:first-child{grid-column:1/-1}
  .mr-same td{border:0;padding:2px 0}
  .mr-same td:first-child{font-weight:600}
  .mr-same td[data-l]::before{content:attr(data-l);display:block;font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin-top:4px}
  .mr-foot{flex-wrap:wrap;gap:6px;padding-bottom:.5in}
  .mr-checks li{grid-template-columns:26px 1fr;row-gap:2px}
  .mr-checks em{grid-column:2}
  .mr-trust li{grid-template-columns:1fr;gap:2px}
}}

.mr-cover{display:flex;align-items:baseline;gap:10px;margin:8px 0 12px;padding:8px 12px;border:1px solid #D9AC4F;border-radius:10px;background:#FFFAF0}
.mr-cover b{font-size:22px;white-space:nowrap}
.mr-cover span{font-size:12.5px;line-height:1.4}
`;
