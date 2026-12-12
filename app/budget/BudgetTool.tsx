"use client";

import { useState } from "react";
import Link from "next/link";
import { BUDGET_PRESETS, BUDGET_UNITS as REF_UNITS, UNIT_LABEL, budgetPicks, cheapestFor, money, parseBudget, type CheapestBoard } from "../../lib/budget";
import { track } from "../../lib/track";

const CSS = `
.bt-form{display:grid;gap:12px;margin:8px 0 18px}
.bt-amt{display:flex;flex-wrap:nowrap;align-items:center;gap:10px;font-family:var(--font-gold-display),Georgia,serif;font-size:2.1rem;color:var(--pp-ink)}
.bt-box{display:inline-flex;align-items:center;gap:2px;padding:2px 10px;border-radius:14px;border:2px solid var(--pp-border);background:var(--pp-surface)}
.bt-box:focus-within{outline:3px solid #D9AC4F;outline-offset:2px}
.bt-help{font-size:.82rem;color:var(--pp-muted)}
.bt-amt input{width:3.2em;font:inherit;padding:2px 0;border:0;background:transparent;color:inherit;outline:none}
.bt-chips{display:flex;flex-wrap:wrap;gap:8px}
.bt-chips button,.bt-town{font:inherit;font-size:.9rem;padding:7px 13px;border-radius:999px;border:1px solid var(--pp-border);background:var(--pp-surface);color:inherit;cursor:pointer}
.bt-chips button[aria-pressed=true]{border-color:#10291C;background:#10291C;color:#F4EAD5}
.bt-list{display:grid;gap:10px}
.bt-card{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 14px;align-items:center;padding:16px 18px;border-radius:18px;background:#10291C;color:#F4EAD5;text-decoration:none}
.bt-card:hover{background:#173A28}
.bt-l{font-size:.72rem;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#D9AC4F}
.bt-q{font-family:var(--font-gold-display),Georgia,serif;font-size:1.6rem;line-height:1.1;color:#F6DC8F}
.bt-s{font-size:.9rem;color:rgba(244,234,213,.85);overflow-wrap:anywhere}
.bt-r{text-align:right;font-variant-numeric:tabular-nums}
.bt-r b{display:block;font-size:1.15rem}
.bt-r span{display:block;font-size:.78rem;color:rgba(244,234,213,.75)}
.bt-none{padding:14px 16px;border-radius:14px;background:var(--pp-haze);border:1px solid var(--pp-haze-border);font-size:.95rem}
.bt-note{margin-top:14px;font-size:.82rem;color:var(--pp-muted)}
`;

const WORD: Record<string, [string, string]> = {
  eighth: ["eighth", "eighths"],
  cart_1g: ["vape cart (1g)", "vape carts (1g)"],
  gummies_100mg: ["pack of 100mg gummies", "packs of 100mg gummies"],
};

export default function BudgetTool({ board, towns, rung }: { board: CheapestBoard; towns: [string, string][]; rung: string }) {
  const [raw, setRaw] = useState("40");
  const [town, setTown] = useState("");
  const amount = parseBudget(raw);
  const picks = amount ? budgetPicks(board, amount, town || null) : [];
  const hasData = REF_UNITS.some((r) => board.byRef[r].length > 0);

  if (!hasData) {
    return (
      <p className="bt-none">
        We can&apos;t read store menus right now, so there are no prices to work with. Try <Link href="/deals/all">today&apos;s deals</Link> instead.
      </p>
    );
  }

  return (
    <>
      <style>{CSS}</style>
      <form className="bt-form" onSubmit={(e) => e.preventDefault()}>
        <label className="bt-amt" htmlFor="bt-amount">
          I&apos;ve got
          <span className="bt-box">
          $
          <input
            id="bt-amount"
            aria-label="Your budget in dollars"
            inputMode="decimal"
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            onBlur={() => amount && track("search", { meta: { q: `budget:${amount}` } })}
            aria-describedby="bt-help"
          />
          </span>
        </label>
        <div className="bt-chips" role="group" aria-label="Quick amounts">
          {BUDGET_PRESETS.map((p) => (
            <button key={p} type="button" aria-pressed={amount === p} onClick={() => setRaw(String(p))}>
              ${p}
            </button>
          ))}
        </div>
        <label htmlFor="bt-town" style={{ fontSize: ".9rem" }}>
          Town{" "}
          <select id="bt-town" className="bt-town" value={town} onChange={(e) => setTown(e.target.value)}>
            <option value="">Anywhere in Central Illinois</option>
            {towns.map(([slug, name]) => (
              <option key={slug} value={slug}>{name}</option>
            ))}
          </select>
        </label>
        <span id="bt-help" className="bt-help">Prices include Illinois and local cannabis tax.</span>
      </form>

      {!amount ? (
        <p className="bt-none">Type an amount in dollars.</p>
      ) : (
        <div className="bt-list" aria-live="polite">
          {picks.map((p) => (
            <Link key={p.ref} href={`/dispensary/${p.item.listingSlug}`} className="bt-card" data-track="website_tap" data-track-slug={p.item.listingSlug} data-track-from="budget">
              <div>
                <div className="bt-l">{UNIT_LABEL[p.ref]}</div>
                <div className="bt-q">
                  {p.qty} {WORD[p.ref][p.qty === 1 ? 0 : 1]}
                </div>
                <div className="bt-s">
                  at {p.item.storeName}, {p.item.city}
                  {p.storesInBudget > 1 ? ` · ${p.storesInBudget} stores fit your budget` : ""}
                </div>
              </div>
              <div className="bt-r">
                <b>{money(p.item.otd)}</b>
                <span>each, tax in</span>
                <span>{money(p.left)} left</span>
              </div>
            </Link>
          ))}
          {REF_UNITS.filter((r) => !picks.some((p) => p.ref === r)).map((r) => {
            const c = cheapestFor(board, r, town || null);
            return (
              <p key={r} className="bt-none">
                {UNIT_LABEL[r]}:{" "}
                {c ? `not quite. The cheapest is ${money(c.otd)} at ${c.storeName}.` : "no fresh menu price in this town today."}
              </p>
            );
          })}
        </div>
      )}
      <p className="bt-note">
        {rung}, from each store&apos;s own menu. A store we can&apos;t read isn&apos;t included. Full list on{" "}
        <Link href="/cheapest">cheapest today</Link>.
      </p>
    </>
  );
}
