"use client";

// "One stop" (Dec 29, 2026, Matthew: "Build it now"). Pick what you want; the one
// store near you with the lowest Puff Price for the whole list, then directions.
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ONE_STOP_SIZES, rankOneStop, directionsTo, readLabel, type OneStopTown } from "../../lib/oneStop";
import type { RefUnit } from "../../lib/goodPrice";
import { savedTownIn } from "../../lib/savedTown";
import { track } from "../../lib/track";
import { brand } from "../../lib/brand";

const money = (n: number) => `$${n.toFixed(2)}`;

const CSS = `
.ost{border:1px solid rgba(16,32,26,.14);border-radius:20px;background:#FFFAF0;padding:18px;display:flex;flex-direction:column;gap:14px}
.ost-k{font-size:.85rem;font-weight:700;color:#10291C;margin:0 0 6px}
.ost-sizes{display:flex;flex-wrap:wrap;gap:8px}
.ost-size{min-height:42px;padding:0 14px;border-radius:999px;border:1.5px solid rgba(16,32,26,.25);background:#fff;font:inherit;font-weight:700;color:#10291C;cursor:pointer}
.ost-size[aria-pressed=true]{background:#10291C;color:#F6DC8F;border-color:#10291C}
.ost label{display:flex;flex-direction:column;gap:6px;font-size:.85rem;font-weight:700;color:#10291C;max-width:14rem}
.ost select{min-height:46px;border:1.5px solid rgba(16,32,26,.25);border-radius:12px;padding:0 12px;font:inherit;font-size:1.05rem;background:#fff;color:#10291C}
.ost-win{border-top:1px solid var(--pp-border);padding-top:14px;display:flex;flex-direction:column;gap:12px}
.ost-stage{background:var(--g-forest,#10291C);border-radius:18px;padding:18px 14px}
.ost-ticket .ost-top{grid-template-columns:1fr;min-height:0;gap:10px}
.ost-tagline{font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--g-gold-ink,#8a6a1f)}
.ost-num{font-size:clamp(56px,16vw,88px);line-height:.9;letter-spacing:-.04em;color:var(--g-forest,#10291C);font-variant-numeric:tabular-nums}
.ost-taxin{font-size:14px;font-weight:700;color:var(--g-ink-2,#4f4a41);margin-top:4px}
.ost-tie{display:flex;flex-wrap:wrap;gap:8px}
.ost-tie a{font-weight:700;color:#10291C;text-underline-offset:3px}
.ost-save{justify-self:start;background:#F6DC8F;color:#10291C;font-weight:800;font-size:15px;border-radius:999px;padding:6px 12px;line-height:1.25}
.ost-eyebrow{font-size:11px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:#1F4A33}
.ost-lines{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px}
.ost-lines li{display:flex;justify-content:space-between;gap:12px;font-size:.95rem;border-bottom:1px dashed rgba(16,32,26,.18);padding-bottom:4px;font-variant-numeric:tabular-nums}
.ost-lines small{color:var(--pp-muted)}
.ost-rest{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.ost-rest li{display:flex;justify-content:space-between;gap:12px;font-size:.95rem;font-variant-numeric:tabular-nums}
.ost-small{font-size:.84rem;color:var(--pp-muted);line-height:1.5;margin:0}
.ost-cover{font-size:.84rem;color:#1F4A33;margin:-4px 0 0;line-height:1.45}
.ost-rest small{color:var(--pp-muted)}
`;

export default function OneStopTool({ towns }: { towns: OneStopTown[] }) {
  const [picks, setPicks] = useState<RefUnit[]>(["eighth"]);
  const [slug, setSlug] = useState<string>(towns[0]?.slug || "peoria");
  const touched = useRef(false);

  useEffect(() => {
    const name = savedTownIn(towns.map((t) => t.name));
    const hit = name ? towns.find((t) => t.name === name) : null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the saved town
    if (hit) setSlug(hit.slug);
  }, [towns]);

  const town = towns.find((t) => t.slug === slug) || towns[0];
  const order = useMemo(() => ONE_STOP_SIZES.map((s) => s.ref).filter((r) => picks.includes(r)), [picks]);
  const { rows, missing } = useMemo(() => (town ? rankOneStop(town.stores, order) : { rows: [], missing: 0 }), [town, order]);
  const orderKey = order.join("-");
  const townName = town?.name ?? null;

  const toggle = (r: RefUnit) => {
    touched.current = true;
    setPicks((p) => (p.includes(r) ? p.filter((x) => x !== r) : [...p, r]));
  };
  useEffect(() => {
    if (touched.current && orderKey) track("puff_check", { city: townName, meta: { from: `one_stop_${orderKey}` } });
  }, [orderKey, townName]);

  if (!town) return <p className="gp-note">No store menus were read in the last 36 hours, so there&apos;s nothing to compare yet.</p>;
  const where = `near ${town.name}`;
  const win = rows[0];
  const ties = win ? rows.slice(1).filter((r) => r.total === win.total) : [];
  const listWords = order.map((r) => ONE_STOP_SIZES.find((s) => s.ref === r)!.word).join(" + ");

  return (
    <div className="ost">
      <style>{CSS}</style>
      <div>
        <p className="ost-k" id="ost-what">What do you want?</p>
        <div className="ost-sizes" role="group" aria-labelledby="ost-what">
          {ONE_STOP_SIZES.map((s) => (
            <button key={s.ref} type="button" className="ost-size" aria-pressed={picks.includes(s.ref)} onClick={() => toggle(s.ref)}>
              {s.label}
            </button>
          ))}
        </div>
      </div>
      <label>
        Your town
        <select value={town.slug} onChange={(e) => setSlug(e.target.value)}>
          {towns.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}
        </select>
      </label>
      <p className="ost-cover">
        {town.allStores >= town.stores.length && town.allStores > 0
          ? `Comparing ${town.stores.length} of the ${town.allStores} stores within 15 miles of ${town.name}: the ones whose online menus we can read.`
          : `Comparing ${town.stores.length} store${town.stores.length === 1 ? "" : "s"} within 15 miles of ${town.name} whose online menus we can read.`}
        {/* Round 13 (GPT-2): say how many of those menus list the whole list, right where the count is. */}
        {order.length > 0 && town.stores.length > 1
          ? rows.length === town.stores.length
            ? ` All ${rows.length} list everything on your list.`
            : rows.length === 0
              ? ` None of them lists everything on your list.`
              : ` ${rows.length} of those ${town.stores.length} list everything on your list; ${town.stores.length - rows.length} ${town.stores.length - rows.length === 1 ? "doesn't, and may" : "don't, and may"} still carry some of it.`
          : ""}
      </p>

      <div className="ost-win" aria-live="polite">
        {!order.length ? (
          <p className="ost-small">Pick at least one thing above.</p>
        ) : !win ? (
          <p className="ost-small">No store menu we read {where} lists all of that today ({listWords}). Try fewer things.</p>
        ) : (
          <>
            <div className="ost-stage">
              <article className="g-ticket ost-ticket" aria-label={`Your cheapest one stop ${where}: ${win.store.name}, ${money(win.total)} with tax`}>
                <div className="g-ticket-top ost-top">
                  <div className="g-ticket-label"><span>Your cheapest one stop</span><span>{town.name}</span></div>
                  <div>
                    <div className="ost-tagline">{brand.otd.tag}{order.length > 1 ? " · whole list" : ""}</div>
                    <div className="g-display ost-num">{money(win.total)}</div>
                    <div className="ost-taxin">tax in</div>
                  </div>
                  {ties.length > 0 ? (
                    <div className="ost-save">Tied with {ties.map((t) => t.store.name).join(" and ")}</div>
                  ) : rows[1] ? (
                    <div className="ost-save">{money(rows[1].total - win.total)} less than {rows[1].store.name}</div>
                  ) : null}
                  <ul className="ost-lines">
                    {win.lines.map((l) => (
                      <li key={l.ref}>
                        <span>{ONE_STOP_SIZES.find((s) => s.ref === l.ref)!.label} <small>{l.item.product}</small></span>
                        <b>{money(l.item.otd)}</b>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="g-tear" aria-hidden="true" />
                <div className="g-ticket-bot">
                  <div className="g-store">
                    <div>
                      <Link href={`/dispensary/${win.store.slug}`} className="g-store-name">{win.store.name}</Link>
                      <div className="g-meta">
                        <span>{win.store.city}, IL</span>
                        {readLabel(win.store.readAt) ? <span>Menu read {readLabel(win.store.readAt)}</span> : null}
                      </div>
                    </div>
                  </div>
                  <a className="g-btn" href={directionsTo(win.store)} target="_blank" rel="noopener noreferrer" data-track="directions_tap" data-track-slug={win.store.slug} data-track-from="one_stop">
                    Take me there →
                  </a>
                  {ties.length > 0 && (
                    <div className="ost-tie">
                      {ties.map((t) => (
                        <a key={t.store.slug} href={directionsTo(t.store)} target="_blank" rel="noopener noreferrer" data-track="directions_tap" data-track-slug={t.store.slug} data-track-from="one_stop">
                          Or take me to {t.store.name} →
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </article>
            </div>
            <p className="ost-small">Each line is that store&apos;s cheapest of any brand, so this is the lowest you can pay there, not a typical basket.</p>
            {rows.length > 1 && (
              <>
                <div className="ost-eyebrow">Your list at other stores {where}</div>
                <ul className="ost-rest">
                  {rows.slice(1, 4).map((r) => (
                    <li key={r.store.slug}>
                      <span>
                        <Link href={`/dispensary/${r.store.slug}`}>{r.store.name}</Link>
                        {readLabel(r.store.readAt) ? <small> · read {readLabel(r.store.readAt)}</small> : null}
                      </span>
                      <span>{money(r.total)} <small>· {r.total === win.total ? "same total" : `${money(r.total - win.total)} more`}</small></span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <p className="ost-small">
              Each store&apos;s cheapest {listWords} from its own online menu (read in the last 36 hours), with that store&apos;s town tax. Brands and products differ from store to store.
              {missing > 0 ? ` ${missing} nearby store${missing === 1 ? "" : "s"} didn't list everything on your list, so we couldn't compare a full total there. ${missing === 1 ? "It" : "They"} may still carry some of it.` : ""}
              {" "}Stores whose sites block automated reading aren&apos;t included. A menu isn&apos;t a stock guarantee, and the counter always has the final word.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
