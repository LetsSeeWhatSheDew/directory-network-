"use client";
// The medical card calculator: a month of shelf spending → a year of tax at
// adult-use rates vs the medical rate, minus the card fee. Imports only pure
// modules (lib/medicalCard, lib/taxRates); no keys, no fetch.

import { useMemo, useState } from "react";
import { CITY_TAX_RATES, findCityRates, formatUsd, formatPercent, type ThcTier } from "../../lib/taxRates";
import { CARD_FEES, MEDICAL_SALES_RATE, TERMS, TIER_LABEL, yearlyComparison, type Term } from "../../lib/medicalCard";

const CSS = `
.mc{display:grid;gap:16px;margin:8px 0 6px;padding:18px;border-radius:18px;background:var(--pp-paper);border:1px solid var(--pp-border)}
.mc label{display:grid;gap:6px;font-weight:600;font-size:.95rem}
.mc small{font-weight:400;color:var(--pp-muted);font-size:.8rem}
.mc input[type=text],.mc select{font:inherit;font-size:1.05rem;padding:11px 12px;border-radius:12px;border:1px solid var(--pp-border);background:var(--pp-surface);color:var(--pp-ink);width:100%;min-width:0}
.mc-money{position:relative}
.mc-money span{position:absolute;left:12px;top:50%;transform:translateY(-50%);color:var(--pp-muted);font-size:1.05rem}
.mc-money input[type=text]{padding-left:26px;font-family:var(--font-mono)}
.mc-row{display:grid;grid-template-columns:1fr;gap:14px}
@media(min-width:640px){.mc-row{grid-template-columns:1fr 1fr}}
.mc-check{display:flex!important;grid-template-columns:none;align-items:flex-start;gap:10px!important;font-weight:500!important}
.mc-check input{margin-top:4px;width:18px;height:18px;flex:none}
.mc-out{margin-top:4px;border-top:1px solid var(--pp-border);padding-top:14px}
.mc-out table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
.mc-out td{padding:8px 0;border-bottom:1px solid var(--pp-border);vertical-align:top}
.mc-out td:last-child{text-align:right;white-space:nowrap;font-family:var(--font-mono);padding-left:12px}
.mc-out tr.mc-total td{font-weight:700;border-bottom:none;font-size:1.05rem}
.mc-big{display:grid;gap:2px;margin:0 0 12px;padding:14px 16px;border-radius:14px;background:#10291C;color:#F4EAD5}
.mc-big b{font-family:var(--font-gold-display),Georgia,serif;font-size:2.2rem;line-height:1.05;color:#F6DC8F}
.mc-big span{font-size:.9rem;color:rgba(244,234,213,.85)}
`;

export default function MedicalCalculator() {
  const [raw, setRaw] = useState("100");
  const [tier, setTier] = useState<ThcTier>("flower");
  const [citySlug, setCitySlug] = useState("peoria");
  const [term, setTerm] = useState<Term>(1);
  const [reduced, setReduced] = useState(false);

  const monthly = useMemo(() => {
    const n = Number(raw.replace(/[^0-9.]/g, ""));
    return Number.isFinite(n) ? Math.min(n, 100000) : 0;
  }, [raw]);
  const rates = findCityRates(citySlug) ?? CITY_TAX_RATES[0];
  const r = useMemo(() => yearlyComparison(monthly, tier, rates, { term, reduced }), [monthly, tier, rates, term, reduced]);
  const fee = CARD_FEES[reduced ? "reduced" : "regular"][term];

  return (
    <div className="mc">
      <style>{CSS}</style>
      <label>
        How much do you spend a month?
        <small>On the shelf, before tax.</small>
        <span className="mc-money">
          <span aria-hidden="true">$</span>
          <input type="text" inputMode="decimal" value={raw} onChange={(e) => setRaw(e.target.value)} aria-label="Monthly spend before tax, in dollars" />
        </span>
      </label>
      <div className="mc-row">
        <label>
          What you buy
          <select value={tier} onChange={(e) => setTier(e.target.value as ThcTier)}>
            {(["flower", "edible", "concentrate"] as ThcTier[]).map((t) => (
              <option key={t} value={t}>{TIER_LABEL[t]}</option>
            ))}
          </select>
        </label>
        <label>
          Where you buy
          <select value={citySlug} onChange={(e) => setCitySlug(e.target.value)}>
            {CITY_TAX_RATES.map((c) => (
              <option key={c.slug} value={c.slug}>{c.city}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="mc-row">
        <label>
          Card term
          <select value={term} onChange={(e) => setTerm(Number(e.target.value) as Term)}>
            {TERMS.map((t) => (
              <option key={t} value={t}>{t} year{t === 1 ? "" : "s"}: {formatUsd(CARD_FEES[reduced ? "reduced" : "regular"][t])}</option>
            ))}
          </select>
        </label>
        <label className="mc-check">
          <input type="checkbox" checked={reduced} onChange={(e) => setReduced(e.target.checked)} />
          <span>
            Reduced fee <small>(IDPH decides who gets it; its veterans page lists eligible veterans)</small>
          </span>
        </label>
      </div>

      {monthly > 0 && (
        <div className="mc-out" aria-live="polite">
          <div className="mc-big">
            {r.net > 0 ? (
              <>
                <span>A year, after the card fee</span>
                <b>{formatUsd(r.net)} less in tax</b>
                <span>{formatUsd(r.taxDifference)} less in tax, minus {formatUsd(r.cardPerYear)} a year for the card</span>
              </>
            ) : (
              <>
                <span>A year, after the card fee</span>
                <b>{formatUsd(-r.net)} more</b>
                <span>The card fee is more than the tax difference at this spend. It evens out at about {formatUsd(r.breakEvenMonthly)} a month.</span>
              </>
            )}
          </div>
          <table>
            <tbody>
              <tr><td>Spent on the shelf in a year</td><td>{formatUsd(r.yearlyShelf)}</td></tr>
              <tr><td>Tax at adult-use rates in {rates.city} ({formatPercent(r.adultUseRate)})</td><td>{formatUsd(r.adultUseTax)}</td></tr>
              <tr><td>Tax at the medical rate ({formatPercent(MEDICAL_SALES_RATE, 0)})</td><td>{formatUsd(r.medicalTax)}</td></tr>
              <tr><td>Card fee, {formatUsd(fee)} over {term} year{term === 1 ? "" : "s"}</td><td>−{formatUsd(r.cardPerYear)}</td></tr>
              <tr className="mc-total"><td>Difference in a year</td><td>{r.net >= 0 ? formatUsd(r.net) : `−${formatUsd(-r.net)}`}</td></tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
