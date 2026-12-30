// lib/scraper/dealDetail.ts
// =============================================================================
// A deal in the STORE'S OWN WORDS, with the facts the store states about it.
//
// Why (Matthew, Dec 30, 2026): "...we need to use THEIR information/products/
// details....", "i want them right, accurate, not fake". The readers found a
// deal with a pattern and kept only a percent and a name the pattern wrote
// ("40% off entire store"). The Dec 30 audit of all 368 live deals against the
// stores' own pages: 51 lost detail, 277 had a real price the site never
// showed, 362 showed "Ongoing deal" because no end date was ever saved.
//
// Rules, so nothing here is invented:
//   * store_text is the store's own line, verbatim (whitespace collapsed).
//   * Prices, end dates, days, limits and "sold out" are read ONLY from the
//     store's own words for that deal (its line; fine print = the lines right
//     under it, kept separately and never mixed into prices).
//   * A price's role (sale / regular) is set only when the store's words say
//     so ("was $49", "reg. $49", "now $24.50"); otherwise "unknown".
//   * An end date is set only when the store writes one we can read exactly
//     ("until Jan 3", "ends 1/3", "1 day left", "today only"). Otherwise null.
//   * The deal link is an <a> on the store's page whose own text contains the
//     deal's words. No guessing from nearby links.
// Pure: no I/O.
// =============================================================================

export type StatedPrice = { amount: number; text: string; role: "sale" | "regular" | "unknown" };

export type DealDetail = {
  store_text: string;
  fine_print: string | null;
  stated_prices: StatedPrice[];
  ends_text: string | null;
  ends_on: string | null; // YYYY-MM-DD, Central
  days: string[];
  limits: string[];
  sold_out: boolean;
  deal_url: string | null;
  method: "structured" | "pattern" | "audience";
};

const MAX_STORE_TEXT = 400;
const MAX_FINE_PRINT = 600;

const squash = (s: string) => s.replace(/\u0000/g, "").replace(/\s+/g, " ").trim();

/** The store's own line around a match in page text, plus up to two short lines under it (fine print). */
export function storeLineAt(hay: string, index: number): { line: string; finePrint: string | null } {
  const start = hay.lastIndexOf("\n", Math.max(0, index - 1)) + 1;
  let end = hay.indexOf("\n", index);
  if (end < 0) end = hay.length;
  let line = squash(hay.slice(start, end));
  if (line.length > MAX_STORE_TEXT) {
    // A whole paragraph on one line: keep the sentence(s) around the match.
    const rel = index - start;
    const raw = hay.slice(start, end);
    const sStart = Math.max(raw.lastIndexOf(". ", rel) + 1, raw.lastIndexOf("! ", rel) + 1, 0);
    const after = raw.slice(rel).search(/[.!](\s|$)/);
    line = squash(raw.slice(sStart, after >= 0 ? rel + after + 1 : raw.length)).slice(0, MAX_STORE_TEXT);
  }
  const next = hay.slice(end + 1).split("\n").slice(0, 2).map(squash).filter((l) => l.length > 0 && l.length <= 200);
  // Fine print stops at the next deal (a line with its own % / $ / BOGO).
  const fine: string[] = [];
  for (const l of next) {
    if (/\d{1,2}\s?%\s*off|\bbogo\b|\$\s?\d/i.test(l)) break;
    fine.push(l);
  }
  return { line, finePrint: fine.length ? fine.join(" · ").slice(0, MAX_FINE_PRINT) : null };
}

/** A label that says who or when a deal is for stays with it; a heading or another deal's fine print does not. */
const DEAL_LABEL = /\b(veterans?|military|seniors?|medical|patients?|first[-\s]?time|students?|industry|teachers?|nurses?|first\s+responders?|happy\s+hour|daily|every\s*day|mondays?|tuesdays?|wednesdays?|thursdays?|fridays?|saturdays?|sundays?|weekends?|birthday|loyalty|members?|rewards?)\b|:\s*$/i;

/**
 * The store's own line for page line k (from pageLineParts), and its fine print:
 * the short lines under it, up to the next deal. A joined label is kept only
 * when it says who/when the deal is for; a joined label under this deal that
 * isn't one (e.g. "Excludes accessories" glued to the next deal) is this deal's
 * fine print.
 */
export function storeLineFromParts(parts: Array<{ label: string | null; value: string }>, k: number): { line: string; finePrint: string | null } {
  const p = parts[k];
  if (!p) return { line: "", finePrint: null };
  let line = squash(p.label && DEAL_LABEL.test(p.label) ? `${p.label} ${p.value}` : p.value);
  if (line.length > MAX_STORE_TEXT) line = line.slice(0, MAX_STORE_TEXT);
  const fine: string[] = [];
  for (const q of parts.slice(k + 1, k + 3)) {
    if (q.label !== null) {
      if (!DEAL_LABEL.test(q.label) && q.label.length <= 200) fine.push(squash(q.label));
      break; // its value is the next deal
    }
    const l = squash(q.value);
    if (!l || l.length > 200 || /\d{1,2}\s?%\s*off|\bbogo\b|\$\s?\d/i.test(l)) break;
    fine.push(l);
  }
  return { line, finePrint: fine.length ? fine.join(" · ").slice(0, MAX_FINE_PRINT) : null };
}

const PRICE_RE = /\$\s?(\d{1,4}(?:,\d{3})?(?:\.\d{1,2})?)/g;

/** Every dollar amount in the store's words for the deal, with the words that say what it is. */
export function statedPrices(text: string): StatedPrice[] {
  const out: StatedPrice[] = [];
  for (const m of text.matchAll(PRICE_RE)) {
    const amount = Number(m[1].replace(/,/g, ""));
    if (!Number.isFinite(amount) || amount <= 0) continue;
    const before = text.slice(Math.max(0, m.index! - 14), m.index!).toLowerCase();
    const after = text.slice(m.index! + m[0].length, m.index! + m[0].length + 12).toLowerCase();
    let role: StatedPrice["role"] = "unknown";
    if (/\b(was|reg\.?|regular(ly)?|orig\.?|original(ly)?|msrp|retail)\s*:?\s*$/.test(before)) role = "regular";
    else if (/\b(now|only|sale|just)\s*:?\s*$/.test(before)) role = "sale";
    // "N for $X" bundles and "$X off" amounts are prices of a different kind; keep the words.
    const bundle = text.slice(Math.max(0, m.index! - 12), m.index!).match(/(\d+)\s*(?:for|\/)\s*$/i);
    const off = /^\s*off\b/.test(after);
    const label = bundle ? `${bundle[1]} for $${m[1]}` : off ? `$${m[1]} off` : `$${m[1]}`;
    out.push({ amount, text: label, role: bundle || off ? "unknown" : role });
  }
  return out;
}

const MONTHS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6,
  jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11,
  dec: 12, december: 12,
};

function centralToday(now: Date): { y: number; m: number; d: number } {
  const [y, m, d] = now.toLocaleDateString("en-CA", { timeZone: "America/Chicago" }).split("-").map(Number);
  return { y, m, d };
}
const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
function addDays(t: { y: number; m: number; d: number }, n: number): string {
  const dt = new Date(Date.UTC(t.y, t.m - 1, t.d + n));
  return iso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}
function validDate(y: number, m: number, d: number): boolean {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
/** A month/day with no year: this year, or next year if it's more than 7 days past (a Jan 3 end read in late Dec). */
function withYear(m: number, d: number, t: { y: number; m: number; d: number }): string | null {
  let y = t.y;
  const today = Date.UTC(t.y, t.m - 1, t.d);
  if (Date.UTC(y, m - 1, d) < today - 7 * 86_400_000) y += 1;
  return validDate(y, m, d) ? iso(y, m, d) : null;
}

const END_WORDS = "(?:until|till|til|thru|through|ends?|ending|expires?|expiring|valid\\s+(?:through|thru|until)|good\\s+(?:through|thru|until)|now\\s+(?:through|thru|until)|runs?\\s+(?:through|thru|until))";

/** The end date the store writes for the deal, read exactly, or null. */
export function endsFrom(text: string, now: Date = new Date()): { text: string; on: string } | null {
  const t = centralToday(now);
  let m = text.match(/\btoday\s+only\b/i);
  if (m) return { text: m[0], on: iso(t.y, t.m, t.d) };
  m = text.match(/\b(\d{1,2})\s+days?\s+left\b/i);
  if (m) return { text: m[0], on: addDays(t, Number(m[1]) - 1) };
  m = text.match(/\blast\s+day\b/i);
  if (m) return { text: m[0], on: iso(t.y, t.m, t.d) };
  m = text.match(new RegExp(`\\b${END_WORDS}\\s*:?\\s*(?:\\w+day,?\\s+)?(${Object.keys(MONTHS).join("|")})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s*(20\\d{2}))?`, "i"));
  if (m) {
    const mo = MONTHS[m[1].toLowerCase()];
    const d = Number(m[2]);
    const on = m[3] ? (validDate(Number(m[3]), mo, d) ? iso(Number(m[3]), mo, d) : null) : withYear(mo, d, t);
    if (on) return { text: squash(m[0]), on };
  }
  m = text.match(new RegExp(`\\b${END_WORDS}\\s*:?\\s*(?:\\w+day,?\\s+)?(\\d{1,2})\\/(\\d{1,2})(?:\\/(\\d{2}|\\d{4}))?\\b`, "i"));
  if (m) {
    const mo = Number(m[1]);
    const d = Number(m[2]);
    let on: string | null = null;
    if (m[3]) {
      const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
      on = validDate(y, mo, d) ? iso(y, mo, d) : null;
    } else on = mo >= 1 && mo <= 12 ? withYear(mo, d, t) : null;
    if (on) return { text: squash(m[0]), on };
  }
  return null;
}

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
/** Weekdays the store names for the deal ("Wax Wednesday", "Mondays", "Fri-Sun" is not expanded). */
export function weekdaysIn(text: string): string[] {
  return WEEKDAYS.filter((d) => new RegExp(`\\b${d}s?\\b`, "i").test(text));
}

const LIMIT_RES: RegExp[] = [
  /\blimit(?:ed)?\s+(?:of\s+)?\d+[^.;!·]{0,40}/i,
  /\bmax(?:imum)?\s+(?:of\s+)?\d+\s+(?:per|each)[^.;!·]{0,30}/i,
  /\bone\s+per\s+(?:customer|person|visit|order|day)\b/i,
  /\bwhile\s+supplies\s+last\b/i,
  /\bexclud(?:es|ing)\b[^.;!·]{0,60}/i,
  /\bcannot\s+be\s+combined\b[^.;!·]{0,40}/i,
  /\bnot\s+valid\s+with\b[^.;!·]{0,40}/i,
  /\b(?:in[-\s]store|online|pickup|pre-?order)\s+only\b/i,
  /\bmedical\s+(?:patients?\s+)?only\b/i,
  /\brec(?:reational)?\s+only\b/i,
  /\bfirst[-\s]time\s+(?:customers?|patients?)\s+only\b/i,
];
/** Conditions the store attaches to the deal, in its words. */
export function limitsIn(text: string): string[] {
  const out: string[] = [];
  for (const re of LIMIT_RES) {
    const m = text.match(re);
    if (m) out.push(squash(m[0]).replace(/[,\s]+$/, ""));
  }
  return [...new Set(out)];
}

/** The store's own words say the deal can't be bought now. */
export function soldOutIn(text: string): boolean {
  return /\bsold\s+out\b|\bout\s+of\s+stock\b|\bno\s+longer\s+available\b|\bcurrently\s+unavailable\b/i.test(text);
}

const decodeEntities = (s: string) =>
  s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

/** An <a> on the store's page whose own text contains the deal's words; absolute URL, or null. */
export function dealLinkNear(html: string, words: string, pageUrl: string): string | null {
  const needle = squash(words).toLowerCase().slice(0, 60);
  if (needle.length < 6) return null;
  const re = /<a\b[^>]*\bhref\s*=\s*["']([^"'#][^"']*)["'][^>]*>([\s\S]{0,1500}?)<\/a>/gi;
  let m: RegExpExecArray | null;
  let n = 0;
  while ((m = re.exec(html)) !== null && n++ < 3000) {
    const inner = squash(decodeEntities(m[2].replace(/<[^>]+>/g, " "))).toLowerCase();
    if (inner.length < 6 || !inner.includes(needle.slice(0, Math.min(needle.length, inner.length)))) continue;
    if (!inner.includes(needle) && !needle.includes(inner)) continue;
    try {
      const u = new URL(decodeEntities(m[1]), pageUrl);
      if (u.protocol !== "https:" && u.protocol !== "http:") continue;
      return u.toString();
    } catch {
      continue;
    }
  }
  return null;
}

/** Everything the store's own words say about one deal. */
export function buildDetail(opts: {
  storeText: string;
  finePrint?: string | null;
  method: DealDetail["method"];
  html?: string;
  pageUrl: string;
  url?: string | null; // a link the store's structured data gives for this deal
  now?: Date;
}): DealDetail {
  const store_text = squash(opts.storeText).slice(0, MAX_STORE_TEXT);
  const fine_print = opts.finePrint ? squash(opts.finePrint).slice(0, MAX_FINE_PRINT) : null;
  const both = fine_print ? `${store_text} · ${fine_print}` : store_text;
  const ends = endsFrom(both, opts.now);
  let deal_url: string | null = null;
  if (opts.url) {
    try { deal_url = new URL(opts.url, opts.pageUrl).toString(); } catch { deal_url = null; }
  }
  if (!deal_url && opts.html) deal_url = dealLinkNear(opts.html, store_text, opts.pageUrl);
  return {
    store_text,
    fine_print,
    stated_prices: statedPrices(store_text),
    ends_text: ends?.text ?? null,
    ends_on: ends?.on ?? null,
    days: weekdaysIn(store_text),
    limits: limitsIn(both),
    sold_out: soldOutIn(store_text),
    deal_url,
    method: opts.method,
  };
}
