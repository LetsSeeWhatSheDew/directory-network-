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
.gpt-check{flex-direction:row !important;align-items:center;font-weight:500 !important}
.gpt-out{border-top:1px solid var(--pp-border);padding-top:14px;display:flex;flex-direction:column;gap:8px}
.gpt-total{font-family:var(--font-gold-display),Georgia,serif;font-size:2.1rem;line-height:1;font-weight:700;color:#10291C}
.gpt-verdict{font-size:1.05rem;line-height:1.45;margin:0}
.gpt-good{color:#1F4A33;font-weight:800}
.gpt-small{font-size:.84rem;color:var(--pp-muted);line-height:1.5;margin:0}
`;

export default function GoodPriceTool({ towns }: { towns: GoodPriceTown[] }) {
  const [ref, setRef] = useState<RefUnit>("eighth");
  const [cartOver35, setCartOver35] = useState(true);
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
    const total = cents(calculateOutTheDoor(price, tierFor(ref, cartOver35), rates).outTheDoor);
    return { total, v: goodPriceVerdict(total, town.refs[ref]) };
  }, [valid, rates, town, price, ref, cartOver35]);

  useEffect(() => {
    if (out && !counted.current) {
      counted.current = true;
      track("puff_check", { city: town?.name ?? null, meta: { from: `good_price_${ref}` } });
    }
  }, [out, town, ref]);

  if (!town) return <p className="gp-note">No town has prices to compare yet today.</p>;
  const where = `near ${town.name}`;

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
      {ref === "cart_1g" && (
        <label className="gpt-check">
          <input type="checkbox" checked={cartOver35} onChange={(e) => setCartOver35(e.target.checked)} />
          THC over 35% on the label (taxed at 25%; 35% or under is taxed at 10%)
        </label>
      )}
      <p id="gpt-help" className="gpt-small">Before tax, the number on the tag or the menu.</p>

      {out && (
        <div className="gpt-out" aria-live="polite">
          <div>
            <div className="gpt-small">Your total with tax in {town.name}</div>
            <div className="gpt-total">{money(out.total)}</div>
          </div>
          {out.v.n === 0 ? (
            <p className="gpt-verdict">We didn&apos;t read any {size.word} prices {where} today, so there&apos;s nothing to compare yet.</p>
          ) : out.v.cheaper === 0 ? (
            <p className="gpt-verdict">
              <span className="gpt-good">Good price.</span> {out.v.n === 1
                ? `The one store menu we read ${where} today doesn't list ${size.one} for less.`
                : `None of the ${out.v.n} store menus we read ${where} today list ${size.one} for less.`}
            </p>
          ) : (
            <p className="gpt-verdict">
              {out.v.cheaper} of the {out.v.n} store menu{out.v.n === 1 ? "" : "s"} we read {where} today list{out.v.n === 1 ? "s" : ""} {size.one} for less.
              {out.v.cheapest && (
                <> Cheapest: <b>{money(out.v.cheapest.otd)}</b> at <Link href={`/dispensary/${out.v.cheapest.slug}`}>{out.v.cheapest.store}</Link>{out.v.cheapest.city !== town.name ? ` (${out.v.cheapest.city})` : ""}, {money(out.v.over)} less.</>
              )}
              {out.v.median != null && <> The middle price is {money(out.v.median)}.</>}
            </p>
          )}
          <p className="gpt-small">
            Compared with each store&apos;s cheapest {size.word}, any brand, from its own menu today. A pricier brand can still be worth it to you.
            {ref === "cart_1g" && !cartOver35 ? " The carts we compare are all over 35% THC, so they carry more tax than yours." : ""}
            {" "}Stores whose sites block automated reading aren&apos;t included. The counter always has the final word.
          </p>
          <Link className="g-more" href={`/cheapest/${town.slug}`}>See every store&apos;s price {where} →</Link>
        </div>
      )}
    </div>
  );
}
