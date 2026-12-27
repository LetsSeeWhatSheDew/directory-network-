"use client";
// The Out-the-Door Price calculator for the feature's home page (Dec 27, 2026):
// pick a town and a percent off (if any), then OtdCalc does the tag math with
// that town's Illinois + local tax (lib/taxRates).
import { useState } from "react";
import OtdCalc from "./OtdCalc";
import { CITY_TAX_RATES } from "../../lib/taxRates";

const OFFS = [0, 10, 15, 20, 25, 30, 40, 50];

export default function OtdCityCalc({ defaultCity = "peoria" }: { defaultCity?: string }) {
  const [slug, setSlug] = useState(defaultCity);
  const [off, setOff] = useState(0);
  const rates = CITY_TAX_RATES.find((r) => r.slug === slug) || CITY_TAX_RATES[0];
  return (
    <div className="otd-citycalc">
      <div className="otd-citycalc-row">
        <label>
          <span>Town</span>
          <select value={rates.slug} onChange={(e) => setSlug(e.target.value)}>
            {CITY_TAX_RATES.map((r) => (
              <option key={r.slug} value={r.slug}>{r.city}</option>
            ))}
          </select>
        </label>
        <label>
          <span>Deal</span>
          <select value={off} onChange={(e) => setOff(Number(e.target.value))}>
            {OFFS.map((o) => (
              <option key={o} value={o}>{o === 0 ? "No deal" : `${o}% off`}</option>
            ))}
          </select>
        </label>
      </div>
      <OtdCalc rates={rates} pct={off || null} tier={null} />
    </div>
  );
}
