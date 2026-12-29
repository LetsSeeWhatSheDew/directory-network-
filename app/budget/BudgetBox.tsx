"use client";
// The Budget box (Dec 27, 2026): "I've got $40." Everything we can price out
// the door, tax in, cheapest first. Data comes from the server (lib/budget.ts);
// this only filters. Nothing guessed: percent-off deals have no price, so they
// aren't here.
import { useEffect, useMemo, useState } from "react";
import { brand } from "../../lib/brand";
import Link from "next/link";
import { withinBudget, type BudgetItem, type BudgetType } from "../../lib/budgetFilter";

const PRESETS = [20, 40, 60, 100];
const TYPES: [BudgetType | "all", string][] = [["all", "Anything"], ["flower", "Flower"], ["vape", "Vapes"], ["edible", "Edibles"]];
const money = (n: number) => `$${n.toFixed(2)}`;

export default function BudgetBox({ items, cities, defaultCity }: { items: BudgetItem[]; cities: string[]; defaultCity: string | null }) {
  const [budget, setBudget] = useState(40);
  const [city, setCity] = useState<string>(defaultCity && cities.includes(defaultCity) ? defaultCity : "");
  const [type, setType] = useState<BudgetType | "all">("all");
  // The homepage Puff Price box links here as ?b=40&town=Peoria (Dec 29, 2026).
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const b = Number(q.get("b"));
    const t = q.get("town");
    /* eslint-disable react-hooks/set-state-in-effect -- read once from the link that opened the page */
    if (b > 0 && b <= 1000) setBudget(b);
    if (t && cities.includes(t)) setCity(t);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [cities]);
  const fits = useMemo(() => withinBudget(items, budget, { city: city || null, type }), [items, budget, city, type]);
  const shown = fits.slice(0, 40);

  return (
    <div className="bb">
      <div className="bb-ask">
        <label className="bb-label" htmlFor="bb-amt">I&apos;ve got</label>
        <div className="bb-amt">
          <span aria-hidden="true">$</span>
          <input
            id="bb-amt"
            inputMode="decimal"
            value={Number.isFinite(budget) && budget > 0 ? String(budget) : ""}
            onChange={(e) => setBudget(Number(e.target.value.replace(/[^0-9.]/g, "")) || 0)}
            aria-describedby="bb-count"
          />
        </div>
        <div className="bb-presets" role="group" aria-label="Quick amounts">
          {PRESETS.map((p) => (
            <button key={p} type="button" className={p === budget ? "on" : ""} aria-pressed={p === budget} onClick={() => setBudget(p)}>
              ${p}
            </button>
          ))}
        </div>
      </div>
      <div className="bb-filters">
        <select aria-label="Town" value={city} onChange={(e) => setCity(e.target.value)}>
          <option value="">All of Central IL</option>
          {cities.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <div className="bb-types" role="group" aria-label="What kind">
          {TYPES.map(([k, label]) => (
            <button key={k} type="button" className={k === type ? "on" : ""} aria-pressed={k === type} onClick={() => setType(k)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <p id="bb-count" className="bb-count" aria-live="polite">
        {budget > 0
          ? fits.length
            ? `${fits.length} thing${fits.length === 1 ? "" : "s"} fit ${money(budget)}${city ? ` in ${city}` : ""} with tax, cheapest first.`
            : `Nothing we can price fits ${money(budget)}${city ? ` in ${city}` : ""} yet. Try a bit more, or all of Central IL.`
          : "Type an amount."}
      </p>
      {shown.length > 0 && (
        <ol className="bb-list">
          {shown.map((i) => (
            <li key={i.id}>
              <Link href={i.href} className="bb-row">
                <span className="bb-main">
                  <span className="bb-prod">{i.product}</span>
                  <span className="bb-sub">{i.size} · {i.store}, {i.city}{i.source === "menu" ? " · their menu" : " · posted deal"}</span>
                </span>
                <span className="g-otdtag g-otdtag-cream g-otdtag-sm bb-tag">
                  <span className="g-otdtag-k">{brand.otd.tag}</span>
                  <span className="g-otdtag-v"><b>{money(i.otd)}</b>{i.each ? <small>{money(i.each)} each</small> : <small>tax in</small>}</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
      {fits.length > shown.length && <p className="bb-more">Showing the {shown.length} cheapest. Pick a town or a kind to narrow it.</p>}
    </div>
  );
}
