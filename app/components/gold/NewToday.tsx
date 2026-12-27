// "New since yesterday" on the Gold Leaf home: a small count under the hero
// eyebrow that opens a short list, and a "New" tag on any ticket whose deal
// was first seen in the last 24 hours (lib/newDeals.ts). Styles live here so
// gold.css stays untouched.
import Link from "next/link";
import type { ReactNode } from "react";
import { amountOf, productOf, storeName } from "../../../lib/exhale";
import { NEW_WINDOW_HOURS } from "../../../lib/newDeals";
import type { GoldDeal } from "../../../lib/home/goldData";

const CSS = `
.g-new{margin-top:12px;max-width:440px;font-family:var(--g-body)}
.g-new>summary{display:inline-flex;align-items:center;gap:8px;list-style:none;cursor:pointer;padding:8px 14px;border-radius:999px;background:rgba(217,172,79,.14);color:var(--g-cream);font-size:14px;font-weight:600;min-height:40px}
.g-new>summary::-webkit-details-marker{display:none}
.g-new>summary:focus-visible{outline:2px solid var(--g-gold);outline-offset:2px}
.g-new>summary b{color:var(--g-gold-hi)}
.g-new-dot{width:8px;height:8px;border-radius:50%;background:var(--g-gold);flex:none}
.g-new-car{font-size:12px;color:var(--g-gold);transition:transform .15s}
.g-new[open] .g-new-car{transform:rotate(180deg)}
.g-new ul{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:6px}
.g-new li a{display:grid;grid-template-columns:auto 1fr;gap:2px 10px;padding:10px 12px;border-radius:14px;background:rgba(244,234,213,.06);border:1px solid var(--g-line);color:var(--g-cream);text-decoration:none;font-size:14px;line-height:1.35;text-align:left}
.g-new li a:hover{background:rgba(244,234,213,.1)}
.g-new-amt{grid-row:span 2;align-self:center;font-family:var(--g-display);font-weight:700;font-size:20px;color:var(--g-gold-hi);min-width:3.2ch}
.g-new-store{color:rgba(244,234,213,.72);font-size:13px}
.g-new-note{text-align:left;margin:8px 2px 0;font-size:12px;color:rgba(244,234,213,.66)}
.g-newwrap{position:relative;display:grid;scroll-snap-align:start}
.g-newtag{position:absolute;z-index:2;top:-9px;right:14px;padding:3px 10px;border-radius:999px;background:var(--g-gold);color:var(--g-forest);font-family:var(--g-body);font-size:11px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;box-shadow:0 2px 6px rgba(0,0,0,.25);pointer-events:none}
.g-newtag.in{top:18px;right:84px;box-shadow:none}
`;

/** Shared styles; render once per page that uses the pieces below. */
export function NewTodayStyles() {
  return <style>{CSS}</style>;
}

/** "N new since yesterday", opening a short list of them. Nothing when N = 0. */
export function NewTodayCount({ deals, show = 6 }: { deals: GoldDeal[]; show?: number }) {
  if (!deals.length) return null;
  const n = deals.length;
  return (
    <details className="g-new">
      <summary>
        {/* eslint-disable-next-line @next/next/no-img-element -- tiny decorative icon */}
        <img src="/brand/mascot/icons/sunrise.webp" alt="" aria-hidden="true" width={22} height={22} className="g-mini-medal" />
        <span>
          <b>{n} new</b> since yesterday
        </span>
        <span className="g-new-car" aria-hidden="true">▾</span>
      </summary>
      <ul>
        {deals.slice(0, show).map((d) => {
          const a = amountOf(d);
          return (
            <li key={d.deal_id}>
              <Link href={`/deal/${d.deal_id}`} data-track="deal_tap" data-track-deal={d.deal_id} data-track-from="home_new">
                <span className="g-new-amt">{a ? a.big : "New"}</span>
                <span>{productOf(d) || d.deal_title || "Deal"}</span>
                <span className="g-new-store">
                  {storeName(d)}
                  {d.city && !storeName(d).includes(d.city) ? ` · ${d.city}` : ""}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="g-new-note">
        {n > show ? `Showing the newest ${show}. ` : ""}First spotted on the store&rsquo;s own site in the last {NEW_WINDOW_HOURS} hours.
      </p>
    </details>
  );
}

/** Wraps a ticket and pins a "New" tag to it when `isNew`. `inside` keeps
 *  the tag within the card (for rows that clip their overflow). */
export function NewTag({ isNew, inside = false, children }: { isNew: boolean; inside?: boolean; children: ReactNode }) {
  if (!isNew) return <>{children}</>;
  return (
    <div className="g-newwrap">
      <span className={inside ? "g-newtag in" : "g-newtag"}>New</span>
      {children}
    </div>
  );
}
