// lib/savingsLog.ts — "My savings", kept only in this browser.
//
// A shopper taps "I used this deal" on a deal page. We keep one small record
// in localStorage (never sent to us) and /savings adds them up. Honesty rules:
//   - Only deals the shopper says they used. Taps, views and clicks don't count.
//   - Dollars only when we know them: the deal's own dollar figure
//     (estimateSavings: exact prices or a flat $ off), or, for a percent deal,
//     the shopper's own "what I paid" worked back through the percent.
//   - Anything else is listed as used with no dollar figure and left out of
//     the total, and the page says how many.
// Pure functions here; the storage access lives in the client components.

export const SAVINGS_KEY = "pp_savings_v1";
export const MAX_ENTRIES = 300;

export type SavingsEntry = {
  /** Deal id. */
  id: string;
  store: string;
  title: string;
  /** Dollars saved, or null when we can't say. */
  saved: number | null;
  /** Where `saved` came from. */
  how: "deal" | "paid" | "unknown";
  /** When the shopper marked it used (ms). */
  at: number;
};

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);

/** Parse whatever is in storage; anything malformed is dropped, never thrown. */
export function parseLog(raw: string | null | undefined): SavingsEntry[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const out: SavingsEntry[] = [];
  for (const e of data) {
    if (!e || typeof e !== "object") continue;
    const r = e as Record<string, unknown>;
    const at = num(r.at);
    if (typeof r.id !== "string" || !r.id || at == null) continue;
    const saved = num(r.saved);
    const how = r.how === "deal" || r.how === "paid" ? r.how : "unknown";
    out.push({
      id: r.id.slice(0, 64),
      store: typeof r.store === "string" ? r.store.slice(0, 120) : "",
      title: typeof r.title === "string" ? r.title.slice(0, 200) : "",
      saved: saved == null || how === "unknown" ? null : Math.round(saved * 100) / 100,
      how: saved == null ? "unknown" : how,
      at,
    });
  }
  return out.sort((a, b) => b.at - a.at).slice(0, MAX_ENTRIES);
}

const ctDay = (ms: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));

/** Add a use, newest first. Marking the same deal twice on the same day
 *  (Central time) replaces the earlier mark instead of counting twice. */
export function addUse(log: SavingsEntry[], e: SavingsEntry): SavingsEntry[] {
  const day = ctDay(e.at);
  const rest = log.filter((x) => !(x.id === e.id && ctDay(x.at) === day));
  return [e, ...rest].slice(0, MAX_ENTRIES);
}

/** Remove one entry (by deal id + time). */
export function removeUse(log: SavingsEntry[], id: string, at: number): SavingsEntry[] {
  return log.filter((x) => !(x.id === id && x.at === at));
}

/** The most recent use of a deal today (Central time), if any. */
export function usedToday(log: SavingsEntry[], id: string, now = Date.now()): SavingsEntry | null {
  const day = ctDay(now);
  return log.find((x) => x.id === id && ctDay(x.at) === day) || null;
}

/**
 * Dollars saved on a percent-off deal from what the shopper paid after it:
 * paid = full × (1 − p), so saved = paid × p / (1 − p). Null for nonsense.
 */
export function savedFromPaid(paid: number, pct: number): number | null {
  if (!Number.isFinite(paid) || paid <= 0 || paid > 5000) return null;
  if (!Number.isFinite(pct) || pct <= 0 || pct >= 100) return null;
  return Math.round(((paid * pct) / (100 - pct)) * 100) / 100;
}

export type SavingsTotals = {
  /** Sum of known dollar figures, all time. */
  total: number;
  /** Same, this calendar month (Central time). */
  month: number;
  /** Entries with a dollar figure. */
  counted: number;
  /** Entries without one (left out of the totals). */
  unknown: number;
};

export function totals(log: SavingsEntry[], now = Date.now()): SavingsTotals {
  const thisMonth = ctDay(now).slice(0, 7);
  let total = 0;
  let month = 0;
  let counted = 0;
  let unknown = 0;
  for (const e of log) {
    if (e.saved == null) {
      unknown++;
      continue;
    }
    counted++;
    total += e.saved;
    if (ctDay(e.at).slice(0, 7) === thisMonth) month += e.saved;
  }
  return { total: Math.round(total), month: Math.round(month), counted, unknown };
}
