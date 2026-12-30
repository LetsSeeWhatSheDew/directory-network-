"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CITY_TAX_RATES,
  STATE_EXCISE_RATES,
  TAX_RATES_LAST_UPDATED,
  type ThcTier,
  calculateOutTheDoor,
  findCityRates,
  formatPercent,
  formatUsd,
} from "../../lib/taxRates";

const TIER_LABELS: Record<ThcTier, { title: string; sub: string }> = {
  // Dec 29, 2026: infused products are 20%; everything else (flower, vapes,
  // concentrates) is 10% or 25% by THC (IDOR: adjusted THC = delta-9 +
  // 0.877 x THCA; vapes by the THC in the solution).
  flower: {
    title: "35% THC or less",
    sub: "Most flower and pre-rolls · 10% excise",
  },
  concentrate: {
    title: "Over 35% THC",
    sub: "Most vapes and concentrates · 25% excise",
  },
  edible: {
    title: "Infused",
    sub: "Edibles, drinks, topicals · 20% excise",
  },
};

export default function Calculator({ defaultCitySlug = "peoria" }: { defaultCitySlug?: string }) {
  const [shelfPriceRaw, setShelfPriceRaw] = useState<string>("");
  const [tier, setTier] = useState<ThcTier>("flower");
  const [citySlug, setCitySlug] = useState<string>(defaultCitySlug);
  const cityRates = useMemo(() => findCityRates(citySlug) ?? CITY_TAX_RATES[0], [citySlug]);

  const shelfPrice = useMemo(() => {
    const cleaned = shelfPriceRaw.replace(/[^0-9.]/g, "");
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  }, [shelfPriceRaw]);

  const result = useMemo(
    () => calculateOutTheDoor(shelfPrice, tier, cityRates),
    [shelfPrice, tier, cityRates]
  );

  const showOutput = shelfPrice > 0;
  const exciseRate = STATE_EXCISE_RATES[tier];

  // Track view + calculation events without leaking shelf price.
  useEffect(() => {
    try {
      const w = window as unknown as { gtag?: (...args: unknown[]) => void };
      if (typeof w.gtag === "function") {
        w.gtag("event", "tax_calculator_viewed");
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (!showOutput) return;
    const bucket =
      shelfPrice <= 25 ? "0-25" : shelfPrice <= 50 ? "25-50" : shelfPrice <= 100 ? "50-100" : "100+";
    try {
      const w = window as unknown as { gtag?: (...args: unknown[]) => void };
      if (typeof w.gtag === "function") {
        w.gtag("event", "tax_calculator_calculated", {
          shelf_price_bucket: bucket,
          tier,
          city: cityRates.slug,
        });
      }
    } catch {}
  }, [showOutput, shelfPrice, tier, cityRates.slug]);

  return (
    <form
      className="calc"
      aria-label="Illinois cannabis tax calculator"
      onSubmit={(e) => e.preventDefault()}
    >
      <div className="calc-row">
        <label className="calc-field">
          <span className="calc-label">Shelf price</span>
          <span className="calc-input-wrap">
            <span className="calc-input-prefix" aria-hidden="true">$</span>
            <input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              value={shelfPriceRaw}
              onChange={(e) => setShelfPriceRaw(e.target.value)}
              className="calc-input"
              aria-label="Shelf price in dollars"
            />
          </span>
        </label>

        <fieldset className="calc-field calc-tier-field">
          <legend className="calc-label">What the label says</legend>
          <div className="calc-tier-row" role="radiogroup">
            {(Object.keys(TIER_LABELS) as ThcTier[]).map((t) => (
              <label
                key={t}
                className={`calc-tier ${tier === t ? "is-active" : ""}`}
              >
                <input
                  type="radio"
                  name="tier"
                  value={t}
                  checked={tier === t}
                  onChange={() => setTier(t)}
                  className="calc-tier-input"
                />
                <span className="calc-tier-title">{TIER_LABELS[t].title}</span>
                <span className="calc-tier-sub">{TIER_LABELS[t].sub}</span>
              </label>
            ))}
          </div>
          <span className="calc-tier-sub" style={{ display: "block", marginTop: 8 }}>
            Infused products (like edibles, drinks, tinctures and topicals) are 20% whatever the THC. For everything else, flower, pre-rolls, vapes and concentrates, THC decides: 10% at 35% or under, 25% over. Use the THC on the label (with THCA, it&apos;s THC plus 0.877 × THCA). Not on the label? Pick over 35%.
          </span>
        </fieldset>

        <label className="calc-field">
          <span className="calc-label">City</span>
          <select
            value={citySlug}
            onChange={(e) => setCitySlug(e.target.value)}
            className="calc-select"
            aria-label="Dispensary city"
          >
            {CITY_TAX_RATES.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.city}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div
        className={`calc-output ${showOutput ? "is-on" : "is-empty"}`}
        aria-live="polite"
      >
        {!showOutput ? (
          <p className="calc-output-empty">
            Enter a shelf price to see your total with tax.
          </p>
        ) : (
          <>
            <div className="calc-output-hero">
              <span className="calc-output-label">Your Puff Price</span>
              <span className="calc-output-amount">{formatUsd(result.outTheDoor)}</span>
              <span className="calc-output-effective">
                {formatPercent(result.effectiveRate, 1)} effective tax
              </span>
            </div>

            <dl className="calc-breakdown">
              <div className="calc-row-line">
                <dt>Shelf price</dt>
                <dd className="num">{formatUsd(result.shelfPrice)}</dd>
              </div>
              <div className="calc-row-line">
                <dt>
                  Cannabis Excise <span className="calc-pct">({formatPercent(exciseRate, 0)})</span>
                </dt>
                <dd className="num">+ {formatUsd(result.cannabisExcise)}</dd>
              </div>
              <div className="calc-row-line">
                <dt>
                  State Sales Tax <span className="calc-pct">({formatPercent(cityRates.stateSalesTax, 2)})</span>
                </dt>
                <dd className="num">+ {formatUsd(result.stateSalesTax)}</dd>
              </div>
              <div className="calc-row-line">
                <dt>
                  Local Sales Tax <span className="calc-pct">({formatPercent(cityRates.localSalesTax, 2)})</span>
                </dt>
                <dd className="num">+ {formatUsd(result.localSalesTax)}</dd>
              </div>
              <div className="calc-row-line">
                <dt>
                  {cityRates.county} County Cannabis ROT <span className="calc-pct">({formatPercent(cityRates.countyCannabisRot, 2)})</span>
                </dt>
                <dd className="num">+ {formatUsd(result.countyCannabisTax)}</dd>
              </div>
              <div className="calc-row-line">
                <dt>
                  {cityRates.city} Cannabis ROT <span className="calc-pct">({formatPercent(cityRates.municipalCannabisRot, 2)})</span>
                </dt>
                <dd className="num">+ {formatUsd(result.municipalCannabisTax)}</dd>
              </div>
              <div className="calc-row-line calc-row-total">
                <dt>Total tax</dt>
                <dd className="num">{formatUsd(result.totalTax)}</dd>
              </div>
            </dl>
          </>
        )}
      </div>

      {cityRates.slug === "east-peoria" && (
        <p className="calc-fresh">
          East Peoria&apos;s rate includes a 1% business-district tax that covers Cloud 9, but not NOXX or nuEra. At those two stores the total is about 1% of the price lower.
        </p>
      )}
      <p className="calc-fresh">
        Tax rates current as of {TAX_RATES_LAST_UPDATED}. County and city rates change quarterly; we update them when they do.
      </p>

      <style>{`
        .calc{
          background:var(--pp-surface);
          border:1px solid var(--pp-border);
          border-radius:14px;
          padding:24px;
        }
        @media(min-width:720px){.calc{padding:32px}}

        .calc-row{
          display:grid;grid-template-columns:1fr;gap:18px;margin-bottom:24px;
        }
        @media(min-width:720px){
          .calc-row{grid-template-columns:1fr 1fr;gap:20px}
          .calc-tier-field{grid-column:1 / -1}
        }

        .calc-field{
          display:flex;flex-direction:column;gap:8px;
          border:none;padding:0;margin:0;
        }
        .calc-label{
          font-family:var(--font-ui, system-ui, sans-serif);
          font-size:.78rem;font-weight:700;letter-spacing:.06em;
          text-transform:uppercase;color:var(--pp-muted);
        }
        .calc-input-wrap{
          display:flex;align-items:center;
          background:var(--pp-paper);border:1px solid var(--pp-border);border-radius:10px;
          padding:0 14px;height:52px;
        }
        .calc-input-wrap:focus-within{
          background:var(--pp-surface);border-color:var(--pp-signal-fill);
          box-shadow:0 0 0 3px color-mix(in srgb, var(--pp-mark) 14%, transparent);
        }
        .calc-input-prefix{
          color:var(--pp-muted);font-family:var(--font-mono);
          font-weight:700;font-size:1.1rem;margin-right:6px;
        }
        .calc-input{
          flex:1;border:none;background:transparent;outline:none;
          font-family:var(--font-mono);
          font-size:1.15rem;font-weight:600;color:var(--pp-ink);
          font-variant-numeric:tabular-nums;
        }
        .calc-select{
          height:52px;padding:0 14px;
          background:var(--pp-paper);border:1px solid var(--pp-border);border-radius:10px;
          font-family:var(--font-ui, system-ui, sans-serif);
          font-size:1rem;font-weight:600;color:var(--pp-ink);
          appearance:none;
          background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 14 14'><path d='M3 5l4 4 4-4' stroke='%236b7280' stroke-width='1.6' fill='none' stroke-linecap='round' stroke-linejoin='round'/></svg>");
          background-position:right 14px center;background-repeat:no-repeat;
          padding-right:36px;cursor:pointer;
        }
        .calc-select:focus{outline:none;border-color:var(--pp-signal-fill);box-shadow:0 0 0 3px color-mix(in srgb, var(--pp-mark) 14%, transparent);background-color:var(--pp-surface)}

        .calc-tier-row{
          display:grid;grid-template-columns:1fr;gap:8px;
        }
        @media(min-width:560px){
          .calc-tier-row{grid-template-columns:repeat(3,1fr)}
        }
        .calc-tier{
          display:flex;flex-direction:column;gap:2px;
          padding:12px 14px;border:1px solid var(--pp-border);border-radius:10px;
          cursor:pointer;background:var(--pp-paper);
          transition:transform calc(150ms * var(--pp-pace)) ease, opacity calc(150ms * var(--pp-pace)) ease;
          min-height:60px;
        }
        .calc-tier:hover{background:var(--pp-surface)}
        .calc-tier.is-active{
          background:var(--pp-surface);border-color:var(--pp-signal-fill);
          box-shadow:0 0 0 2px color-mix(in srgb, var(--pp-mark) 16%, transparent);
        }
        .calc-tier-input{position:absolute;opacity:0;pointer-events:none}
        .calc-tier-title{
          font-family:var(--font-ui, system-ui, sans-serif);
          font-size:.92rem;font-weight:700;color:var(--pp-ink);
        }
        .calc-tier-sub{
          font-family:var(--font-ui, system-ui, sans-serif);
          font-size:.74rem;color:var(--pp-muted);
          font-variant-numeric:tabular-nums;
        }

        .calc-output{
          background:var(--pp-paper);border:1px solid var(--pp-border);border-radius:12px;
          padding:24px;
        }
        @media(min-width:720px){.calc-output{padding:28px}}

        .calc-output.is-empty{
          padding:32px 24px;text-align:center;
        }
        .calc-output-empty{
          font-family:var(--font-ui, system-ui, sans-serif);
          font-size:.95rem;color:var(--pp-muted);
          margin:0;
        }

        .calc-output-hero{
          display:grid;grid-template-columns:1fr;gap:4px;
          padding-bottom:18px;margin-bottom:18px;
          border-bottom:1px solid var(--pp-border);
          align-items:baseline;
        }
        @media(min-width:560px){
          .calc-output-hero{
            grid-template-columns:auto 1fr auto;gap:14px;
          }
        }
        .calc-output-label{
          font-family:var(--font-ui, system-ui, sans-serif);
          font-size:.74rem;font-weight:700;letter-spacing:.1em;
          text-transform:uppercase;color:var(--pp-muted);
        }
        .calc-output-amount{
          font-family:var(--font-mono);
          font-size:clamp(1.8rem, 5vw, 2.5rem);
          font-weight:700;color:var(--pp-ink);
          letter-spacing:-.03em;
          font-variant-numeric:tabular-nums;
          line-height:1;
        }
        .calc-output-effective{
          font-family:var(--font-ui, system-ui, sans-serif);
          font-size:.78rem;font-weight:600;
          color:var(--pp-signal);background:var(--pp-best-tint);
          padding:4px 10px;border-radius:100px;
          justify-self:start;
        }
        @media(min-width:560px){.calc-output-effective{justify-self:end}}

        .calc-breakdown{margin:0;padding:0}
        .calc-row-line{
          display:flex;justify-content:space-between;align-items:baseline;
          padding:8px 0;
          border-bottom:1px dashed var(--pp-border);
        }
        .calc-row-line:last-child{border-bottom:none}
        .calc-row-line dt{
          font-family:var(--font-ui, system-ui, sans-serif);
          font-size:.92rem;color:var(--pp-body);
        }
        .calc-pct{
          font-size:.78rem;color:var(--pp-muted);
          font-variant-numeric:tabular-nums;
          margin-left:4px;
        }
        .calc-row-line dd.num{
          font-family:var(--font-mono);
          font-weight:600;font-size:.95rem;color:var(--pp-ink);
          font-variant-numeric:tabular-nums;
          margin:0;
        }
        .calc-row-total{padding-top:14px;margin-top:6px;border-top:1px solid var(--pp-border)}
        .calc-row-total dt{font-weight:700;color:var(--pp-ink)}
        .calc-row-total dd.num{font-size:1.1rem;font-weight:700}

        .calc-fresh{
          margin-top:18px;
          font-family:var(--font-ui, system-ui, sans-serif);
          font-size:.78rem;color:var(--pp-muted);
          font-style:italic;
          text-align:center;
        }
      `}</style>
    </form>
  );
}
