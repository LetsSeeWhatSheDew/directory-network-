"use client";
// "Used this deal? Add it to my savings" on a deal page. Writes one record to
// this browser only (lib/savingsLog.ts); /savings adds them up. Dollar deals
// count their own figure; percent deals ask what the shopper paid (optional);
// anything else is kept with no dollar figure. Nothing is sent to PuffPrice.

import Link from "next/link";
import { useState } from "react";
import { addUse, removeUse, savedFromPaid, usedToday, type SavingsEntry } from "../../lib/savingsLog";
import { useSavingsLog, writeSavingsLog } from "./useSavingsLog";

const CSS = `
.ud{margin-top:14px;padding:12px 14px;border-radius:14px;border:1px dashed rgba(16,41,28,.3);font-size:.86rem;color:#10291c;line-height:1.45}
.ud-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px}
.ud button{font:inherit;font-size:.84rem;font-weight:700;min-height:40px;padding:.3rem .9rem;border-radius:999px;border:1.5px solid #10291c;background:transparent;color:#10291c;cursor:pointer}
.ud button.ud-go{background:#10291c;color:#f4ead5}
.ud button.ud-link{border:0;padding:0;min-height:0;text-decoration:underline;font-weight:600;color:#3c4a40}
.ud input{font:inherit;font-size:1rem;width:6.5em;min-height:40px;padding:.3rem .6rem;border-radius:10px;border:1.5px solid rgba(16,41,28,.35);background:#fffaf0;color:#10201a}
.ud a{color:#7a5214;font-weight:700}
.ud-small{font-size:.76rem;color:#3c4a40;margin:6px 0 0}
`;

/** Record a use stamped now (called from click handlers only). */
function markUsed(log: SavingsEntry[], e: Omit<SavingsEntry, "at">): boolean {
  return writeSavingsLog(addUse(log, { ...e, at: Date.now() }));
}

type Props = {
  dealId: string;
  store: string;
  title: string;
  /** The deal's own dollar saving (estimateSavings), when known. */
  dollars: number | null;
  /** Percent off, when the deal is a plain percent deal. */
  pct: number | null;
};

export default function UsedDealButton({ dealId, store, title, dollars, pct }: Props) {
  const log = useSavingsLog();
  const [asking, setAsking] = useState(false);
  const [paid, setPaid] = useState("");
  const [failed, setFailed] = useState(false);

  if (log == null) return null; // server render: storage is browser-only
  const today = usedToday(log, dealId);

  function save(saved: number | null, how: SavingsEntry["how"]) {
    const ok = markUsed(log || [], { id: dealId, store, title, saved, how });
    setFailed(!ok);
    setAsking(false);
  }

  function onUsed() {
    if (dollars != null && dollars > 0) save(dollars, "deal");
    else if (pct != null) setAsking(true);
    else save(null, "unknown");
  }

  if (today) {
    return (
      <div className="ud" role="status">
        <style>{CSS}</style>
        <div className="ud-row">
          <span>
            ✓ In your savings{today.saved != null ? `: about $${Math.round(today.saved)}` : ""}.
          </span>
          <Link href="/savings">See my savings →</Link>
          <button type="button" className="ud-link" onClick={() => writeSavingsLog(removeUse(log, today.id, today.at))}>
            Undo
          </button>
        </div>
      </div>
    );
  }

  const paidNum = Number(paid.replace(/[$,\s]/g, ""));
  const fromPaid = pct != null && paid ? savedFromPaid(paidNum, pct) : null;

  return (
    <div className="ud">
      <style>{CSS}</style>
      {!asking ? (
        <div className="ud-row">
          <span>Used this deal?</span>
          <button type="button" onClick={onUsed}>
            Add it to my savings
          </button>
        </div>
      ) : (
        <form
          className="ud-row"
          onSubmit={(e) => {
            e.preventDefault();
            if (fromPaid != null) save(fromPaid, "paid");
          }}
        >
          <label htmlFor={`ud-paid-${dealId}`}>What did you pay, after the {pct}% off? $</label>
          <input
            id={`ud-paid-${dealId}`}
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            value={paid}
            onChange={(e) => setPaid(e.target.value)}
          />
          <button type="submit" className="ud-go" disabled={fromPaid == null}>
            {fromPaid != null ? `Add $${Math.round(fromPaid)} saved` : "Add"}
          </button>
          <button type="button" className="ud-link" onClick={() => save(null, "unknown")}>
            Skip the amount
          </button>
        </form>
      )}
      <p className="ud-small">
        {failed
          ? "This browser won't let us save it (private window?)."
          : "Kept on this phone only. We never see it."}{" "}
        <Link href="/savings">My savings</Link>
      </p>
    </div>
  );
}
