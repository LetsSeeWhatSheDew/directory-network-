import Link from "next/link";
import { Arrow, Check } from "./Kit";
import { milesLabel } from "../../../lib/exhale";
import {
  REF_DEF,
  REF_UNITS,
  money,
  checkedLabel,
  cleanProduct,
  cleanBrand,
  type RefUnit,
  type CheapestItem,
  type CheapestBoard,
} from "../../../lib/menuPrices";

// The homepage's dollars-first hero: the cheapest eighth / cart / gummies
// near the visitor, out the door, on the same cream coupon as a deal, and
// every nearby store ranked by price under it. Data: lib/menuPrices.ts
// (each store's own menu; master_listings read with project_tag=green).

export type PriceHero = {
  board: CheapestBoard;
  unit: RefUnit;
  city: string;
};

const unitWord = (u: RefUnit) => (REF_DEF[u].short === "cart" ? "vape cart" : REF_DEF[u].short === "gummies" ? "gummies" : "eighth");
const unitTab = (u: RefUnit) => (REF_DEF[u].short === "cart" ? "Vape cart" : REF_DEF[u].short === "gummies" ? "Gummies" : "Eighth");

function directions(it: CheapestItem) {
  if (it.lat != null && it.lng != null) return `https://www.google.com/maps/dir/?api=1&destination=${it.lat},${it.lng}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${it.storeName} ${it.city} IL`)}`;
}

/** Eighth / Vape cart / Gummies. Plain links, so it works before JS loads. */
export function UnitSwitch({ unit }: { unit: RefUnit }) {
  return (
    <nav className="g-cat-switch g-units" aria-label="What are you buying?">
      {REF_UNITS.map((u) => (
        <Link key={u} href={u === "eighth" ? "/" : `/?unit=${u}`} className={u === unit ? "on" : undefined} aria-current={u === unit ? "true" : undefined} scroll={false} rel="nofollow">
          {unitTab(u)} <small>{REF_DEF[u].size}</small>
        </Link>
      ))}
    </nav>
  );
}

export function PriceTicket({ hero, status }: { hero: PriceHero; status?: { isOpen: boolean; label: string } | null }) {
  const ladder = hero.board.byRef[hero.unit];
  const best = ladder[0];
  const worst = ladder[ladder.length - 1];
  const spread = ladder.length > 1 ? worst.otd - best.otd : 0;
  const ml = milesLabel(best.milesFrom ?? null);
  const brand = cleanBrand(best.brand);
  return (
    <div>
      <article className="g-ticket" aria-label={`Cheapest ${unitWord(hero.unit)} near ${hero.city}: ${money(best.otd)} at ${best.storeName}`}>
        <div className="g-ticket-top">
          <div className="g-ticket-label">
            <span>Cheapest {unitWord(hero.unit)} near you</span>
            <span>{best.city}</span>
          </div>
          <div className="g-save g-display g-price">
            <span className="g-off g-price-sign">$</span>
            <span className="g-num">{best.otd.toFixed(2)}</span>
          </div>
          <p className="g-product">
            {brand ? `${brand} · ` : ""}
            {cleanProduct(best.product, best.brand)}
          </p>
          <p className="g-otd">Out the door, tax in.{best.onSale ? " On sale today." : ""}</p>
        </div>
        <div className="g-tear" aria-hidden="true" />
        <div className="g-ticket-bot">
          <div className="g-store">
            <div>
              <Link href={`/dispensary/${best.listingSlug}`} className="g-store-name">{best.storeName}</Link>
              <div className="g-meta">
                {status ? (
                  <span className={status.isOpen ? "g-open" : "g-closed"}>
                    <span className={`g-dot${status.isOpen ? "" : " closed"}`} />
                    {status.label}
                  </span>
                ) : (
                  <span>{best.city}, IL</span>
                )}
                {spread > 0.005 && <span><b className="g-keep">{money(spread)} less</b> than the priciest store near you</span>}
              </div>
            </div>
            {ml && (
              <div className="g-miles">
                {ml.replace(" mi", "")}
                <small>{ml.startsWith("under") ? "" : "miles"}</small>
              </div>
            )}
          </div>
          <a className="g-btn" href={directions(best)} target="_blank" rel="noopener noreferrer">
            Take me there <Arrow />
          </a>
        </div>
      </article>
      <p className="g-proof">
        <Check />
        <span>Read off {best.storeName}&rsquo;s own menu {checkedLabel(best.checkedAt)}. The counter always has the final word.</span>
      </p>
    </div>
  );
}

/** Every store near the visitor, cheapest first. Nobody pays for a spot. */
export function PriceLadder({ hero }: { hero: PriceHero }) {
  const ladder = hero.board.byRef[hero.unit];
  if (ladder.length < 2) return null;
  const best = ladder[0];
  return (
    <section className="g-sec" aria-labelledby="g-ladder">
      <div className="g-wrap">
        <div className="g-sec-head">
          <div>
            <div className="g-eyebrow">Every store, cheapest first</div>
            <h2 id="g-ladder" className="g-display">{REF_DEF[hero.unit].label} near {hero.city}</h2>
          </div>
          <Link className="g-more" href="/cheapest">All prices</Link>
        </div>
        <div className="g-group g-ladder-box">
          <ol className="g-lines g-ladder">
            {ladder.map((it, i) => {
              const ml = milesLabel(it.milesFrom ?? null);
              const diff = it.otd - best.otd;
              return (
                <li key={it.listingSlug} className={`g-line${i === 0 ? " g-ladder-best" : ""}`}>
                  <span className="g-line-art g-ladder-rank">{i + 1}</span>
                  <span className="g-line-text">
                    <Link href={`/dispensary/${it.listingSlug}`} className="g-ladder-store">{it.storeName}</Link>
                    <span className="g-ladder-sub">
                      {it.city}
                      {ml ? ` · ${ml}` : ""}
                      {it.onSale ? " · on sale" : ""}
                    </span>
                  </span>
                  <span className="g-ladder-cost">
                    <b className="g-display">{money(it.otd)}</b>
                    <small>{i === 0 ? "cheapest" : diff < 0.005 ? "tied" : `+${money(diff)}`}</small>
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
        <p className="g-ladder-note">Any brand, lowest price per store, tax included. Read from each store&rsquo;s own menu.</p>
      </div>
    </section>
  );
}
