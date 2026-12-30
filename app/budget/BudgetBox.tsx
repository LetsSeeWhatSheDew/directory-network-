"use client";
// The budget page's one tool (Dec 29, 2026 rebuild; Matthew: "it feels like a
// data dump once you choose your price"). One "I've got" control drives
// everything:
//   * "Your $40 in Peoria": how many options fit, tax in;
//   * "Best fit for your budget": eighths / carts / gummy packs at the cheapest store;
//   * your options, each with its Puff Price, the money left from your budget,
//     and whether it's a posted deal or the store's menu price;
//   * with a town picked, its own and nearby stores (15 mi) first; farther
//     ones fold away with their miles.
// Data comes from the server (lib/budgetList.ts); this only filters.
// Nothing guessed: percent-off deals post no price, so they aren't here.
import { OtdTag } from "../components/gold/PuffTag";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { brand } from "../../lib/brand";
import { withinBudget, type BudgetItem, type BudgetType } from "../../lib/budgetFilter";
import { track } from "../../lib/track";
import { savedTownIn } from "../../lib/savedTown";

const PRESETS = [20, 40, 60, 100];
const TYPES: [BudgetType | "all", string][] = [["all", "Anything"], ["flower", "Flower"], ["vape", "Vapes"], ["edible", "Edibles"]];
const NEAR = 15; // miles, town center to town center
const FIRST = 6;
const money = (n: number) => `$${n.toFixed(2)}`;
const MOST: [BudgetType, string, string][] = [
  ["flower", "eighth", "eighths"],
  ["vape", "vape cart (1g)", "vape carts (1g)"],
  ["edible", "pack of 100mg gummies", "packs of 100mg gummies"],
];

function Row({ i, budget, miles }: { i: BudgetItem; budget: number; miles: number | null }) {
  return (
    <li>
      <Link href={i.href} className="bs-row">
        <span className="bs-main">
          <span className={`bs-kind ${i.source}`}>{i.source === "menu" ? "Menu price" : "Posted deal"}</span>
          <span className="bs-prod">{i.product}</span>
          <span className="bs-sub">
            {i.size} · {i.store}, {i.city}
            {miles != null && miles > 0 ? ` · ${Math.round(miles)} mi` : ""}
          </span>
          {i.note ? <span className="bs-note">{i.note}</span> : null}
        </span>
        <span className="bs-price">
          <OtdTag value={money(i.otd)} stub />
          <span>{i.each ? `${money(i.each)} each, tax in` : "tax in"}</span>
          <em>{money(Math.max(0, budget - i.otd))} left</em>
        </span>
      </Link>
      {i.order ? (
        <a className="pp-order bs-order" href={i.order.href} target="_blank" rel="nofollow noopener" data-track="order_tap" data-track-slug={i.order.slug} data-track-from={i.order.from} title={i.order.title}>
          Order on their menu ↗
        </a>
      ) : null}
    </li>
  );
}

export default function BudgetBox({ items, cities, miles }: { items: BudgetItem[]; cities: string[]; miles: Record<string, Record<string, number>> }) {
  const [raw, setRaw] = useState("40");
  const [town, setTown] = useState<string>("");
  const [type, setType] = useState<BudgetType | "all">("all");
  const [all, setAll] = useState(false);
  const [anywhere, setAnywhere] = useState(false); // chose "Anywhere in Central Illinois"
  const [sort, setSort] = useState<"price" | "budget" | "near">("price");
  // The homepage and /puff-price link here as ?b=40&town=Peoria. With no town
  // in the link, the town this phone picked before (the pp_loc cookie) is used.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const b = Number(q.get("b"));
    const t = q.get("town");
    /* eslint-disable react-hooks/set-state-in-effect -- read once from the link that opened the page */
    if (b > 0 && b <= 1000) setRaw(String(b));
    const saved = savedTownIn(cities);
    if (t && cities.includes(t)) setTown(t);
    else if (saved) setTown(saved);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [cities]);

  const budget = Number(raw.replace(/[^0-9.]/g, "")) || 0;
  const milesTo = (city: string): number | null => (town ? (city === town ? 0 : miles[town]?.[city] ?? null) : null);
  const fits = useMemo(() => withinBudget(items, budget, { type }), [items, budget, type]);
  const inReach = town ? fits.filter((i) => (milesTo(i.city) ?? Infinity) <= NEAR) : fits;
  // "Closest to Peoria": by town-center miles, then price.
  // "Closest to my budget": the most of the money used first.
  const near =
    town && sort === "near"
      ? [...inReach].sort((a, b) => (milesTo(a.city) ?? 999) - (milesTo(b.city) ?? 999) || a.otd - b.otd)
      : sort === "budget"
        ? [...inReach].sort((a, b) => b.otd - a.otd)
        : inReach;
  const far = town
    ? fits.filter((i) => (milesTo(i.city) ?? Infinity) > NEAR).sort((a, b) => (milesTo(a.city) ?? 999) - (milesTo(b.city) ?? 999) || a.otd - b.otd)
    : [];
  const shown = all ? near : near.slice(0, FIRST);
  const where = town ? `in ${town}` : "across Central Illinois";

  // "Best fit for your budget": the cheapest menu price per size among the stores in scope.
  const most = MOST.map(([t, one, many]) => {
    if (type !== "all" && type !== t) return null;
    const best = near.filter((i) => i.source === "menu" && i.type === t).sort((a, b) => a.otd - b.otd)[0];
    if (!best) return null;
    // Affordable at the listed price; the store's stock isn't something we can see.
    const qty = Math.floor(budget / best.otd);
    const spent = Math.round(qty * best.otd * 100) / 100;
    return {
      t,
      words: `${qty > 1 ? "Up to " : ""}${qty} ${qty === 1 ? one : many}`,
      at: `${money(best.otd)} each at ${best.store}${qty > 1 ? ` · ${money(spent)} total` : ""}`,
      left: `${money(Math.max(0, budget - spent))} left`,
    };
  }).filter(Boolean) as { t: string; words: string; at: string; left: string }[];

  return (
    <div className="bs">
      <div className="bs-ask">
        <label className="bs-label" htmlFor="bs-amt">I&apos;ve got</label>
        <div className="bs-amt">
          <span aria-hidden="true">$</span>
          <input
            id="bs-amt"
            inputMode="decimal"
            value={raw}
            onChange={(e) => { setRaw(e.target.value); setAll(false); }}
            onBlur={() => budget > 0 && track("search", { meta: { q: `budget:${budget}` } })}
            aria-describedby="bs-head"
          />
        </div>
        <div className="bs-chips" role="group" aria-label="Quick amounts">
          {PRESETS.map((p) => (
            <button key={p} type="button" className={p === budget ? "on" : ""} aria-pressed={p === budget} onClick={() => { setRaw(String(p)); setAll(false); }}>
              ${p}
            </button>
          ))}
        </div>
      </div>
      <div className="bs-filters">
        <select aria-label="Town" value={town} onChange={(e) => { setTown(e.target.value); setAnywhere(!e.target.value); setAll(false); if (!e.target.value && sort === "near") setSort("price"); }}>
          <option value="">All of Central IL</option>
          {cities.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <div className="bs-chips" role="group" aria-label="What kind">
          {TYPES.map(([k, label]) => (
            <button key={k} type="button" className={k === type ? "on" : ""} aria-pressed={k === type} onClick={() => { setType(k); setAll(false); }}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {!town && !anywhere && (
        <div className="bs-where" role="group" aria-label="Where should we look?">
          <b>Where should we look?</b>
          <div className="bs-chips">
            {cities.map((c) => (
              <button key={c} type="button" onClick={() => { setTown(c); setAll(false); }}>{c}</button>
            ))}
            <button type="button" className="bs-any" onClick={() => setAnywhere(true)}>Anywhere in Central Illinois</button>
          </div>
          <span>Pick your town and we&apos;ll show its stores and the ones nearby first.</span>
        </div>
      )}

      <div id="bs-head" className="bs-head" aria-live="polite">
        <div className="g-eyebrow">{brand.otd.name}{town ? ` · ${town}` : ""}</div>
        {budget > 0 ? (
          <>
            <h2 className="g-display">Your {money(budget).replace(".00", "")} {where}</h2>
            <p>
              {near.length
                ? `${near.length} option${near.length === 1 ? "" : "s"} fit, tax in${town ? `, at stores within ${NEAR} miles` : ""}.`
                : `Nothing we can price fits ${money(budget)} ${where} yet.`}
              {far.length ? ` ${far.length} more farther out.` : ""}
            </p>
          </>
        ) : (
          <h2 className="g-display">Type what you&apos;ve got</h2>
        )}
      </div>

      {budget > 0 && most.length > 0 && (
        <div className="bs-most">
          <span className="bs-most-k">Best fit for your budget, by kind</span>
          <ul>
            {most.map((m) => (
              <li key={m.t}><b>{m.words}</b><span>{m.at}</span><em>{m.left}</em></li>
            ))}
          </ul>
          <p className="bs-most-note">What your budget covers at the listed price. We can&apos;t see how many the store has.</p>
        </div>
      )}

      {shown.length > 0 && (
        <>
          <div className="bs-opthead">
            <h3 className="bs-h3">Your options</h3>
            <div className="bs-sort" role="group" aria-label="Sort">
              <button type="button" className={sort === "price" ? "on" : ""} aria-pressed={sort === "price"} onClick={() => setSort("price")}>Lowest {brand.otd.name}</button>
              <button type="button" className={sort === "budget" ? "on" : ""} aria-pressed={sort === "budget"} onClick={() => setSort("budget")}>Closest to my budget</button>
              {town ? <button type="button" className={sort === "near" ? "on" : ""} aria-pressed={sort === "near"} onClick={() => setSort("near")}>Closest to {town}</button> : null}
            </div>
          </div>
          <ol className="bs-list">
            {shown.map((i) => <Row key={i.id} i={i} budget={budget} miles={milesTo(i.city)} />)}
          </ol>
          {near.length > shown.length && (
            <button type="button" className="bs-all" onClick={() => setAll(true)}>See all {near.length} that fit</button>
          )}
        </>
      )}

      {far.length > 0 && (
        <details className="bs-far">
          <summary>{far.length} more that fit, farther than {NEAR} miles from {town}</summary>
          <ol className="bs-list">
            {far.slice(0, 30).map((i) => <Row key={i.id} i={i} budget={budget} miles={milesTo(i.city)} />)}
          </ol>
        </details>
      )}
    </div>
  );
}
