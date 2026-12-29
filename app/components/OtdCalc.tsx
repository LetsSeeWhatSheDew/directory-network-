"use client";
// Tag-price calculator for a deal page (Dec 27, 2026). Standing in the store,
// type the price on the tag; it takes the deal's percent off, then adds this
// store's Illinois + local tax (lib/taxRates, IL DOR stacking). When we can't
// tell the product type from the deal, the shopper picks it (excise differs).
import { useId, useState } from "react";
import { calculateOutTheDoor, type CityTaxRates, type ThcTier } from "../../lib/taxRates";

const TIERS: { t: ThcTier; label: string }[] = [
  { t: "flower", label: "Flower / pre-roll" },
  { t: "concentrate", label: "Vape / dab" },
  { t: "edible", label: "Edible" },
];

const money = (n: number) => `$${n.toFixed(2)}`;

export default function OtdCalc({ rates, pct, tier }: { rates: CityTaxRates; pct: number | null; tier: ThcTier | null }) {
  const id = useId();
  const [tag, setTag] = useState("");
  const [pick, setPick] = useState<ThcTier>(tier || "flower");
  const t = tier || pick;
  const price = Number(tag.replace(/[^\d.]/g, ""));
  const ok = Number.isFinite(price) && price > 0 && price < 5000;
  const afterDeal = ok ? price * (1 - (pct || 0) / 100) : 0;
  const r = ok ? calculateOutTheDoor(afterDeal, t, rates) : null;
  return (
    <div className="otd-calc">
      <label htmlFor={`${id}-tag`} className="otd-calc-label">
        Price on the tag
      </label>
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
          <>
            {pct ? <>{money(price)} − {pct}% = {money(afterDeal)}, then {money(r.totalTax)} tax. </> : <>{money(price)} + {money(r.totalTax)} tax. </>}
            Your Puff Price: <b>{money(r.outTheDoor)}</b> in {rates.city}.
          </>
        ) : (
          <>Type the tag price to see what you&rsquo;ll pay at the register.</>
        )}
      </p>
    </div>
  );
}
