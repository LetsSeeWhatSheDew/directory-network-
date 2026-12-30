"use client";
// The Puff Price receipt, opened right on the homepage (Dec 30, 2026).
// Matthew: "click here to find out exactly what you'll pay when you walk out the door". GPT-1's design round:
// "a real shelf price going in, a Puff Price receipt coming out", with the tax lines under the total behind
// "What's your Puff Price?" (Matthew's words for that toggle, replacing "Show me the math").
// The shopper types the price on the tag; every tax is on that shelf price (lib/taxRates, corrected Dec 30).
// Where a town's stores sit in different tax areas (East Peoria: NOXX and nuEra pay 2.25% local, Cloud 9
// 3.25%; SHARE is taxed as Southern View), the picker lists each area by store, so a total never uses the
// wrong rate. The counter always has the final word. Without JavaScript the button is a plain link to
// /puff-price.
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { CITY_TAX_RATES, calculateOutTheDoor, STATE_EXCISE_RATES, STORE_LOCAL_SALES_TAX, storeRates, type CityTaxRates, type ThcTier } from "../../../lib/taxRates";
import { OtdTag } from "./PuffTag";

// Same words as the deal-page calculator (app/components/OtdCalc.tsx), so the tier each choice assumes is said.
const KINDS: { t: ThcTier; label: string }[] = [
  { t: "flower", label: "Flower / pre-roll, 35% THC or under" },
  { t: "concentrate", label: "Vape / dab / flower over 35% THC" },
  { t: "edible", label: "Edible" },
];

const money = (n: number) => `$${n.toFixed(2)}`;
const pct = (r: number) => `${(Math.round(r * 10000) / 100).toString()}%`;
const cents = (n: number) => Math.round(n * 100) / 100;

/** One choice per tax area: a town with one rate is one choice; a town whose stores differ lists them. */
type Area = { key: string; city: string; label: string; rates: CityTaxRates };
const AREAS: Area[] = CITY_TAX_RATES.flatMap((c) => {
  const groups = new Map<string, string[]>();
  for (const [slug, o] of Object.entries(STORE_LOCAL_SALES_TAX)) {
    if (o.city !== c.city) continue;
    const k = `${o.localSalesTax}|${o.taxTown || ""}`;
    groups.set(k, [...(groups.get(k) || []), slug]);
  }
  if (!groups.size) return [{ key: c.city, city: c.city, label: c.city, rates: c }];
  const split = [...groups.values()].map((slugs) => {
    const r = storeRates(c, slugs[0]);
    const names = slugs.map((s) => STORE_LOCAL_SALES_TAX[s].name || s).join(", ");
    return { key: `${c.city}|${slugs.join(",")}`, city: c.city, label: `${c.city}: ${names}${r.taxTown ? ` (${r.taxTown})` : ""}`, rates: r };
  });
  return [{ key: c.city, city: c.city, label: `${c.city}: other stores`, rates: c }, ...split];
});

export default function PuffReceipt({ town, hub, label }: { town: string | null; hub: string; label: string }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [tag, setTag] = useState("40");
  const [kind, setKind] = useState<ThcTier>("flower");
  const start = AREAS.find((a) => a.key.toLowerCase() === (town || "").trim().toLowerCase()) || AREAS[0];
  const [areaKey, setAreaKey] = useState(start.key);
  const box = useRef<HTMLDivElement>(null);
  // A ticket's "Check your Puff Price" link: #pp=<shelf>~<tier>~<city>~<store slug> opens the receipt filled in.
  useEffect(() => {
    const read = () => {
      const h = decodeURIComponent(window.location.hash || "");
      const m = /^#pp=([\d.]+)~(flower|concentrate|edible)~([^~]*)~([^~]*)$/.exec(h);
      if (!m) return;
      const price = Number(m[1]);
      if (!(price > 0 && price < 5000)) return;
      const [city, slug] = [m[3], m[4]];
      const area =
        AREAS.find((a) => a.city === city && slug && (a.key.split("|")[1] || "").split(",").includes(slug)) ||
        AREAS.find((a) => a.key === city);
      setTag(String(price));
      setKind(m[2] as ThcTier);
      if (area) setAreaKey(area.key);
      setOpen(true);
      requestAnimationFrame(() => box.current?.scrollIntoView({ block: "center" }));
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const area = AREAS.find((a) => a.key === areaKey) || start;
  const rates = area.rates;
  const place = rates.taxTown ?? rates.city;
  const price = Number(tag.replace(/[^\d.]/g, ""));
  const ok = Number.isFinite(price) && price > 0 && price < 5000;
  const r = ok ? calculateOutTheDoor(price, kind, rates) : null;
  const lines = r
    ? [
        { k: `Illinois cannabis tax, ${pct(STATE_EXCISE_RATES[kind])}`, s: "cannabis", v: r.cannabisExcise },
        { k: `Illinois sales tax, ${pct(rates.stateSalesTax)}`, s: "state", v: r.stateSalesTax },
        { k: `${place} sales tax, ${pct(rates.localSalesTax)}`, s: "local", v: r.localSalesTax },
        { k: `${rates.county} County cannabis tax, ${pct(rates.countyCannabisRot)}`, s: "county", v: r.countyCannabisTax },
        ...(rates.municipalCannabisRot > 0 ? [{ k: `${place} cannabis tax, ${pct(rates.municipalCannabisRot)}`, s: "city", v: r.municipalCannabisTax }] : []),
      ]
    : [];
  // Each line is rounded to the cent; the total comes from the unrounded taxes, so say so when they differ.
  const rounded = r ? Math.abs(cents(price + lines.reduce((s, l) => s + cents(l.v), 0)) - cents(r.outTheDoor)) >= 0.005 : false;

  return (
    <div className="g-rcpt-wrap" ref={box}>
      <a
        className="g-pp-go"
        href={hub}
        aria-expanded={open}
        aria-controls={`${id}-rcpt`}
        data-track="puff_way"
        data-track-from="home-receipt"
        onClick={(e) => {
          e.preventDefault();
          setOpen((o) => !o);
        }}
      >
        {open ? "Close" : `Find out what you'll pay walking out the door →`}
      </a>
      {open && (
        <div id={`${id}-rcpt`} className="g-rcpt" role="region" aria-label={`${label} receipt`}>
          <div className="g-rcpt-head">
            <span>{label} receipt</span>
            <span>{place}, IL</span>
          </div>
          <label className="g-rcpt-label" htmlFor={`${id}-tag`}>Price on the tag</label>
          <div className="g-rcpt-price">
            <span aria-hidden="true">$</span>
            <input id={`${id}-tag`} inputMode="decimal" autoComplete="off" value={tag} onChange={(e) => setTag(e.target.value)} aria-describedby={`${id}-total`} />
          </div>
          <div className="g-rcpt-kinds" role="radiogroup" aria-label="What is it?">
            {KINDS.map((x) => (
              <button key={x.t} type="button" role="radio" aria-checked={kind === x.t} className={kind === x.t ? "on" : ""} onClick={() => setKind(x.t)}>
                {x.label}
              </button>
            ))}
          </div>
          <label className="g-rcpt-label" htmlFor={`${id}-town`}>Store&apos;s town</label>
          <select id={`${id}-town`} className="g-rcpt-town" value={area.key} onChange={(e) => setAreaKey(e.target.value)}>
            {AREAS.map((a) => (
              <option key={a.key} value={a.key}>{a.label}</option>
            ))}
          </select>
          <div className="g-rcpt-tear" aria-hidden="true" />
          <div id={`${id}-total`} className="g-rcpt-total" aria-live="polite">
            {r ? (
              <>
                <span>You pay walking out the door</span>
                <OtdTag value={money(r.outTheDoor)} note="tax in" size="md" />
              </>
            ) : (
              <span>Type the price on the tag to see your {label}.</span>
            )}
          </div>
          {/* Dec 30, 2026 (Matthew read "$50" as "$40 plus the 10% tax"): every tax in the total is named and
              priced in plain sight, so nobody has to open the math to see what's in it. */}
          {r && (
            <p className="g-rcpt-taxes">
              <b>{money(cents(r.outTheDoor - price))} in tax:</b>{" "}
              {lines.map((l, i) => (
                <span key={l.s}>{i > 0 ? " · " : ""}<span className="nw">{l.s} {money(cents(l.v))}</span></span>
              ))}
            </p>
          )}
          {r && (
            <details className="g-rcpt-math">
              <summary>What&apos;s your {label}?</summary>
              <dl>
                <div><dt>Price on the tag</dt><dd>{money(price)}</dd></div>
                {lines.map((l) => (
                  <div key={l.k}><dt>{l.k}</dt><dd>+{money(cents(l.v))}</dd></div>
                ))}
                <div className="tot"><dt>{label}</dt><dd>{money(r.outTheDoor)}</dd></div>
              </dl>
              <p>
                Every tax is on the price on the tag.{rounded ? " Each line is rounded to the cent; the total is figured before rounding." : ""} THC means adjusted THC (delta-9 plus 0.877 × THCA) for flower and dabs, and the THC in the oil for a cart; a cart at 35% or under is taxed like flower:{" "}
                <Link href="/illinois-cannabis-tax-calculator">use the full calculator</Link>.
              </p>
            </details>
          )}
          <p className="g-rcpt-fine">Uses the tax rate at the street address of the stores we list there. The counter always has the final word.</p>
        </div>
      )}
    </div>
  );
}
