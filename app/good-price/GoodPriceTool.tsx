"use client";

// "Is this a good price?" (week 1's free tool, Dec 29, 2026). The shopper types
// a shelf price; we add their town's tax and compare it with each store's
// cheapest at that size on the menus we read near them today.
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { calculateOutTheDoor, findCityRates } from "../../lib/taxRates";
import { GOOD_SIZES, cents, goodPriceVerdict, tierFor, type GoodPriceTown, type RefUnit } from "../../lib/goodPrice";
import { savedTownIn } from "../../lib/savedTown";
import { track } from "../../lib/track";
import { OtdTag } from "../components/gold/PuffTag";
import { directionsTo } from "../../lib/oneStop";

const money = (n: number) => `$${n.toFixed(2)}`;

const CSS = `
.gpt{border:1px solid rgba(16,32,26,.14);border-radius:20px;background:#FFFAF0;padding:18px;display:flex;flex-direction:column;gap:14px}
.gpt-row{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end}
.gpt label{display:flex;flex-direction:column;gap:6px;font-size:.85rem;font-weight:700;color:#10291C}
.gpt input[type=text],.gpt select{min-height:46px;border:1.5px solid rgba(16,32,26,.25);border-radius:12px;padding:0 12px;font:inherit;font-size:1.05rem;background:#fff;color:#10291C}
.gpt input[type=text]{width:9rem}
.gpt-sizes{display:flex;flex-wrap:wrap;gap:8px}
.gpt-size{min-height:42px;padding:0 14px;border-radius:999px;border:1.5px solid rgba(16,32,26,.25);background:#fff;font:inherit;font-weight:700;color:#10291C;cursor:pointer}
.gpt-size[aria-pressed=true]{background:#10291C;color:#F6DC8F;border-color:#10291C}
.gpt-out{border-top:1px solid var(--pp-border);padding-top:14px;display:flex;flex-direction:column;gap:8px}
.gpt-verdict{font-size:1.05rem;line-height:1.45;margin:0}
.gpt-good{color:#1F4A33;font-weight:800}
.gpt-small{font-size:.84rem;color:var(--pp-muted);line-height:1.5;margin:0}
.gpt-go{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center}
.gpt-go .g-btn{min-height:46px}
`;

export default function GoodPriceTool({ towns }: { towns: GoodPriceTown[] }) {
  const [ref, setRef] = useState<RefUnit>("eighth");
  const [slug, setSlug] = useState<string>(towns[0]?.slug || "peoria");
  const [raw, setRaw] = useState("");
  const counted = useRef(false);

  // The town this phone saved (after mount, so the first paint matches the server).
  useEffect(() => {
    const name = savedTownIn(towns.map((t) => t.name));
    const hit = name ? towns.find((t) => t.name === name) : null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the saved town
    if (hit) setSlug(hit.slug);
  }, [towns]);

  const town = towns.find((t) => t.slug === slug) || towns[0];
  const rates = town ? findCityRates(town.slug) : undefined;
  const price = Number(raw.replace(/[^0-9.]/g, ""));
  const valid = Number.isFinite(price) && price > 0 && price < 1000;
  const size = GOOD_SIZES.find((s) => s.ref === ref)!;

  const out = useMemo(() => {
    if (!valid || !rates || !town) return null;
    const total = cents(calculateOutTheDoor(price, tierFor(ref), rates).outTheDoor);
    return { total, v: goodPriceVerdict(total, town.refs[ref]) };
  }, [valid, rates, town, price, ref]);

  useEffect(() => {
    if (out && !counted.current) {
      counted.current = true;
      track("puff_check", { city: town?.name ?? null, meta: { from: `good_price_${ref}` } });
    }
  }, [out, town, ref]);

  if (!town) return <p className="gp-note">No town has prices to compare yet today.</p>;
  const where = `near ${town.name}`;
  // GPT-2 round 14: "5 of the 5 menus we read" is right, but "5 of the 10 nearby" is the honest picture.
  const all = town.allStores || 0;
  const n = out?.v.n || 0;
  const lead = all > n && n > 0 ? `We read ${n} of the ${all} store menus within 15 miles of ${town.name} today. ` : "";
  const cheap = out?.v.cheapest || null;

  return (
    <div className="gpt">
      <style>{CSS}</style>
      <div className="gpt-sizes" role="group" aria-label="What is it?">
        {GOOD_SIZES.map((s) => (
          <button key={s.ref} type="button" className="gpt-size" aria-pressed={s.ref === ref} onClick={() => setRef(s.ref)}>
            {s.label}
          </button>
        ))}
      </div>
      <div className="gpt-row">
        <label>
          Price on the shelf
          <input type="text" inputMode="decimal" placeholder="$35" value={raw} onChange={(e) => setRaw(e.target.value)} aria-describedby="gpt-help" />
        </label>
        <label>
          Your town
          <select value={town.slug} onChange={(e) => setSlug(e.target.value)}>
            {towns.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}
          </select>
        </label>
      </div>
      <p id="gpt-help" className="gpt-small">Before tax, the number on the tag or the menu.</p>

      {out && (
        <div className="gpt-out" aria-live="polite">
          {/* Puff Price is the name on every total (Matthew, Dec 29, 2026). */}
          <div><OtdTag value={money(out.total)} note={`with tax in ${town.name}`} size="md" /></div>
          {out.v.n === 0 ? (
            <p className="gpt-verdict">We didn&apos;t read any {size.word} prices {where} today, so there&apos;s nothing to compare yet.</p>
          ) : out.v.cheaper === 0 ? (
            <p className="gpt-verdict">
              <span className="gpt-good">Good price.</span> {lead}{lead
                ? n === 1 ? `It doesn't list ${size.one} for less.` : `None of the ${n} list ${size.one} for less.`
                : n === 1
                  ? `The one store menu we read ${where} today doesn't list ${size.one} for less.`
                  : `None of the ${n} store menus we read ${where} today list ${size.one} for less.`}
            </p>
          ) : (
            <p className="gpt-verdict">
              {lead
                ? <>{lead}{out.v.cheaper === n ? (n === 1 ? "It lists" : `All ${n} list`) : `${out.v.cheaper} of them list${out.v.cheaper === 1 ? "s" : ""}`} {size.one} for less (any brand or strain).</>
                : <>{out.v.cheaper} of the {n} store menu{n === 1 ? "" : "s"} we read {where} today list{n === 1 ? "s" : ""} {size.one} for less (any brand or strain).</>}
              {out.v.cheapest && (
                <> Cheapest: <b>{money(out.v.cheapest.otd)}</b> at <Link href={`/dispensary/${out.v.cheapest.slug}`}>{out.v.cheapest.store}</Link>{out.v.cheapest.city !== town.name ? ` (${out.v.cheapest.city})` : ""}, {money(out.v.over)} less.</>
              )}
              {out.v.median != null && n >= 2 && <> The middle of those {n} prices is {money(out.v.median)}.</>}
            </p>
          )}
          {out.v.cheaper > 0 && cheap && (
            <div className="gpt-go">
              {cheap.order ? (
                <a className="g-btn" href={cheap.order} target="_blank" rel="nofollow noopener" data-track="order_tap" data-track-slug={cheap.slug} data-track-from={`good_price_${ref}`} title={`Opens ${cheap.store}'s own menu. You order and pay the store.`}>
                  Open {cheap.store}&apos;s menu ↗
                </a>
              ) : null}
              <a className={cheap.order ? "g-more" : "g-btn"} href={directionsTo({ lat: cheap.lat ?? null, lng: cheap.lng ?? null, name: cheap.store, city: cheap.city })} target="_blank" rel="noopener noreferrer" data-track="directions_tap" data-track-slug={cheap.slug} data-track-from={`good_price_${ref}`}>
                Directions to {cheap.store} →
              </a>
            </div>
          )}
          <p className="gpt-small">
            Compared with each store&apos;s cheapest {size.word}, any brand, from its own menu today. A pricier brand can still be worth it to you.
            {ref === "cart_1g" ? <> Carts get Illinois&apos;s 25% cannabis tax; a cart labeled 35% THC or under gets 10%: <Link href="/illinois-cannabis-tax-calculator">check that one here</Link>.</> : null}
            {" "}Stores whose sites block automated reading aren&apos;t included. The counter always has the final word.
          </p>
          <Link className="g-more" href={`/cheapest/${town.slug}`}>See every store&apos;s price {where} →</Link>
        </div>
      )}
    </div>
  );
}
