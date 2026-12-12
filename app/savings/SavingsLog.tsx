"use client";
// The /savings list and totals (lib/savingsLog.ts). Every figure is an
// estimate and says so: the deal's own dollar saving, or what the shopper
// said they paid worked back through the percent. Uses with no dollar figure
// are listed but left out of the total, and we say how many.

import Link from "next/link";
import { totals, removeUse } from "../../lib/savingsLog";
import { useSavingsLog, writeSavingsLog } from "../components/useSavingsLog";

const CSS = `
.sv-stats{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:28px}
.sv-stat{background:var(--g-forest);color:var(--g-cream);border-radius:var(--g-r-tile);padding:16px 18px}
.sv-stat.alt{background:#fffaf0;color:var(--g-ink);border:1px solid var(--g-line-ink)}
.sv-l{font-size:12px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--g-gold)}
.sv-stat.alt .sv-l{color:var(--g-gold-ink)}
.sv-n{font-family:var(--g-display);font-weight:700;font-size:44px;line-height:1;margin-top:6px;letter-spacing:-.02em}
.sv-n small{font-size:20px;color:var(--g-gold);margin-right:2px}
.sv-stat.alt .sv-n small{color:var(--g-gold-ink)}
.sv-list{list-style:none;margin:20px 0 0;padding:0;display:grid;gap:8px}
.sv-item{display:grid;grid-template-columns:1fr auto;gap:2px 12px;align-items:center;background:#fffaf0;border:1px solid var(--g-line-ink);border-radius:14px;padding:12px 14px}
.sv-item a{color:var(--g-ink);font-weight:700;text-decoration:none;font-size:15px;line-height:1.35}
.sv-meta{font-size:13px;color:var(--g-ink-2)}
.sv-amt{grid-row:span 2;text-align:right;font-family:var(--g-display);font-weight:700;font-size:22px;color:var(--g-forest)}
.sv-amt.none{font-family:var(--g-body);font-size:13px;font-weight:600;color:var(--g-ink-2)}
.sv-x{font:inherit;font-size:12px;color:var(--g-ink-2);background:none;border:0;padding:4px 0;text-decoration:underline;cursor:pointer;justify-self:start}
.sv-empty{margin-top:28px}
.sv-empty a,.sv-foot a{color:var(--g-gold-ink);font-weight:700}
`;

const fmtDay = (ms: number) => new Date(ms).toLocaleDateString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric" });
const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

export default function SavingsLog() {
  const log = useSavingsLog();
  if (log == null) return <style>{CSS}</style>;

  if (!log.length) {
    return (
      <div className="sv-empty">
        <style>{CSS}</style>
        <p className="g-answer">
          <b>Nothing here yet.</b> Find a deal, buy it, then tap <b>Add it to my savings</b> on its deal page. We add up
          what you saved here, on this phone only. <Link href="/deals/all">See today&rsquo;s deals →</Link>
        </p>
      </div>
    );
  }

  const t = totals(log);
  const month = new Date().toLocaleString("en-US", { timeZone: "America/Chicago", month: "long" });
  return (
    <>
      <style>{CSS}</style>
      <div className="sv-stats">
        <div className="sv-stat">
          <div className="sv-l">{month}</div>
          <div className="sv-n">
            <small>about</small>
            {money(t.month)}
          </div>
        </div>
        <div className="sv-stat alt">
          <div className="sv-l">All time</div>
          <div className="sv-n">
            <small>about</small>
            {money(t.total)}
          </div>
        </div>
      </div>
      <p className="g-note">
        An estimate from {t.counted} deal{t.counted === 1 ? "" : "s"} you marked used: each deal&rsquo;s own dollar saving, or what you
        told us you paid worked back through the percent off.
        {t.unknown > 0 ? ` ${t.unknown} more ${t.unknown === 1 ? "has" : "have"} no dollar figure and ${t.unknown === 1 ? "isn't" : "aren't"} counted.` : ""}
      </p>

      <ul className="sv-list" aria-label="Deals you used">
        {log.map((e) => (
          <li key={`${e.id}-${e.at}`} className="sv-item">
            <Link href={`/deal/${e.id}`}>{e.title || "Deal"}</Link>
            <span className={e.saved != null ? "sv-amt" : "sv-amt none"}>{e.saved != null ? money(e.saved) : "no $ figure"}</span>
            <span className="sv-meta">
              {e.store ? `${e.store} · ` : ""}
              {fmtDay(e.at)}
              {e.how === "paid" ? " · from what you paid" : ""}
            </span>
            <button type="button" className="sv-x" onClick={() => writeSavingsLog(removeUse(log, e.id, e.at))}>
              Remove
            </button>
          </li>
        ))}
      </ul>
      <p className="g-note sv-foot">
        Kept in this browser only. PuffPrice never sees it, and clearing your site data wipes it.{" "}
        <Link href="/deals/all">Today&rsquo;s deals →</Link>
      </p>
    </>
  );
}
