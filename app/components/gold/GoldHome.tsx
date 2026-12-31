import Link from "next/link";
import type { ReactNode } from "react";
import { CategoryArt, Grain } from "./Art";
import { DealGuyPitch, CAST, hostOfDay, Spot } from "./Mascot";
import GoldLocate from "./GoldLocate";
import GoldSignup from "./GoldSignup";
import { HeroTicket, MiniTicket, Arrow, menuReadLine, SizePicks } from "./Kit";
import { PriceBoardSection, type PriceHero } from "./GoldPrice";
import PuffPriceBox from "./PuffPriceBox";
import { NewTodayStyles, NewTag } from "./NewToday";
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
import { ctTime, ctDay, type GoldHome as Data, type GoldDeal } from "../../../lib/home/goldData";
import { pickAtSize, pickLabel, pickTopDeal } from "../../../lib/home/topPick";
import { countLine } from "../../../lib/cheapestDeal";

const CATS: { slug: string; label: string }[] = [
  { slug: "flower", label: "Flower" },
  { slug: "edibles", label: "Edibles" },
  { slug: "vapes", label: "Vapes" },
  { slug: "concentrate", label: "Dabs & wax" },
];


/** "; the rows under the Puff Price box do the same for 1g carts and 100mg edibles" (or what the rows show when the
 *  ticket isn't a dollar pick); nothing when there are no rows. */
function rowsLine(sizes: ("cart_1g" | "edible_100mg")[], ticketIsCheapest: boolean): string {
  if (!sizes.length) return "";
  const one = sizes.length === 1;
  const lead = one ? "; the row under the Puff Price box" : "; the rows under the Puff Price box";
  if (ticketIsCheapest) return `${lead} ${one ? "does" : "do"} the same for ${sizes.map((x) => (x === "cart_1g" ? "1g carts" : "100mg edibles")).join(" and ")}`;
  return `${lead} ${one ? "shows" : "show"} the cheapest ${sizes.map((x) => (x === "cart_1g" ? "1g cart" : "100mg edible")).join(" and ")} deal${one ? "" : "s"} with a price we can check`;
}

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
  // Today's pick: the cheapest eighth deal near you (lib/cheapestDeal; open or closed doesn't reorder it), else the
  // older pick (biggest advertised discount, open stores first, seen in the last two reads when that doesn't send
  // you farther); with no location exactly today's Deal of the Day. The daily phone alert calls the same function
  // (lib/home/topPick.ts), so the homepage and the alert never name different picks for a town.
  const pick = pickTopDeal(data, origin);
  const hero = (pick?.deal as GoldDeal) || null;
  const host = hostOfDay();
  // With a GPS point, the row is literally the closest stores; otherwise the
  // biggest savings in town.
  const nearest = gps && origin?.lat != null && origin?.lng != null;
  const more = (nearest ? closestList(data.all, 3, origin, hero?.deal_id || null) : lowestList(data.pool, 3, origin, hero?.deal_id || null)) as GoldDeal[];
  const city = origin?.city || null;
  // Under the ticket: the cheapest 1g cart and 100mg edible deals by the same rule and reach (Dec 31, 2026).
  const nearWord = nearest ? "near you" : city ? `near ${city}` : "near you";
  const sizeRows = (["cart_1g", "edible_100mg"] as const).map((size) => {
    const p = pickAtSize(data, size, origin);
    if (!p?.cheapest) return null;
    const where = p.scope === "region" ? "in Central IL" : p.scope === "widened" ? `within ${p.cheapest.radius} miles` : nearWord;
    return { size, label: pickLabel(p, nearWord), deal: p.deal as GoldDeal, miles: p.miles, count: p.cheapest.count, stores: p.cheapest.stores, older: p.cheapest.older, where };
  });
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
            <div className="g-eyebrow" style={{ marginTop: 14 }}>{data.total} deals at {data.stores} Central IL stores today</div>
            {/* Round 8 (Dec 29, 2026): what this is and why it's safe, before anything else.
                Dec 30 homepage round: the "N new today" chip is gone from the hero (new deals keep their tag on
                the cards), and the host stands without a speech bubble: the ticket already says what it is. */}
            <p className="g-hero-trust">Free, no account · 21+ · Nobody pays to rank · You order and pay the store directly</p>
            {gwDays != null && (
              <Link className="g-season" href="/green-wednesday">
                {gwDays === 0 ? "Green Wednesday is today" : gwDays === 1 ? "Green Wednesday is tomorrow" : "Green Wednesday · Nov 25"} <Arrow />
              </Link>
            )}
            <DealGuyPitch who={host} line={hero ? null : CAST[host].none} />
            {/* Dec 30, 2026 (homepage round): the "Where are you shopping today?" town row left the hero so the
                top pick is on the first screen. Town picks stay in the first-visit picker, the header's town
                button and "Deals by town" below. */}
            <GoldLocate serverCity={city} serverGps={gps} />
          </div>
          {hero ? (
            <div className="g-hero-pick">
            <NewTag isNew={fresh.has(hero.deal_id)}>
              <HeroTicket
                deal={hero}
                miles={pick?.miles ?? null}
                scope={pick?.scope || "region"}
                status={data.open[(hero.slug || hero.listing_slug) as string] || null}
                seal={false}
                label={pickLabel(pick, nearest ? "near you" : city ? `near ${city}` : "near you")}
                notes={pick?.cheapest ? [
                  countLine(pick.cheapest, pick.cheapest.size,
                    pick.scope === "region" ? "in Central IL" : pick.scope === "widened" ? `within ${pick.cheapest.radius} miles` : nearest ? "near you" : city ? `near ${city}` : "near you"),
                  menuReadLine(hero),
                ] : undefined}
              />
            </NewTag>
            </div>
          ) : (
            <p className="g-hero-sub">Nothing worth the drive yet today. We check again tomorrow morning.</p>
          )}
        </div>
      </section>

      <PuffPriceBox town={city} />
      {/* The cheapest 1g cart and 100mg edible deals (Dec 31, 2026): below the Puff Price box on the homepage (GPT-1),
          so the first phone screen stays the ticket and the box. */}
      {hero && sizeRows.some(Boolean) ? (
        <div className="g-wrap g-sizes-home">
          <SizePicks rows={sizeRows} />
        </div>
      ) : null}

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
                <h2 id="g-more" className="g-display"><Spot name="pin" size={30} className="g-h2-spot" />{nearest ? "Closest to you" : city ? `More near ${city}` : "More across Central Illinois"}</h2>
              </div>
            </div>
            {/* Dec 30 (GPT-1): three cards stacked on a phone, no sideways scroll; three across on wide screens. */}
            <div className="g-stack">
              {more.map((d) => (
                <NewTag key={d.deal_id} isNew={fresh.has(d.deal_id)} inside>
                  <MiniTicket deal={d} origin={origin} />
                </NewTag>
              ))}
            </div>
            <Link className="g-more g-more-all" href="/deals">See all {data.total} deals &rarr;</Link>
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
                <span>{data.byCategory[c.slug] ? `${data.byCategory[c.slug]} deal${data.byCategory[c.slug] === 1 ? "" : "s"}` : "See today's deals"}</span>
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
              <div className="g-eyebrow">Psst. Free, no account.</div>
              <h2 id="g-alert" className="g-display">Your town&rsquo;s best deals, <span className="g-italic g-gold-text">every Monday.</span></h2>
              <p>One email a week. Unsubscribe in one tap. Rather a ping on your phone? <Link href="/alerts">Turn on phone alerts</Link>.</p>
            </div>
            <GoldSignup defaultCity={city} />
          </div>
        </div>
      </section>

      {/* Dec 30, 2026 (GPT-1's call, Claude 1 agreed): "Why trust it" and the FAQ are one section, one band,
          trust in one paragraph instead of three cards. The top pick carries its own "Seen on ... at" line;
          the small cards don't (a calmer page, Matthew's ask; their deal pages show when each was checked). */}
      <section className="g-sec g-sec-paper" aria-labelledby="g-trust">
        <div className="g-wrap">
          <div className="g-sec-head">
            <div>
              <div className="g-eyebrow">Why trust it</div>
              <h2 id="g-trust" className="g-display"><Spot name="clipboard" size={30} className="g-h2-spot" />How PuffPrice works</h2>
            </div>
            <Link className="g-more" href="/how-we-rank">How we rank</Link>
          </div>
          <p className="g-how">
            We read each store&apos;s own website and menu several times a day, never Leafly or Weedmaps.
            {" "}Last read {ctDay(data.lastSeen) || "today"}{ctTime(data.lastSeen) ? ` at ${ctTime(data.lastSeen)}` : ""}.
            {" "}Nobody pays to rank: {pick?.cheapest
              ? "the ticket up top is the cheapest eighth deal with a price we can check"
              : "the ticket up top is the biggest advertised discount (no eighth deal has a price we can check right now)"}
            {rowsLine(hero ? sizeRows.filter(Boolean).map((r) => r!.size) : [], !!pick?.cheapest)}
            {"; the cards further down show each store's biggest saving."}
          </p>
          {faq}
        </div>
      </section>
    </div>
  );
}

/** Visible FAQ that backs the home page's FAQPage schema. */
export function GoldFaq({ entries, inline = false }: { entries: { q: string; a: string }[]; inline?: boolean }) {
  const list = (
    <div className="g-faq-list">
      {entries.map((e, i) => (
        <details key={i} className="g-faq-item">
          <summary>{e.q}</summary>
          <p>{e.a}</p>
        </details>
      ))}
    </div>
  );
  if (inline) {
    return (
      <div className="g-faq g-faq-inline">
        <h3 id="g-faq" className="g-faq-h">Asked a lot</h3>
        {list}
      </div>
    );
  }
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
