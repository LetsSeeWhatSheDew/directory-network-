// lib/usualPrice.ts
// =============================================================================
// "Is this actually a deal?" — today's shelf price against the store's own
// usual price for the same thing.
//
// The thing is the store's cheapest item at one reference size (an eighth, a
// 1g cart, 100mg of gummies: lib/menuPrices REF_DEF). For each day in the
// last USUAL_WINDOW_DAYS we take that day's cheapest pre-tax shelf price at
// the store (the "daily floor", from one menu read that day); the usual price
// is the median of those floors, today left out. Median, so one odd day (a
// one-off flash price, a misread) doesn't move it.
//
// HARD RULE: with fewer than USUAL_MIN_DAYS days of history the store gets
// no comparison at all. We say nothing rather than guess.
//
// Pure (no fetch, no env), so client and server code can both import it and
// tests/unit/usualPrice.test.ts covers it. The reader is lib/menuHistory.ts.
// =============================================================================

export const USUAL_WINDOW_DAYS = 30;
/** A week of reads before we call anything "usual". */
export const USUAL_MIN_DAYS = 7;

export type DayFloor = { day: string; pretax: number };

export type Usual = {
  usual: number; // median daily floor, pre-tax, USD
  days: number;  // days of history behind it (today excluded)
  low: number;   // lowest daily floor in the window
  high: number;  // highest daily floor in the window
};

export type UsualVerdict = "below" | "same" | "above";

export type UsualComparison = {
  verdict: UsualVerdict;
  todayOtd: number;
  usualOtd: number;   // the usual pre-tax price with this store's same tax rate
  todayPretax: number;
  usualPretax: number;
  days: number;
  /** The menu shows today's price as a sale (a struck-through regular price). */
  onSale: boolean;
  /** The menu calls today's price a sale, but it is no lower than usual. */
  saleNotLower: boolean;
};

/** "2026-12-12" — the calendar day in Central time. */
export function chicagoDay(iso: string): string {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  // en-CA formats as YYYY-MM-DD.
  return d.toLocaleDateString("en-CA", { timeZone: "America/Chicago" });
}

const cents = (n: number) => Math.round(n * 100) / 100;

export function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** One floor per day: the lowest valid pre-tax price seen that day. */
export function dailyFloors(rows: { at: string; pretax: number }[]): DayFloor[] {
  const byDay = new Map<string, number>();
  for (const r of rows) {
    const p = Number(r.pretax);
    const day = chicagoDay(r.at);
    if (!day || !(p > 0)) continue;
    const cur = byDay.get(day);
    if (cur === undefined || p < cur) byDay.set(day, p);
  }
  return [...byDay.entries()].map(([day, pretax]) => ({ day, pretax })).sort((a, b) => a.day.localeCompare(b.day));
}

/**
 * The usual price from daily floors, leaving out `today` and anything after
 * it, and anything older than `windowDays` before it. Null when fewer than
 * `minDays` days remain.
 */
export function usualPrice(
  floors: DayFloor[],
  today: string,
  opts: { minDays?: number; windowDays?: number } = {}
): Usual | null {
  const minDays = opts.minDays ?? USUAL_MIN_DAYS;
  const windowDays = opts.windowDays ?? USUAL_WINDOW_DAYS;
  const t = Date.parse(`${today}T12:00:00Z`);
  if (!Number.isFinite(t)) return null;
  const oldest = new Date(t - windowDays * 86_400_000).toISOString().slice(0, 10);
  const seen = new Set<string>();
  const prices: number[] = [];
  for (const f of floors) {
    if (!(f.pretax > 0) || f.day >= today || f.day < oldest || seen.has(f.day)) continue;
    seen.add(f.day);
    prices.push(f.pretax);
  }
  if (prices.length < Math.max(1, minDays)) return null;
  return { usual: cents(median(prices)), days: prices.length, low: Math.min(...prices), high: Math.max(...prices) };
}

/** Within this much of usual counts as "the same": 50¢ or 3%, whichever is more. */
export function sameBand(usualPretax: number): number {
  return Math.max(0.5, usualPretax * 0.03);
}

/**
 * Today's price against the usual one. Prices compare pre-tax (the shelf);
 * the out-the-door figures use today's tax ratio at this store, which is the
 * same rate on both days, so the shopper sees one consistent number.
 */
export function compareToUsual(
  today: { pretax: number; otd: number; onSale: boolean },
  u: Usual | null | undefined
): UsualComparison | null {
  if (!u || !(u.usual > 0) || !(today.pretax > 0) || !(today.otd >= today.pretax)) return null;
  const band = sameBand(u.usual);
  const diff = today.pretax - u.usual;
  const verdict: UsualVerdict = diff < -band ? "below" : diff > band ? "above" : "same";
  const ratio = today.otd / today.pretax;
  return {
    verdict,
    todayOtd: cents(today.otd),
    usualOtd: cents(u.usual * ratio),
    todayPretax: cents(today.pretax),
    usualPretax: u.usual,
    days: u.days,
    onSale: !!today.onSale,
    saleNotLower: !!today.onSale && verdict !== "below",
  };
}

const usd = (n: number) => `$${n.toFixed(2)}`;

/** "$28.00 today, usually $32.00" — the plain line every surface shows. */
export function usualLine(c: UsualComparison): string {
  if (c.verdict === "same") return `${usd(c.todayOtd)} today, its usual price`;
  return `${usd(c.todayOtd)} today, usually ${usd(c.usualOtd)}`;
}

/** Short tag: "Below its usual price" / "Its usual price" / "Higher than usual" / "Their menu says sale; it's the usual price".
 *  Dec 30, 2026 (GPT-2: "Called a sale, but..." read as a contradiction): say whose word "sale" is,
 *  and a price above usual gets no sale word at all (round 13 rule, as in usualShort). */
export function usualTag(c: UsualComparison): string {
  if (c.saleNotLower) return c.verdict === "above" ? "Higher than usual" : "Their menu says sale; it's the usual price";
  return c.verdict === "below" ? "Below its usual price" : c.verdict === "above" ? "Higher than usual" : "Its usual price";
}

/** Fits under a price on a phone: "down from $36.10 with tax" / "usual price" / "“Sale” = usual price".
 *  Says "with tax" because it sits beside the before-tax shelf price (Dec 29: "$25.00 + tax, usually $24.45" read as a sale). */
export function usualShort(c: UsualComparison): string {
  // Dec 29 (round 13, all four agreed): a price above its usual gets no "Sale" word at all, whatever the menu calls it.
  if (c.verdict === "above") return `up ${usd(c.todayOtd - c.usualOtd)} from its usual ${usd(c.usualOtd)} with\u00a0tax`;
  if (c.saleNotLower) return "“Sale” = usual price";
  if (c.verdict === "same") return "usual price";
  return `down from ${usd(c.usualOtd)} with\u00a0tax`; // "with tax" never splits on a phone
}

/** How many of today's menu "sales" are no lower than the store's usual price. */
export function saleHonesty(cs: UsualComparison[]): { sales: number; notLower: number } {
  let sales = 0, notLower = 0;
  for (const c of cs) {
    if (!c.onSale) continue;
    sales++;
    if (c.saleNotLower) notLower++;
  }
  return { sales, notLower };
}

/** "Usual = middle of 23 days of this store's menu, last 30 days." */
export function usualBasis(c: UsualComparison): string {
  return `Usual price: the middle of this store's cheapest price on ${c.days} days in the last ${USUAL_WINDOW_DAYS}, read from its own menu.`;
}
