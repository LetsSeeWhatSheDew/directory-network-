import Link from "next/link";
import type { ReactNode } from "react";
import { CategoryArt, Grain } from "./Art";
import { DealGuyPitch, TipGal, Spot, CAST, hostOfDay } from "./Mascot";
import GoldLocate from "./GoldLocate";
import GoldSignup from "./GoldSignup";
import { HeroTicket, MiniTicket, Arrow } from "./Kit";
import { PriceBoardSection, type PriceHero } from "./GoldPrice";
import PuffPriceBox from "./PuffPriceBox";
import { pickDealOfTheDay, type LiveDeal } from "../../../lib/dealOfTheDay";
import { NewTodayStyles, NewTodayCount, NewTag } from "./NewToday";
import {
  nearestExhale,
  lowestList,
  closestList,
  amountOf,
  productOf,
  storeName,
  storeHref,
  directionsHref,
  milesTo,
  milesLabel,
  type Origin,
} from "../../../lib/exhale";
import { effectiveCategory } from "../../../lib/inferCategory";
import { CENTRAL_IL_PUBLIC_CITIES } from "../../../lib/constants/regions";
import { ctTime, ctDay, pickOpenFirst, type GoldHome as Data, type GoldDeal } from "../../../lib/home/goldData";
import { preferRecent } from "../../../lib/dealFreshness";

const CATS: { slug: string; label: string }[] = [
  { slug: "flower", label: "Flower" },
  { slug: "edibles", label: "Edibles" },
  { slug: "vapes", label: "Vapes" },
  { slug: "concentrate", label: "Dabs & wax" },
];

export default function GoldHome({ data, origin, faq, price, gps = false, starred = [] }: { data: Data; origin: Origin | null; faq?: ReactNode; price?: PriceHero | null; gps?: boolean; starred?: string[] }) {
  // "My stores": the best everyday deal at each store this phone starred, in
  // the order they were starred. Stores with nothing today are named, not hidden.
  const mine = starred.map((slug) => {
    const at = data.all.filter((d) => (d.slug || d.listing_slug) === slug);
    // Everyday deal first; else any deal with a saving (veterans, first-time…), so a
    // starred store with a real deal never reads "nothing posted".
    const deal = (lowestList(at, 1, null)[0] || at.find((d) => amountOf(d))) as GoldDeal | undefined;
    return { slug, deal, count: at.length };
  });
  const mineWith = mine.filter((m) => m.deal);
  const mineWithout = mine.filter((m) => !m.deal);
  // Open stores first: the best deal at a store you can walk into right now.
  // Seen in the last two reads wins, as long as it doesn't send you farther away (round 13).
  const nearAll = pickOpenFirst(data.pool, origin, data.open);
  const recentPool = preferRecent(data.pool);
  const nearRecent = recentPool === data.pool ? nearAll : pickOpenFirst(recentPool, origin, data.open);
  const near = nearRecent && nearAll && nearRecent.scope === nearAll.scope ? nearRecent : nearAll;
  // No location: the hero is exactly today's Deal of the Day (same rules,
  // same tie rotation), so the two pages never name different "best" deals.
  const dotd = near?.scope === "region" ? pickDealOfTheDay(data.all as LiveDeal[]) : null;
  const pick = dotd?.status === "ok" ? { deal: dotd.pick, miles: null, scope: "region" as const } : near;
  const hero = (pick?.deal as GoldDeal) || null;
  const host = hostOfDay();
  // With a GPS point, the row is literally the closest stores; otherwise the
  // biggest savings in town.
  const nearest = gps && origin?.lat != null && origin?.lng != null;
  const more = (nearest ? closestList(data.all, 4, origin, hero?.deal_id || null) : lowestList(data.pool, 4, origin, hero?.deal_id || null)) as GoldDeal[];
  const city = origin?.city || null;
  const towns = CENTRAL_IL_PUBLIC_CITIES.map((c) => ({ ...c, n: data.byCity[c.name] || 0 })).filter((c) => c.n > 0);

  const gwDays = greenWednesdayDays();
  const fresh = new Set(data.fresh.map((d) => d.deal_id));
  return (
    <div className="g-root">
      <NewTodayStyles />
      <section className="g-hero" aria-labelledby="g-h1">
        <Grain />
        <span className="g-hero-glow" aria-hidden="true" />
        <div className="g-wrap g-hero-in">
          <div className="g-hero-copy">
            <h1 id="g-h1" className="g-display">
              Best Bud <span className="g-buck">For Your <span className="g-gold-text">Buck$</span></span>
            </h1>
            <div className="g-eyebrow" style={{ marginTop: 14 }}>{data.total} deals · {data.stores} stores with deals today · across Central IL</div>
            {/* Round 8 (Dec 29, 2026): what this is and why it's safe, before anything else. */}
            <p className="g-hero-trust">Free, no account · 21+ · Nobody pays to rank · You order and pay the store directly</p>
            <NewTodayCount deals={data.fresh} />
            {gwDays != null && (
              <Link className="g-season" href="/green-wednesday">
                {gwDays === 0 ? "Green Wednesday is today" : gwDays === 1 ? "Green Wednesday is tomorrow" : "Green Wednesday · Nov 25"} <Arrow />
              </Link>
            )}
            <DealGuyPitch
              who={host}
              line={hero ? CAST[host].found(city || "Central Illinois", !!city && !!hero.city && hero.city !== city) : CAST[host].none}
            />
            <GoldLocate serverCity={city} serverGps={gps} />
            {!city && towns.length > 0 && (
              <nav className="g-hero-towns" aria-label="Pick your town">
                <span className="g-hero-towns-q">Where are you shopping today?</span>
                {towns.map((t) => (
                  <Link key={t.slug} className="g-town" href={`/city/${t.slug}`}>{t.name}</Link>
                ))}
              </nav>
            )}
          </div>
          {hero ? (
            <NewTag isNew={fresh.has(hero.deal_id)}>
              <HeroTicket deal={hero} miles={pick?.miles ?? null} scope={pick?.scope || "region"} status={data.open[(hero.slug || hero.listing_slug) as string] || null} />
            </NewTag>
          ) : (
            <p className="g-hero-sub">Nothing worth the drive yet today. We check again tomorrow morning.</p>
          )}
        </div>
      </section>

      <PuffPriceBox town={city} />

      {mine.length > 0 && (
        <section className="g-sec" aria-labelledby="g-mine">
          <div className="g-wrap">
            <div className="g-sec-head">
              <div>
                <div className="g-eyebrow">Saved on this phone</div>
                <h2 id="g-mine" className="g-display">My stores</h2>
              </div>
            </div>
            {mineWith.length > 0 && (
              <div className="g-row">
                {mineWith.map((m) => (
                  <MiniTicket key={m.slug} deal={m.deal!} origin={origin} />
                ))}
              </div>
            )}
            {mineWithout.length > 0 && (
              <p className="g-mine-none">
                No deal with a clear saving today at{" "}
                {mineWithout.map((m, i) => (
                  <span key={m.slug}>
                    {i > 0 ? (i === mineWithout.length - 1 ? " or " : ", ") : ""}
                    <Link href={`/dispensary/${m.slug}`}>{storeName({ slug: m.slug })}</Link>
                  </span>
                ))}
                . We check again in the morning.
              </p>
            )}
          </div>
        </section>
      )}

      {more.length > 0 && (
        <section className="g-sec g-sec-paper" aria-labelledby="g-more">
          <div className="g-wrap">
            <div className="g-sec-head">
              <div>
                <div className="g-eyebrow">{nearest ? "Nearest stores, best deal at each" : "Also worth the trip"}</div>
                <h2 id="g-more" className="g-display">{nearest ? "Closest to you" : city ? `More near ${city}` : "More across Central Illinois"}</h2>
              </div>
              <Link className="g-more" href="/deals">All {data.total}</Link>
            </div>
            <div className="g-row g-row-paper">
              {more.map((d) => (
                <NewTag key={d.deal_id} isNew={fresh.has(d.deal_id)} inside>
                  <MiniTicket deal={d} origin={origin} />
                </NewTag>
              ))}
            </div>
            {mine.length === 0 && (
              <p className="g-star-hint">
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 3.2l2.6 5.5 6 .7-4.4 4.1 1.2 5.9L12 16.5 6.6 19.4l1.2-5.9L3.4 9.4l6-.7L12 3.2Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>
                Got a regular store? Tap its star on any deal list and it shows up first here. Saved on this phone, no account.
              </p>
            )}
          </div>
        </section>
      )}

      <section className="g-sec" aria-labelledby="g-cats">
        <div className="g-wrap">
          <div className="g-sec-head">
            <div>
              <div className="g-eyebrow">What are you into?</div>
              <h2 id="g-cats" className="g-display">Shop by <span className="g-italic">the good stuff</span></h2>
            </div>
          </div>
          <div className="g-cats">
            {CATS.map((c) => (
              <Link key={c.slug} className="g-cat" href={`/deals/${c.slug}`}>
                <CategoryArt category={c.slug} className="g-cat-art" />
                <b>{c.label}</b>
                <span>{data.byCategory[c.slug] ? `${data.byCategory[c.slug]} in Central IL` : "See today's deals"}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Added Nov 28, below the deals: what the same size costs at every
          store near you, cheapest first. Secondary on purpose; the deal coupon
          stays the hero. */}
      {price && <PriceBoardSection hero={price} />}

      <section className="g-sec g-sec-night" aria-labelledby="g-towns">
        <div className="g-wrap">
          <div className="g-sec-head">
            <div>
              <div className="g-eyebrow">Pick your town</div>
              <h2 id="g-towns" className="g-display">Deals by town</h2>
            </div>
          </div>
          <div className="g-towns">
            {towns.map((t) => (
              <Link key={t.slug} className="g-town" href={`/city/${t.slug}`}>
                {t.name} <small>{t.n}</small>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="g-sec" aria-labelledby="g-alert">
        <div className="g-wrap">
          <div className="g-alert">
            <div>
              <TipGal compact tip="Psst. I'll send you the good ones." />
              <div className="g-eyebrow">Free. No account.</div>
              <h2 id="g-alert" className="g-display">Your town&rsquo;s best deals, <span className="g-italic g-gold-text">every Monday.</span></h2>
              <p>One email a week. Unsubscribe in one tap. Rather a ping on your phone? <Link href="/alerts">Turn on phone alerts</Link>.</p>
            </div>
            <GoldSignup defaultCity={city} />
          </div>
        </div>
      </section>

      <section className="g-sec g-sec-paper" aria-labelledby="g-trust">
        <div className="g-wrap">
          <Spot name="divider" size={150} className="g-divider" />
          <div className="g-sec-head">
            <div>
              <div className="g-eyebrow">Why trust it</div>
              <h2 id="g-trust" className="g-display">Straight from the counter</h2>
            </div>
            <Link className="g-more" href="/how-we-rank">How we rank</Link>
          </div>
          <div className="g-trust">
            <div className="g-trust-item">
              <Spot name="glass" size={52} />
              <div><b>Straight from the stores</b><span>Every deal is on the store&apos;s own website or menu: we read it there, or the store sends it and we check it there first. Never Leafly or Weedmaps.</span></div>
            </div>
            <div className="g-trust-item">
              <Spot name="clipboard" size={52} />
              <div><b>Checked daily</b><span>Last check {ctDay(data.lastSeen) || "today"}{ctTime(data.lastSeen) ? ` at ${ctTime(data.lastSeen)}` : ""}. Old deals drop off on their own.</span></div>
            </div>
            <div className="g-trust-item">
              <Spot name="shield" size={52} />
              <div><b>Nobody pays to rank</b><span>The biggest saving near you goes first. Stores can&rsquo;t buy a spot.</span></div>
            </div>
          </div>
        </div>
      </section>

      {faq}
    </div>
  );
}

/** Visible FAQ that backs the home page's FAQPage schema. */
export function GoldFaq({ entries }: { entries: { q: string; a: string }[] }) {
  return (
    <section className="g-sec g-sec-paper g-faq" aria-labelledby="g-faq">
      <div className="g-wrap">
        <div className="g-eyebrow">Good questions</div>
        <h2 id="g-faq" className="g-display">Asked a lot</h2>
        <div className="g-faq-list">
          {entries.map((e, i) => (
            <details key={i} className="g-faq-item">
              <summary>{e.q}</summary>
              <p>{e.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Days until Green Wednesday (Nov 25, 2026) in Central time, shown on the
 *  home page for the week before and the day itself; null otherwise. */
function greenWednesdayDays(): number | null {
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Chicago" }));
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const n = Math.round((new Date(2026, 10, 25).getTime() - today.getTime()) / 86400000);
  return n >= 0 && n <= 7 ? n : null;
}
