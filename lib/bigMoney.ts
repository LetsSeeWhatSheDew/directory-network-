// lib/bigMoney.ts
// Pile: plumbing
// =============================================================================
// The one dollar figure a deal leads with (GPT-1's card design, Dec 30, 2026):
// a Puff Price (exact item, tax type known) or one shelf price, from the deal's
// dealMoney label (lib/scraper/dealMoney.ts). The homepage ticket (Kit.tsx) and
// the daily phone alert (app/api/cron/push-alerts) both read it here, so the
// alert never names a different number, or a different label, than the ticket.
// null = no single honest dollar figure (a percent never becomes one).
// Pure: no I/O, safe in the browser.
// =============================================================================

export type MoneyLike = { kind: string; lines: string[]; puffPrice?: number | null; shelfPrice?: number | null };

/** `rest` = the money lines still to show under the big number. */
export type BigMoney = { num: string; label: string; rest: string[] };

const usd = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;

export function bigMoney(deal: { money?: MoneyLike | null }): BigMoney | null {
  const m = deal.money;
  if (!m) return null;
  if (m.kind === "puff" && m.puffPrice != null && m.puffPrice > 0) return { num: usd(m.puffPrice), label: "Puff Price · tax in", rest: m.lines.slice(1) };
  if (m.kind === "shelf" && m.shelfPrice != null && m.shelfPrice > 0) return { num: usd(m.shelfPrice), label: "Shelf price · before tax", rest: [] };
  // Several items at one price ("Two listed eighths: $30 each"): the each-price leads, the count stays under it.
  if (m.kind === "same_price" && m.puffPrice != null && m.puffPrice > 0) return { num: usd(m.puffPrice), label: "Puff Price each · tax in", rest: m.lines.slice(1) };
  if (m.kind === "same_price" && m.shelfPrice != null && m.shelfPrice > 0) {
    const count = (m.lines[m.lines.length - 1] || "").split(":")[0].trim();
    return { num: usd(m.shelfPrice), label: "Shelf price each · before tax", rest: count ? [count] : [] };
  }
  return null;
}
