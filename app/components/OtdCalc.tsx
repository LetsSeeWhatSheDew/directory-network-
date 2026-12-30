"use client";
// Tag-price calculator for a deal page (Dec 27, 2026). Standing in the store,
// type the price on the tag; it takes the deal's percent off, then adds this
// store's Illinois + local tax (lib/taxRates: each tax on the shelf price). When we can't
// tell the product type from the deal, the shopper picks it (excise differs).
// Dec 29, 2026: the shopper says whether the tag already shows the deal, so a
// discount is never taken twice, and the math is shown line by line.
// The tax line is the total minus the price, so the rows always add up to the
// cent (rounding each tax separately left them a penny apart).
import { useId, useState } from "react";
import { calculateOutTheDoor, type CityTaxRates, type ThcTier } from "../../lib/taxRates";
import { OtdTag } from "./gold/PuffTag";

const TIERS: { t: ThcTier; label: string }[] = [
  { t: "flower", label: "Flower / pre-roll, 35% THC or under" },
  { t: "concentrate", label: "Vape / dab / flower over 35% THC" },
  { t: "edible", label: "Edible" },
];

const money = (n: number) => `$${n.toFixed(2)}`;

export default function OtdCalc({ rates, pct, tier }: { rates: CityTaxRates; pct: number | null; tier: ThcTier | null }) {
  const id = useId();
  const [tag, setTag] = useState("");
  const [pick, setPick] = useState<ThcTier>(tier || "flower");
  const [onTag, setOnTag] = useState(false); // the tag already shows the deal
  const t = tier || pick;
  const price = Number(tag.replace(/[^\d.]/g, ""));
  const ok = Number.isFinite(price) && price > 0 && price < 5000;
  const takeOff = pct && !onTag ? pct : 0;
  const afterDeal = ok ? Math.round(price * (1 - takeOff / 100) * 100) / 100 : 0;
  const r = ok ? calculateOutTheDoor(afterDeal, t, rates) : null;
  return (
    <div className="otd-calc">
      <label htmlFor={`${id}-tag`} className="otd-calc-label">
        {pct ? (onTag ? "Sale price on the tag" : "Regular price, before the deal") : "Price on the tag"}
      </label>
      {pct ? (
        <div className="otd-calc-tiers" role="radiogroup" aria-label="Does the tag already show the deal?">
          <button type="button" role="radio" aria-checked={!onTag} className={!onTag ? "on" : ""} onClick={() => setOnTag(false)}>Tag shows the regular price</button>
          <button type="button" role="radio" aria-checked={onTag} className={onTag ? "on" : ""} onClick={() => setOnTag(true)}>Tag already shows the deal</button>
        </div>
      ) : null}
      <div className="otd-calc-row">
        <span aria-hidden="true">$</span>
        <input
          id={`${id}-tag`}
          inputMode="decimal"
          autoComplete="off"
          placeholder="40"
          value={tag}
          onChange={(e) => setTag(e.target.value)}
          aria-describedby={`${id}-out`}
        />
      </div>
      {!tier && (
        <div className="otd-calc-tiers" role="radiogroup" aria-label="What is it?">
          {TIERS.map((x) => (
            <button key={x.t} type="button" role="radio" aria-checked={pick === x.t} className={pick === x.t ? "on" : ""} onClick={() => setPick(x.t)}>
              {x.label}
            </button>
          ))}
        </div>
      )}
      <p id={`${id}-out`} className="otd-calc-out" aria-live="polite">
        {r ? (
          <span className="otd-calc-math">
            {takeOff ? (
              <>
                <span><i>Regular price</i><b>{money(price)}</b></span>
                <span><i>Deal, {takeOff}% off</i><b>−{money(price - afterDeal)}</b></span>
              </>
            ) : null}
            <span><i>{takeOff ? "Price after the deal" : "Price"}</i><b>{money(afterDeal)}</b></span>
            <span><i>Illinois and {rates.taxTown ?? rates.city} tax</i><b>+{money(Math.round((r.outTheDoor - afterDeal) * 100) / 100)}</b></span>
            <span className="tot"><i>Total</i><OtdTag value={money(r.outTheDoor)} note="tax in" size="md" /></span>
          </span>
        ) : (
          <>Type the tag price to see your total with tax.</>
        )}
      </p>
    </div>
  );
}
