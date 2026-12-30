import Link from "next/link";
import { compareHref, findHref } from "./PuffPriceBox";
import OrderMenuLink from "../OrderMenuLink";
import ShareLink from "../ShareLink";
import { milesLabel } from "../../../lib/exhale";
import {
  REF_DEF,
  REF_UNITS,
  money,
  checkedLabel,
  cleanProduct,
  type RefUnit,
  type CheapestBoard,
} from "../../../lib/menuPrices";

// Homepage price check (Nov 28): what the same size costs at every store near
// the visitor, out the door with tax, cheapest first. A secondary section
// below the deals; the deal coupon stays the hero. Data: lib/menuPrices.ts
// (each store's own menu; master_listings read with project_tag=green).

export type PriceHero = {
  board: CheapestBoard;
  unit: RefUnit;
  city: string;
  /** No saved town yet, so this is the Peoria default. */
  guessed?: boolean;
  /** No town picked: the board is all of Central Illinois. */
  region?: boolean;
};

const unitWord = (u: RefUnit) => (REF_DEF[u].short === "cart" ? "vape cart" : REF_DEF[u].short === "gummies" ? "gummies" : "eighth");
const unitTab = (u: RefUnit) => (REF_DEF[u].short === "cart" ? "Vape cart" : REF_DEF[u].short === "gummies" ? "Gummies" : "Eighth");

/** Eighth / Vape cart / Gummies. Plain links, so it works before JS loads. */
function UnitSwitch({ unit }: { unit: RefUnit }) {
  return (
    <nav className="g-cat-switch g-units" aria-label="Which size?">
      {REF_UNITS.map((u) => (
        <Link
          key={u}
          href={u === "eighth" ? "/#g-prices" : `/?unit=${u}#g-prices`}
          className={u === unit ? "on" : undefined}
          aria-current={u === unit ? "true" : undefined}
          scroll={false}
          rel="nofollow"
        >
          {unitTab(u)} <small>{REF_DEF[u].size}</small>
        </Link>
      ))}
    </nav>
  );
}

export function PriceBoardSection({ hero }: { hero: PriceHero }) {
  if (!hero.board.stores) return null;
  const ladder = hero.board.byRef[hero.unit];
  const best = ladder[0];
  return (
    <section className="g-sec g-sec-paper" id="g-prices" aria-labelledby="g-prices-h">
      <div className="g-wrap">
        <div className="g-sec-head">
          <div>
            <div className="g-eyebrow">Price check</div>
            <h2 id="g-prices-h" className="g-display">
              Cheapest {unitWord(hero.unit)} <span className="g-italic">{hero.region ? "across Central Illinois" : `near ${hero.city}`}</span>
            </h2>
          </div>
        </div>
        {hero.guessed && (
          <p className="g-note">
            Showing all of Central Illinois until you pick a town. <a href="#g-h1">Pick yours at the top</a> for prices near you.
          </p>
        )}
        <UnitSwitch unit={hero.unit} />
        {best && ladder.length > 1 && ladder[ladder.length - 1].otd - best.otd >= 1 && (
          <p className="g-note" style={{ marginTop: 10 }}>
            <b>Same size, different brands: up to {money(ladder[ladder.length - 1].otd - best.otd)} apart</b>{hero.region ? " across Central Illinois" : ` near ${hero.city}`}, tax in.
          </p>
        )}
        {best ? (
          <div className="g-group g-ladder-box">
            <ol className="g-lines g-ladder">
              {ladder.slice(0, 3).map((it, i) => {
                const ml = milesLabel(it.milesFrom ?? null);
                const diff = it.otd - best.otd;
                const name = cleanProduct(it.product, it.brand);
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
                      {name && <span className="g-ladder-prod">{name}</span>}
                      <OrderMenuLink it={it} from="home" />
                    </span>
                    <span className="g-ladder-cost">
                      <b className="g-display">{money(it.otd)}</b>
                      <small>{i === 0 ? "cheapest" : diff < 0.005 ? "tied" : diff < 1 ? `${Math.round(diff * 100)}¢ more` : `${money(diff)} more`}</small>
                    </span>
                  </li>
                );
              })}
            </ol>
            {ladder.length > 3 && (
              <Link className="g-more" href={hero.region ? "/cheapest" : compareHref(hero.city)} style={{ display: "inline-block", marginTop: 10 }}>See all {ladder.length} stores →</Link>
            )}
          </div>
        ) : (
          <p className="g-note">No store near {hero.city} had a fresh menu price for this size today. We don&rsquo;t guess.</p>
        )}
        <p className="g-note">
          {/* Dec 30 (Claude 1's page walk): same facts, a third the words. */}
          Lowest {REF_DEF[hero.unit].label.charAt(0).toLowerCase() + REF_DEF[hero.unit].label.slice(1)} at each store, any brand, tax in.{" "}
          {hero.board.stores} store menu{hero.board.stores === 1 ? "" : "s"}{hero.region ? "" : ` near ${hero.city}`}{hero.board.newest ? `, newest read ${checkedLabel(hero.board.newest)}` : ""}.
          {" "}Stores that block reading aren&rsquo;t listed. The counter always has the final word.
        </p>
        <p className="g-note">
          Know the brand you want?{" "}
          <Link href={findHref(hero.region ? null : hero.city)} data-track="puff_way" data-track-from="home-find">Find the same product at nearby stores →</Link>
        </p>
        {best && (
          <ShareLink
            className="g-more"
            from="home_prices"
            city={hero.region ? null : hero.city}
            url={hero.region ? "https://www.puffprice.com/cheapest" : `https://www.puffprice.com/cheapest/${best.citySlug}`}
            title="PuffPrice"
            text={`Cheapest ${unitWord(hero.unit)} ${hero.region ? "in Central Illinois" : `near ${hero.city}`} today: ${money(best.otd)} with tax at ${best.storeName}.`}
            label="Send this to a friend"
          />
        )}
      </div>
    </section>
  );
}
