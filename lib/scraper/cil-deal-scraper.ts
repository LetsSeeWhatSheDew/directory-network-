import { inferCategory } from "../inferCategory";
import { PageReadRecorder, describeTotals, type PageReadSink } from "./pageReads";
import { buildDetail, storeLineAt, storeLineFromParts, type DealDetail } from "./dealDetail";
// lib/scraper/cil-deal-scraper.ts
// Shared scraper core used by both the CLI script (scripts/scrape-cil-deals.ts)
// and the Vercel cron route (app/api/cron/scrape-deals/route.ts).
//
// Scope lock: Central IL only. Aggregator hosts are blocklisted.
// Policy: direct dispensary websites + social media only.

const DAY_NAMES = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const;

export function extractRecurringDaysFromTitle(title: string): string[] | null {
  if (!title) return null;
  const t = title.toLowerCase();
  const found = DAY_NAMES.filter((d) => t.includes(d));
  return found.length > 0 ? [...found] : null;
}

const CENTRAL_IL_CITIES = new Set([
  "peoria",
  "east peoria",
  "peoria heights",
  "pekin",
  "bartonville",
  "morton",
  "washington",
  "normal",
  "bloomington",
  "champaign",
  "urbana",
  "springfield",
]);

const AGGREGATOR_HOSTS = new Set([
  "leafly.com",
  "www.leafly.com",
  "weedmaps.com",
  "www.weedmaps.com",
  "iheartjane.com",
  "www.iheartjane.com",
  "dutchie.com",
  "www.dutchie.com",
]);

const USER_AGENT =
  "Mozilla/5.0 (compatible; PuffPriceBot/1.0; +https://puffprice.com/about; contact=team@puffprice.com)";

const REQUEST_DELAY_MS = 2000;
const REQUEST_TIMEOUT_MS = 15000;
// Every Supabase REST call is bounded so a stalled connection can never hang
// a run (the rendered scrape once sat in status='running' for 11+ hours).
const SUPABASE_TIMEOUT_MS = 20000;

const DEAL_PATH_CANDIDATES = [
  "/",
  "/deals",
  "/deals/",
  "/promotions",
  "/promotions/",
  "/specials",
  "/specials/",
  "/offers",
  "/offers/",
  "/discounts",
];

const DISCOUNT_PATTERNS: Array<{
  pattern: RegExp;
  label: (m: RegExpMatchArray) => {
    title: string;
    discount_value: number | null;
    discount_unit: "percent" | "dollar" | "other";
  };
}> = [
  {
    pattern: /(first[-\s]?time|first\s+visit)[^.\n]{0,40}?(\d{1,2})\s?%[^.\n]{0,20}?off/gi,
    label: (m) => ({
      title: `First-time ${m[2]}% off`,
      discount_value: Number(m[2]),
      discount_unit: "percent" as const,
    }),
  },
  {
    // "42.0% Off First Purchase!" counts too.
    pattern: /(\d{1,2})(?:\.0+)?\s?%[^.\n]{0,20}?off[^.\n]{0,30}?(first[-\s]?time|first\s+(?:visit|purchase|order))/gi,
    label: (m) => ({
      title: `First-time ${m[1]}% off`,
      discount_value: Number(m[1]),
      discount_unit: "percent" as const,
    }),
  },
  {
    pattern: /(veteran[s]?|military)[^.\n]{0,40}?(\d{1,2})\s?%[^.\n]{0,20}?off/gi,
    label: (m) => ({
      title: `${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()} ${m[2]}% off`,
      discount_value: Number(m[2]),
      discount_unit: "percent" as const,
    }),
  },
  {
    pattern: /(senior[s]?)[^.\n]{0,40}?(\d{1,2})\s?%[^.\n]{0,20}?off/gi,
    label: (m) => ({
      title: `Senior ${m[2]}% off`,
      discount_value: Number(m[2]),
      discount_unit: "percent" as const,
    }),
  },
  {
    pattern:
      /(Munchie\s+Monday|Terpene\s+Tuesday|Wax\s+Wednesday|Flower\s+Friday|Shatter\s+Sunday|Kush\s+Saturday|Thirsty\s+Thursday)[^.\n]{0,60}?(\d{1,2})\s?%[^.\n]{0,30}?off/gi,
    label: (m) => ({
      title: `${m[1]} — ${m[2]}% off`,
      discount_value: Number(m[2]),
      discount_unit: "percent" as const,
    }),
  },
  {
    pattern: /(BOGO|Buy\s+one\s+get\s+one)[^.\n]{0,60}?(free|half\s+off|50\s?%)/gi,
    label: (m) => ({
      title: `BOGO — ${m[2]}`,
      discount_value: null,
      discount_unit: "other" as const,
    }),
  },
  {
    pattern:
      /(\d{2})\s?%\s+off\s+([^.\n%!]{0,40}?)(flower|vapes?|cartridges?|carts?|concentrates?|edibles?|pre[-\s]rolls?|drinks?|beverages?|gummies?|infused)/gi,
    // Keep the words between "off" and the category ("40% Off Elevate
    // Vapes" is a brand deal, not 40% off every vape). '%' and '!' can't
    // appear in the gap, so one deal's text never bleeds into the next.
    label: (m) => ({
      title: `${m[1]}% off ${m[2].trim() ? m[2].trim() + " " : ""}${m[3].toLowerCase()}`,
      discount_value: Number(m[1]),
      discount_unit: "percent" as const,
    }),
  },
  // Shop-card brand deals: "25% OFF KANHA  Order NOW!" (Cookies sites).
  // Uppercase brand immediately followed by a shop CTA, so random prose
  // can't match. Vague labels ("SPECIAL", "DEALS") are dropped in label().
  {
    pattern: /(\d{2})\s?%\s+OFF\s+([A-Z][A-Z0-9&'.]*(?:\s+[A-Z][A-Z0-9&'.]*){0,3})\s+(?:Order|Shop)\s+Now/g,
    label: (m) => {
      const brand = m[2]
        .toLowerCase()
        .replace(/\b([a-z])/g, (c) => c.toUpperCase());
      if (/^(Special|Specials|Deal|Deals|Sale|Everything)$/i.test(brand)) {
        return { title: "", discount_value: null, discount_unit: "other" as const };
      }
      return {
        title: `${m[1]}% off ${brand}`,
        discount_value: Number(m[1]),
        discount_unit: "percent" as const,
      };
    },
  },
  // Storewide: "25% Off the Entire Store!" / "20% off everything"
  {
    pattern: /(\d{2})\s?%\s+off\s+(?:the\s+)?(entire\s+store|everything|storewide|sitewide|all\s+products)/gi,
    label: (m) => ({
      title: `${m[1]}% off entire store`,
      discount_value: Number(m[1]),
      discount_unit: "percent" as const,
    }),
  },
  // Brand-wide: "30% Off NGW Brands!" / "20% off Cresco products". Case-
  // sensitive on purpose: the brand must be Capitalized so "30% off all
  // products" or random prose doesn't match.
  {
    pattern: /(\d{2})\s?%\s+[Oo][Ff][Ff]\s+([A-Z][A-Za-z0-9&'.]*(?:\s+[A-Z][A-Za-z0-9&'.]*){0,3})\s+([Bb]rands?|[Pp]roducts)\b/g,
    label: (m) => ({
      title: `${m[1]}% off ${m[2]} ${m[3].toLowerCase()}`,
      discount_value: Number(m[1]),
      discount_unit: "percent" as const,
    }),
  },
];

// Audience discounts written number-first: "10% off Veterans", "10% Off – Seniors".
const AUDIENCE_WORDS = "veterans?|military|seniors?";
const AUDIENCE_NUMBER_FIRST = /(\d{1,2})\s?%\s*off\s*[:–—-]?\s*(veterans?|military|seniors?)\b/gi;
// The loose group-first first-time/veteran/senior patterns above; skipped when the page
// is laid out number-first (see extractDealsFromHtml).
const AUDIENCE_GROUP_FIRST_SOURCES = new Set(
  DISCOUNT_PATTERNS.filter(({ pattern }) => /^\((?:veteran|senior|first)/.test(pattern.source)).map(({ pattern }) => pattern.source)
);

export type Listing = {
  id: string;
  slug: string;
  name: string | null;
  city: string | null;
  state: string | null;
  website: string | null;
  is_active: boolean | null;
  project_tag: string | null;
};

export type ExistingDeal = {
  id: string;
  listing_slug: string;
  title: string;
  discount_value: number | null;
  is_active: boolean | null;
  status_reason: string | null;
  source: string | null;
};

export type ScrapedDeal = {
  listing_slug: string;
  title: string;
  discount_value: number | null;
  discount_unit: "percent" | "dollar" | "other";
  source_url: string;
  /** The deal in the store's own words, with the facts it states (lib/scraper/dealDetail.ts). */
  detail?: DealDetail;
};

export type ScraperSummary = {
  mode: string;
  started_at: string;
  finished_at: string | null;
  listings_processed: number;
  /** Every store this run attempted (in order), so the run log can show a
   *  clean read with no deals instead of leaving the store out entirely. */
  listings_read?: string[];
  listings_skipped_no_website: number;
  listings_skipped_aggregator: number;
  fetch_errors: Array<{ slug: string; error: string }>;
  deals_found: ScrapedDeal[];
  deals_inserted: Array<{ slug: string; title: string }>;
  /** Extra active copies of a deal retired this run (see planDuplicateRetirements). */
  deals_deduped: Array<{ slug: string; title: string }>;
  deals_updated: Array<{ slug: string; title: string }>;
  deals_aged: Array<{ slug: string; title: string }>;
  rate_limited_hosts: string[];
};

async function fetchWithTimeout(url: string, ms = REQUEST_TIMEOUT_MS): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
      signal: ctrl.signal,
      redirect: "follow",
    });
  } finally {
    clearTimeout(timer);
  }
}

function sleep(ms: number) {
  return new Promise((res) => setTimeout(res, ms));
}

// Like stripTags, but block-level boundaries become line breaks. The text
// patterns never match across a line ("[^.\n]"), so one card's or list
// item's number can no longer be glued to the next item's label (a flattened
// page is how "THIRSTY THURSDAYS  Shop Now  SECRET MENU 30% OFF" became
// "Thirsty Thursday — 30% off").
/** Page text lines; a short label line is joined to the value line under it (see below). */
function stripTagsKeepLines(html: string): string {
  return pageLineParts(html).map((p) => (p.label ? `${p.label} ${p.value}` : p.value)).join("\n");
}

/**
 * The page's text lines, keeping which ones were joined. Card layouts put the
 * label and the value in separate blocks ("Veterans" / "30% Off Every Day!",
 * "Senior Discount (Age 62+):" / "10% Off…"). A short label line that states no
 * offer of its own (no % or $) is joined with the value line that follows it,
 * once. `label` keeps that line apart so the store's own wording for a deal
 * (lib/scraper/dealDetail.ts) can tell a real label from a heading or the
 * previous deal's fine print.
 */
export function pageLineParts(html: string): Array<{ label: string | null; value: string }> {
  const lines = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/?(?:p|div|li|ul|ol|h[1-6]|tr|table|section|article|header|footer|nav|aside|main|blockquote|dt|dd|figure|figcaption)\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t\f\r\v]+/g, " ")
    .replace(/ ?\n[\s]*/g, "\n")
    .trim()
    .split("\n");
  const out: Array<{ label: string | null; value: string }> = [];
  for (const line of lines) {
    const prev = out[out.length - 1];
    if (prev !== undefined && prev.label === null && /^[$\d]/.test(line) && prev.value.length <= 60 && !/[%$]/.test(prev.value)) {
      out[out.length - 1] = { label: prev.value, value: line };
    } else out.push({ label: null, value: line });
  }
  return out;
}

function extractJsonLdOffers(html: string): Array<{ title: string; value: number | null; description: string | null; url: string | null }> {
  const out: Array<{ title: string; value: number | null; description: string | null; url: string | null }> = [];
  const blocks = html.match(/<script\s+[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) || [];
  for (const block of blocks) {
    const jsonText = block.replace(/^<script[^>]*>/i, "").replace(/<\/script>$/i, "");
    try {
      const data = JSON.parse(jsonText);
      const items = Array.isArray(data) ? data : [data];
      for (const item of items) {
        const offers = item?.offers;
        const offerArr = Array.isArray(offers) ? offers : offers ? [offers] : [];
        for (const o of offerArr) {
          const name = o?.name || item?.name;
          const discount = o?.priceSpecification?.discount || o?.discount;
          if (name && typeof name === "string") {
            const pct = typeof discount === "string" ? Number(discount.replace(/[^0-9]/g, "")) : null;
            const description = typeof o?.description === "string" ? o.description : typeof item?.description === "string" && !o?.name ? item.description : null;
            const url = typeof o?.url === "string" ? o.url : null;
            out.push({ title: name.slice(0, 120), value: pct && Number.isFinite(pct) ? pct : null, description, url });
          }
        }
      }
    } catch {
      /* skip malformed JSON-LD */
    }
  }
  return out;
}

function extractMetaDescription(html: string): string | null {
  const m = html.match(/<meta\s+name=["']description["']\s+content=["']([^"']+)["']/i);
  return m ? m[1] : null;
}

// One storewide promotion, two wordings: the store's own promo name ("30% off
// Storewide") and the storewide pattern's title for the same text ("30% off
// entire store"). Aroma Hill showed both on Dec 29, 2026 from one read. Same
// key, so the run keeps one and retires the other (planDuplicateRetirements).
const STOREWIDE = /\boff\s+(?:the\s+)?(?:entire\s+store|store\s*-?\s*wide|site\s*-?\s*wide|everything|all\s+products)\b/g;

export function normalizeTitle(t: string): string {
  return t.toLowerCase().replace(STOREWIDE, "off entire store").replace(/[^a-z0-9]+/g, " ").trim();
}

// Rendered menus list one promo per product ("50% off 4+ Cresco Blue Dream
// flower", "… Bob Hope flower", …). Three or more titles that differ only
// in the product name collapse into one store-level deal:
// "50% off 4+ Cresco flower (select strains)".
/** Several store lines folded into one deal keep ALL the store's lines (and every price, date and condition in them). */
function mergedDetail(deals: ScrapedDeal[]): { detail?: DealDetail } {
  const ds = deals.map((d) => d.detail).filter((d): d is DealDetail => !!d);
  if (!ds.length) return {};
  const lines = [...new Set(ds.map((d) => d.store_text))];
  const first = ds[0];
  return {
    detail: {
      ...first,
      store_text: lines.join(" · ").slice(0, 400),
      stated_prices: ds.flatMap((d) => d.stated_prices),
      // One end date only when every line that names one agrees.
      ...(new Set(ds.map((d) => d.ends_on).filter(Boolean)).size === 1
        ? { ends_text: ds.find((d) => d.ends_on)!.ends_text, ends_on: ds.find((d) => d.ends_on)!.ends_on }
        : { ends_text: null, ends_on: null }),
      days: [...new Set(ds.flatMap((d) => d.days))],
      limits: [...new Set(ds.flatMap((d) => d.limits))],
      sold_out: ds.every((d) => d.sold_out),
      deal_url: ds.length === 1 ? first.deal_url : null,
    },
  };
}

export function collapseVariantDeals(deals: ScrapedDeal[]): ScrapedDeal[] {
  const re = /^(.*?\d{1,2}% off (?:\d\+ )?)([A-Z][\w&'.-]*)\s+(.+?)\s+(flower|vapes?|carts?|cartridges|edibles|gummies|pre-?rolls?|concentrates?)$/i;
  const groups = new Map<string, ScrapedDeal[]>();
  const rest: ScrapedDeal[] = [];
  for (const d of deals) {
    const m = d.title.match(re);
    if (!m) { rest.push(d); continue; }
    const k = `${m[1].toLowerCase()}|${m[2]}|${m[4].toLowerCase()}`;
    const g = groups.get(k) || [];
    g.push(d);
    groups.set(k, g);
  }
  // Tiered "N% off Select products" (buy-more-save-more ladders) → one deal.
  const tier = /^(\d{1,2})% off select products$/i;
  const tiers = rest.filter((d) => tier.test(d.title));
  let out = rest;
  if (tiers.length >= 3) {
    const top = tiers.reduce((a, b) => (Number(b.title.match(tier)![1]) > Number(a.title.match(tier)![1]) ? b : a));
    const max = Number(top.title.match(tier)![1]);
    out = rest.filter((d) => !tier.test(d.title));
    out.push({ ...top, title: `Up to ${max}% off select products`, discount_value: max, discount_unit: "percent", ...mergedDetail(tiers) });
  } else out = [...rest];
  for (const [, g] of groups) {
    if (g.length >= 3) {
      const m = g[0].title.match(re)!;
      out.push({ ...g[0], title: `${m[1]}${m[2]} ${m[4].toLowerCase()} (select strains)`, ...mergedDetail(g) });
    } else out.push(...g);
  }
  return out;
}

export function extractDealsFromHtml(html: string, sourceUrl: string, listingSlug: string): ScrapedDeal[] {
  const found: ScrapedDeal[] = [];
  const seen = new Set<string>();

  const push = (d: { title: string; discount_value: number | null; discount_unit: "percent" | "dollar" | "other" }, detail?: DealDetail) => {
    // Shop-card CTAs ("Shop Now ⭢ 2/$30 GOODY BAG…") bleed into titles on some
    // sites; everything from the CTA on belongs to the next card.
    d = { ...d, title: d.title.replace(/\s+(?:Shop|Order)\s+Now\b.*$/i, "").trim() };
    const key = normalizeTitle(d.title);
    if (!key || seen.has(key)) return;
    seen.add(key);
    found.push({
      listing_slug: listingSlug,
      title: d.title.slice(0, 160),
      discount_value: d.discount_value,
      discount_unit: d.discount_unit,
      source_url: sourceUrl,
      ...(detail ? { detail } : {}),
    });
  };

  for (const o of extractJsonLdOffers(html)) {
    push(
      { title: o.title, discount_value: o.value, discount_unit: o.value !== null ? "percent" : "other" },
      buildDetail({ storeText: o.title, finePrint: o.description, method: "structured", pageUrl: sourceUrl, url: o.url, html })
    );
  }

  const meta = extractMetaDescription(html);
  const parts = pageLineParts(html);
  const text = parts.map((p) => (p.label ? `${p.label} ${p.value}` : p.value)).join("\n");
  const haystacks = [meta ? meta : "", text].filter(Boolean);

  for (const hay of haystacks) {
    // The store's own line for a match (and the short lines under it).
    const detailAt = (idx: number, method: DealDetail["method"]) => {
      // On the page text, use the page's own lines (labels kept apart); lineOf is defined below, before any match runs.
      const { line, finePrint } = hay === text ? storeLineFromParts(parts, lineOf(idx)) : storeLineAt(hay, idx);
      return buildDetail({ storeText: line, finePrint, method, pageUrl: sourceUrl, html: hay === text ? html : undefined });
    };
    // Audience discounts can be written group-first ("Veterans: 20% off")
    // or number-first ("10% off Veterans discount", "10% Off – Seniors").
    // When several sit on one line, the loose group-first patterns pair each
    // group with the NEXT item's number ("Senior discount (55+) (not
    // stackable) 30% off Medical…" → "Senior 30% off" — false). Decide the
    // layout per line from tight, adjacent matches; on a number-first line
    // use only number-first matches.
    const numberFirstLines = new Set<number>();
    const lineStarts: number[] = [0];
    for (let i = 0; i < hay.length; i++) if (hay[i] === "\n") lineStarts.push(i + 1);
    const lineOf = (idx: number) => {
      let lo = 0, hi = lineStarts.length - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (lineStarts[mid] <= idx) lo = mid; else hi = mid - 1;
      }
      return lo;
    };
    const tightGroupFirstRe = new RegExp(`\\b(?:${AUDIENCE_WORDS})\\b[ \\t]*(?:discount)?[ \\t]*[:–—-]?[ \\t]*\\d{1,2}\\s?%[ \\t]*off`, "gi");
    const gfCount = new Map<number, number>();
    for (const m of hay.matchAll(tightGroupFirstRe)) gfCount.set(lineOf(m.index!), (gfCount.get(lineOf(m.index!)) || 0) + 1);
    const nfByLine = new Map<number, RegExpMatchArray[]>();
    for (const m of hay.matchAll(AUDIENCE_NUMBER_FIRST)) {
      const ln = lineOf(m.index!);
      nfByLine.set(ln, [...(nfByLine.get(ln) || []), m]);
    }
    for (const [ln, ms] of nfByLine) {
      if (ms.length <= (gfCount.get(ln) || 0)) continue;
      numberFirstLines.add(ln);
      for (const m of ms) {
        const group = m[2].toLowerCase().startsWith("senior")
          ? "Senior"
          : `${m[2][0].toUpperCase()}${m[2].slice(1).toLowerCase()}`;
        push({ title: `${group} ${m[1]}% off`, discount_value: Number(m[1]), discount_unit: "percent" }, detailAt(m.index!, "audience"));
      }
    }
    for (const { pattern, label } of DISCOUNT_PATTERNS) {
      const audienceGroupFirst = AUDIENCE_GROUP_FIRST_SOURCES.has(pattern.source);
      const re = new RegExp(pattern.source, pattern.flags.replace(/g/, "") + "g");
      let m: RegExpExecArray | null;
      while ((m = re.exec(hay)) !== null) {
        if (audienceGroupFirst && numberFirstLines.has(lineOf(m.index))) continue;
        // BOGO guard: "Buy one, get one 50% off: Select vape" is a BOGO deal,
        // not a flat 50% off vape deal. Skip any match whose 40-char prefix
        // contains BOGO signals — the dedicated BOGO pattern covers this case.
        const prefix = hay.slice(Math.max(0, m.index - 40), m.index);
        if (/buy\s+(one|1|two|2|a)[,\s]+get\s+(one|1|a)|\bbogo\b|\bb1g1\b/i.test(prefix)) {
          continue;
        }
        push(label(m as unknown as RegExpMatchArray), detailAt(m.index, "pattern"));
      }
    }
  }

  return found;
}

type RobotsRule = { allow: boolean; path: string };
const robotsCache: Record<string, { rules: RobotsRule[]; fetched_at: number }> = {};
const hostCooldown: Record<string, number> = {};

/** The `User-agent: *` group's Allow / Disallow lines (prefix paths). */
export function parseRobots(txt: string): RobotsRule[] {
  const rules: RobotsRule[] = [];
  let inStar = false;
  for (const line of txt.split("\n")) {
    const L = line.replace(/#.*/, "").trim();
    if (/^user-agent:\s*\*/i.test(L)) inStar = true;
    else if (/^user-agent:/i.test(L)) inStar = false;
    else if (inStar) {
      const m = L.match(/^(allow|disallow):\s*(\S+)/i);
      if (m) rules.push({ allow: m[1].toLowerCase() === "allow", path: m[2] });
    }
  }
  return rules;
}

/** RFC 9309: the longest matching path wins; on a tie, Allow wins. */
export function robotsAllows(rules: RobotsRule[], pathname: string): boolean {
  let best: RobotsRule | null = null;
  for (const r of rules) {
    if (!r.path || !pathname.startsWith(r.path)) continue;
    if (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow)) best = r;
  }
  return best ? best.allow : true;
}

export async function isAllowedByRobots(url: string): Promise<boolean> {
  const u = new URL(url);
  const host = u.host;
  if (hostCooldown[host] && Date.now() < hostCooldown[host]) return false;
  if (!robotsCache[host]) {
    try {
      const res = await fetchWithTimeout(`${u.protocol}//${host}/robots.txt`, 8000);
      robotsCache[host] = { rules: res.ok ? parseRobots(await res.text()) : [], fetched_at: Date.now() };
    } catch {
      robotsCache[host] = { rules: [], fetched_at: Date.now() };
    }
  }
  return robotsAllows(robotsCache[host].rules, u.pathname);
}

/**
 * Where to look for a store's deals.
 * Chain sites list many stores under one host (nueracannabis.com,
 * beyond-hello.com, ascendwellness.com…). Their host-root /deals page is
 * chain-wide, so attributing it to one store is wrong — and for nuEra it's
 * where the East Peoria/Champaign/Pekin/Urbana deals stopped matching on
 * Sep 1. When the listing's website has a store path, look ONLY under that
 * path (the store page and its /deals, /specials, /promotions children).
 * Single-store sites keep the original host-root candidates.
 */
export function candidateUrls(baseUrl: URL): string[] {
  const origin = `${baseUrl.protocol}//${baseUrl.host}`;
  const storePath = baseUrl.pathname.replace(/\/+$/, "");
  if (storePath && storePath !== "") {
    return [
      `${origin}${storePath}/deals/`,
      `${origin}${storePath}/specials/`,
      `${origin}${storePath}/promotions/`,
      `${origin}${storePath}/`,
    ];
  }
  return DEAL_PATH_CANDIDATES.map((p) => `${origin}${p}`);
}

// Renders a URL in a real browser and returns the main document HTML plus
// every iframe's HTML (Dutchie/Jane/Sweed menus live in iframes or are
// client-rendered). Supplied by scripts/scrape-rendered-deals.ts; the
// Vercel cron never sets it. listingSlug lets a chain-wide page (RISE's
// Illinois deals page) return only the deals that page assigns to that store.
export type HtmlFetcher = (url: string, listingSlug?: string) => Promise<string[] | null>;

/**
 * Static-scraper stores whose deals are read ONLY from their own store page.
 * Used when the caller passes no override for the slug (the Vercel cron and
 * scripts/scrape-cil-deals.ts pass none).
 *
 * high-haven-normal (2026-09-28): the chain site lists first-purchase offers
 * per location — Elgin (The Record Store) 42.0%, Darien and Normal 20% — and
 * the chain-wide pages (home, /rewards/, /deals/, trashed deals pages) show
 * Elgin's 42.0% without naming a store, which is how Normal got a false
 * "First-time 42% off". Normal's own page states 20% ("All first-time
 * customers who sign up for the High Rollers club will receive 20% off first
 * purchase"), so that page is the only source for this store.
 */
export const STORE_PAGE_URLS: Record<string, string[]> = {
  "high-haven-normal": ["https://highhavencannabis.com/high-haven-normal-il-the-puff-palace/"],
};

/**
 * Why a fetched page is NOT this store's page, or null when it is:
 *   - a WordPress trashed page ("…__trashed…" in the final URL) is expired;
 *   - a page requested under a store's own path that redirected outside that
 *     path (to a chain-wide page or another store's page) is not the store's.
 */
export function offStorePage(finalUrl: string, requestedUrl: string, storePath: string): string | null {
  let f: URL, r: URL;
  try { f = new URL(finalUrl); r = new URL(requestedUrl); } catch { return null; }
  if (/__trashed\b/i.test(f.pathname)) return `expired (WordPress trashed page ${f.pathname})`;
  const scope = storePath.replace(/\/+$/, "");
  if (!scope) return null;
  const host = (h: string) => h.replace(/^www\./, "").toLowerCase();
  if (host(f.host) !== host(r.host)) return `redirected off the site (${f.host})`;
  if (f.pathname !== scope && !f.pathname.startsWith(`${scope}/`)) return `redirected off the store's page to ${f.pathname}`;
  return null;
}

// Prefix of the fetch_error recorded when NOT ONE of a store's pages could be
// read (bot challenge, timeout, HTTP error, robots.txt). Such a store is
// logged as failed in scraper_runs and its existing deals are left alone:
// "we couldn't look" is not "the deal is gone". The mark-stale-deals cron
// still retires anything unverified for 7+ days.
export const FAILED_READ = "failed_read";

async function scrapeListing(
  listing: Listing,
  fetcher?: HtmlFetcher,
  urlOverrides?: Record<string, string[]>,
  deadlineMs: number = Number.POSITIVE_INFINITY,
  requestDelayMs: number = REQUEST_DELAY_MS,
  pageReads?: PageReadSink
): Promise<{ deals: ScrapedDeal[]; error?: string; skipped?: string }> {
  const override = urlOverrides?.[listing.slug] ?? (fetcher ? undefined : STORE_PAGE_URLS[listing.slug]);
  // A store with a known deals page (urlOverrides) is scraped from that page
  // even if master_listings.website is still blank or stale.
  const websiteOrOverride = listing.website || override?.[0];
  if (!websiteOrOverride) return { deals: [], skipped: "no_website" };

  let baseUrl: URL;
  try {
    baseUrl = new URL(websiteOrOverride);
  } catch {
    return { deals: [], skipped: "invalid_url" };
  }

  if (AGGREGATOR_HOSTS.has(baseUrl.host)) {
    return { deals: [], skipped: "aggregator_host" };
  }

  const combined: ScrapedDeal[] = [];
  const seenKeys = new Set<string>();

  const urls = override ?? candidateUrls(baseUrl);
  // An explicit empty override means "this store has no deals page of its
  // own" (e.g. its website field points at a different store) — never fall
  // back to guessing.
  if (urls.length === 0) return { deals: [], skipped: "no_store_deals_page" };
  // Pages actually read (fetched AND parsed), and why the others weren't.
  let pagesRead = 0;
  const notRead: string[] = [];
  const miss = (url: string, why: string) => {
    let p = url;
    try { p = new URL(url).pathname; } catch {}
    notRead.push(`${p} ${why}`);
  };
  for (const candidateUrl of urls) {
    if (Date.now() > deadlineMs) {
      return { deals: combined, error: combined.length ? undefined : "store_time_budget_exceeded" };
    }
    let candidateHost: string;
    try {
      candidateHost = new URL(candidateUrl).host;
    } catch {
      miss(candidateUrl, "invalid url");
      continue;
    }
    if (AGGREGATOR_HOSTS.has(candidateHost)) { miss(candidateUrl, "aggregator host"); continue; }
    const path = new URL(candidateUrl).pathname;
    const allowed = await isAllowedByRobots(candidateUrl);
    if (!allowed) { miss(candidateUrl, "robots.txt"); continue; }

    try {
      let htmls: string[];
      if (fetcher) {
        const got = await fetcher(candidateUrl, listing.slug);
        if (!got) { miss(candidateUrl, "not loaded (challenge/timeout/error)"); continue; }
        htmls = got;
      } else {
        const res = await fetchWithTimeout(candidateUrl);
        if (res.status === 429) {
          hostCooldown[baseUrl.host] = Date.now() + 60 * 60 * 1000;
          return { deals: combined, error: "rate_limited_429" };
        }
        if (!res.ok) { miss(candidateUrl, `HTTP ${res.status}`); continue; }
        // A store's own page must still be that page after redirects.
        const scope = override ? new URL(candidateUrl).pathname : baseUrl.pathname;
        const off = offStorePage(res.url || candidateUrl, candidateUrl, scope === "/" ? "" : scope);
        if (off) { miss(candidateUrl, off); continue; }
        htmls = [await res.text()];
        // Keep a dated copy of the store's page as read (lib/scraper/pageReads.ts).
        pageReads?.add({
          slug: listing.slug, kind: "deals_page", url: res.url || candidateUrl, status: res.status,
          contentType: res.headers.get("content-type"), body: htmls[0],
        });
      }
      const deals = collapseVariantDeals(htmls.flatMap((h) => extractDealsFromHtml(h, candidateUrl, listing.slug)));
      for (const d of deals) {
        const key = normalizeTitle(d.title);
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          combined.push(d);
        }
      }
      pagesRead += 1;
    } catch (err) {
      miss(candidateUrl, (err as Error)?.name === "AbortError" ? "timeout" : "error");
    }

    if (requestDelayMs > 0) await sleep(requestDelayMs);

    if (combined.length > 0 && path === "/") continue;
  }

  // Not one page could be read: a failed read, not "no deals".
  if (pagesRead === 0) {
    return { deals: [], error: `${FAILED_READ}: 0 of ${urls.length} pages loaded (${notRead.join("; ")})`.slice(0, 300) };
  }
  return { deals: combined };
}

function sameDeal(scraped: ScrapedDeal, e: ExistingDeal): boolean {
  return (
    e.listing_slug === scraped.listing_slug &&
    normalizeTitle(e.title) === normalizeTitle(scraped.title) &&
    (scraped.discount_value == null ||
      e.discount_value == null ||
      Number(e.discount_value) === Number(scraped.discount_value))
  );
}

/**
 * The existing row a scraped deal updates: an active row first, newest first
 * (`existing` is loaded newest-first). Exported for tests.
 */
export function pickMatchingExisting(
  scraped: ScrapedDeal,
  existing: ExistingDeal[]
): ExistingDeal | undefined {
  const all = existing.filter((e) => sameDeal(scraped, e));
  return all.find((e) => e.is_active) || all[0];
}

/**
 * Other ACTIVE rows for the same deal at the same store (same source family as
 * the kept row). Nov 10, 2026: the scraper re-inserted live deals every morning
 * because its "existing deals" read was capped at 500 rows, and the daily
 * verification sweep kept every copy alive — 110 rows shown for 37 deals.
 * These copies are retired as "duplicate_of_newer" so each deal is one row.
 */
export function planDuplicateRetirements(
  scraped: ScrapedDeal,
  keep: ExistingDeal | undefined,
  existing: ExistingDeal[]
): ExistingDeal[] {
  if (!keep) return [];
  const rendered = (e: ExistingDeal) => e.source === "website_rendered";
  return existing.filter((e) => e.id !== keep.id && e.is_active && rendered(e) === rendered(keep) && sameDeal(scraped, e));
}

/**
 * Which existing deals to retire after a run. Each mode only retires its own
 * deals: the static cron must not age out what the rendered run found (it
 * can't see JS menus), and vice versa. In BOTH modes only stores that were
 * read cleanly this run (no fetch_error: not a failed read, timeout, rate
 * limit or skip) can lose deals — a Cloudflare challenge or a dead page never
 * retires anything. Deals a store posted itself (source='store_submitted',
 * approved at /admin/submissions) are never retired by a scrape: we didn't
 * read them on the site, so not finding them there proves nothing. They end
 * at their expiry date or by hand.
 */
export function planRetirements(
  existing: ExistingDeal[],
  scrapedKeys: Set<string>,
  loadedOk: Set<string>,
  source: "website" | "website_rendered"
): ExistingDeal[] {
  return existing.filter(
    (e) =>
      e.is_active &&
      e.source !== "leafly" &&
      e.source !== "weedmaps" &&
      e.source !== "store_submitted" &&
      loadedOk.has(e.listing_slug) &&
      (source === "website_rendered" ? e.source === "website_rendered" : e.source !== "website_rendered") &&
      e.status_reason !== "not_seen_last_scrape" &&
      !scrapedKeys.has(`${e.listing_slug}|${normalizeTitle(e.title)}`)
  );
}

export interface RunConfig {
  supabaseUrl: string;
  serviceKey: string | undefined;
  mode: "dry" | "live";
  apply: boolean;
  maxListings: number;
  // Rendered (real-browser) mode — see HtmlFetcher.
  fetcher?: HtmlFetcher;
  onlySlugs?: string[];
  urlOverrides?: Record<string, string[]>;
  // Hang protection (rendered runs). A store that takes longer than
  // perListingTimeoutMs is abandoned with a fetch_error; once deadlineAt
  // (epoch ms) passes, no further stores are started and the rest are
  // reported as "run_deadline_reached" so the run finishes as 'partial'.
  perListingTimeoutMs?: number;
  deadlineAt?: number;
  // Called after each store so a caller can checkpoint progress.
  onListingDone?: (summary: ScraperSummary) => void;
  // Politeness pause between page requests to one store (default 2s).
  requestDelayMs?: number;
}

async function supaGet<T>(supabaseUrl: string, key: string, path: string): Promise<T> {
  const res = await fetch(`${supabaseUrl}/rest/v1${path}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(SUPABASE_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`supaGet failed ${res.status}: ${await res.text()}`);
  return res.json();
}

async function supaPatch(supabaseUrl: string, key: string, path: string, body: unknown): Promise<void> {
  const res = await fetch(`${supabaseUrl}/rest/v1${path}`, {
    method: "PATCH",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(SUPABASE_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`supaPatch failed ${res.status}: ${await res.text()}`);
}

async function supaInsert(supabaseUrl: string, key: string, path: string, body: unknown): Promise<void> {
  const res = await fetch(`${supabaseUrl}/rest/v1${path}`, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(SUPABASE_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`supaInsert failed ${res.status}: ${await res.text()}`);
}

export const DEAL_DETAILS_TABLE = "deal_details";
export const DEAL_DETAILS_MIGRATION = "sql/migrations/2026-12-30-build2-store-details.sql";

/**
 * Upsert each scraped deal's details (the store's own words, prices, end date,
 * conditions, link) keyed by the deal's row id. Ids are read back once, matched
 * on store + normalized title + discount, the same key the dedupe uses.
 * Never throws; a missing table is reported, not fatal.
 */
export async function saveDealDetails(
  supabaseUrl: string,
  serviceKey: string,
  source: string,
  deals: ScrapedDeal[]
): Promise<{ saved: number; unmatched: number; skipped?: string }> {
  const slugs = [...new Set(deals.map((d) => d.listing_slug))];
  const H = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };
  let rows: Array<{ id: string; listing_slug: string; title: string; discount_value: number | null }>;
  try {
    const r = await fetch(
      `${supabaseUrl}/rest/v1/deals?select=id,listing_slug,title,discount_value&is_active=eq.true&project_tag=eq.green&source=eq.${encodeURIComponent(source)}&listing_slug=in.(${slugs.map((s) => `"${s}"`).join(",")})&limit=5000`,
      { headers: H, signal: AbortSignal.timeout(SUPABASE_TIMEOUT_MS) }
    );
    if (!r.ok) return { saved: 0, unmatched: deals.length, skipped: `deal ids not read (${r.status})` };
    rows = await r.json();
  } catch (e) {
    return { saved: 0, unmatched: deals.length, skipped: `deal ids not read (${(e as Error).message.slice(0, 80)})` };
  }
  const key = (slug: string, title: string, v: number | null) => `${slug}|${normalizeTitle(title)}|${v ?? ""}`;
  const idOf = new Map(rows.map((r) => [key(r.listing_slug, r.title, r.discount_value), r.id]));
  const readAt = new Date().toISOString();
  const out: Record<string, unknown>[] = [];
  let unmatched = 0;
  const seen = new Set<string>();
  for (const d of deals) {
    const id = idOf.get(key(d.listing_slug, d.title, d.discount_value));
    if (!id || !d.detail) { unmatched += 1; continue; }
    if (seen.has(id)) continue;
    seen.add(id);
    const x = d.detail;
    out.push({
      deal_id: id, listing_slug: d.listing_slug, store_text: x.store_text, fine_print: x.fine_print,
      stated_prices: x.stated_prices, ends_text: x.ends_text, ends_on: x.ends_on, days: x.days, limits: x.limits,
      sold_out: x.sold_out, deal_url: x.deal_url, method: x.method, source_url: d.source_url, read_at: readAt,
      project_tag: "green",
    });
  }
  if (!out.length) return { saved: 0, unmatched };
  try {
    const r = await fetch(`${supabaseUrl}/rest/v1/${DEAL_DETAILS_TABLE}?on_conflict=deal_id`, {
      method: "POST",
      headers: { ...H, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(out),
      signal: AbortSignal.timeout(SUPABASE_TIMEOUT_MS),
    });
    if (r.ok) return { saved: out.length, unmatched };
    const t = await r.text().catch(() => "");
    if ((r.status === 404 || r.status === 400) && /PGRST205|42P01|could not find the table|does not exist/i.test(t)) {
      return { saved: 0, unmatched, skipped: `table ${DEAL_DETAILS_TABLE} not found (${DEAL_DETAILS_MIGRATION} not applied yet)` };
    }
    return { saved: 0, unmatched, skipped: `write failed (${r.status}): ${t.slice(0, 120)}` };
  } catch (e) {
    return { saved: 0, unmatched, skipped: `write failed: ${(e as Error).message.slice(0, 80)}` };
  }
}

export async function runCilScrape(cfg: RunConfig): Promise<ScraperSummary> {
  if (cfg.mode === "live" && cfg.apply && !cfg.serviceKey) {
    throw new Error("live+apply requires SUPABASE_SERVICE_ROLE_KEY");
  }
  const readKey = cfg.serviceKey || "";

  const summary: ScraperSummary = {
    mode: cfg.mode + (cfg.apply ? "+apply" : ""),
    started_at: new Date().toISOString(),
    finished_at: null,
    listings_processed: 0,
    listings_read: [],
    listings_skipped_no_website: 0,
    listings_skipped_aggregator: 0,
    fetch_errors: [],
    deals_found: [],
    deals_inserted: [],
    deals_deduped: [],
    deals_updated: [],
    deals_aged: [],
    rate_limited_hosts: [],
  };

  const allListings = await supaGet<Listing[]>(
    cfg.supabaseUrl,
    readKey,
    `/master_listings?select=id,slug,name,city,state,website,is_active,project_tag&is_active=eq.true&project_tag=eq.green&state=eq.IL&limit=200`
  );

  const cilListings = allListings
    .filter((l) => l.city && CENTRAL_IL_CITIES.has(l.city.toLowerCase()))
    .filter((l) => {
      if (!l.website && cfg.urlOverrides?.[l.slug]?.length) return true;
      if (!l.website) {
        summary.listings_skipped_no_website += 1;
        return false;
      }
      try {
        const u = new URL(l.website);
        if (AGGREGATOR_HOSTS.has(u.host)) {
          summary.listings_skipped_aggregator += 1;
          return false;
        }
      } catch {
        return false;
      }
      return true;
    })
    .filter((l) => !cfg.onlySlugs || cfg.onlySlugs.includes(l.slug))
    .slice(0, cfg.maxListings);

  const SOURCE = cfg.fetcher ? "website_rendered" : "website";
  const slugsIn = cilListings.map((l) => `"${l.slug}"`).join(",");
  // Every row for these stores, newest first, paged. (Was one request with
  // limit=500 and no order: once the table passed 500 rows, live deals fell
  // out of this list and got re-inserted as new rows every morning.)
  const existing: ExistingDeal[] = [];
  if (slugsIn) {
    const PAGE = 1000;
    for (let offset = 0; offset < 50_000; offset += PAGE) {
      const page = await supaGet<ExistingDeal[]>(
        cfg.supabaseUrl,
        readKey,
        `/deals?select=id,listing_slug,title,discount_value,is_active,status_reason,source&listing_slug=in.(${slugsIn})&order=created_at.desc,id.asc&limit=${PAGE}&offset=${offset}`
      );
      existing.push(...page);
      if (page.length < PAGE) break;
    }
  }

  // Static runs keep a dated copy of every store page they read (rendered runs
  // keep their own, in scripts/scrape-rendered-deals.ts). Writes only with --apply.
  const pageReads =
    cfg.mode === "live" && cfg.apply && cfg.serviceKey && !cfg.fetcher
      ? new PageReadRecorder({ supabaseUrl: cfg.supabaseUrl, serviceKey: cfg.serviceKey }, "static")
      : null;

  const allScraped: ScrapedDeal[] = [];
  for (const l of cilListings) {
    if (cfg.deadlineAt && Date.now() > cfg.deadlineAt) {
      summary.fetch_errors.push({ slug: l.slug, error: "run_deadline_reached" });
      continue;
    }
    summary.listings_processed += 1;
    summary.listings_read?.push(l.slug);
    try {
      const budget = cfg.perListingTimeoutMs;
      const storeDeadline = budget ? Date.now() + budget : Number.POSITIVE_INFINITY;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const r = budget
        ? await Promise.race([
            scrapeListing(l, cfg.fetcher, cfg.urlOverrides, storeDeadline, cfg.requestDelayMs, pageReads ?? undefined),
            new Promise<{ deals: ScrapedDeal[]; error?: string; skipped?: string }>((resolve) => {
              timer = setTimeout(
                () => resolve({ deals: [], error: `timeout: store exceeded ${Math.round(budget / 1000)}s budget` }),
                budget
              );
            }),
          ]).finally(() => clearTimeout(timer))
        : await scrapeListing(l, cfg.fetcher, cfg.urlOverrides, undefined, cfg.requestDelayMs, pageReads ?? undefined);
      // Upload this store's page copies in the background while the next store reads.
      if (pageReads) void pageReads.flush({ waitMs: 0 });
      if (r.skipped) {
        summary.fetch_errors.push({ slug: l.slug, error: `skipped:${r.skipped}` });
        continue;
      }
      if (r.error) {
        summary.fetch_errors.push({ slug: l.slug, error: r.error });
        if (r.error === "rate_limited_429" && l.website) {
          try {
            const host = new URL(l.website).host;
            if (!summary.rate_limited_hosts.includes(host)) summary.rate_limited_hosts.push(host);
          } catch {}
        }
      }
      for (const d of r.deals) {
        allScraped.push(d);
        summary.deals_found.push(d);
      }
    } catch (err) {
      summary.fetch_errors.push({ slug: l.slug, error: String((err as Error).message) });
    }
    cfg.onListingDone?.(summary);
  }

  const upsertPlan: Array<{ op: "insert" | "update"; scraped: ScrapedDeal; existingId?: string }> = [];
  const duplicates: ExistingDeal[] = [];
  const seenKeys = new Set<string>();
  for (const s of allScraped) {
    const key = `${s.listing_slug}|${normalizeTitle(s.title)}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    const match = pickMatchingExisting(s, existing);
    if (match) upsertPlan.push({ op: "update", scraped: s, existingId: match.id });
    else upsertPlan.push({ op: "insert", scraped: s });
    for (const dup of planDuplicateRetirements(s, match, existing)) duplicates.push(dup);
  }

  const scrapedKeys = new Set(upsertPlan.map((u) => `${u.scraped.listing_slug}|${normalizeTitle(u.scraped.title)}`));
  const loadedOk = new Set(
    cilListings.map((l) => l.slug).filter((slug) => !summary.fetch_errors.some((f) => f.slug === slug))
  );
  const agedOut = planRetirements(existing, scrapedKeys, loadedOk, SOURCE);

  if (cfg.mode === "live" && cfg.apply && cfg.serviceKey) {
    // last_independent_verification is what the daily-verification sweep
    // reads to decide trust tier. The scraper IS the independent
    // verification — so any time we insert or update a deal here, both
    // verified_at (display freshness) and last_independent_verification
    // (audit anchor) get the same NOW timestamp.
    const tryColumns = async (
      path: string,
      bodyWithCol: Record<string, unknown>,
      bodyFallback: Record<string, unknown>,
      method: "insert" | "patch"
    ) => {
      try {
        if (method === "insert") {
          await supaInsert(cfg.supabaseUrl, cfg.serviceKey!, "/deals", bodyWithCol);
        } else {
          await supaPatch(cfg.supabaseUrl, cfg.serviceKey!, path, bodyWithCol);
        }
        return;
      } catch (err) {
        const msg = String((err as Error).message);
        // Pre-migration: column doesn't exist. Retry without it. The
        // scraper still works — we just lose the audit anchor for this
        // run. Once Matthew applies the migration, both fields populate.
        if (/last_independent_verification/i.test(msg)) {
          if (method === "insert") {
            await supaInsert(cfg.supabaseUrl, cfg.serviceKey!, "/deals", bodyFallback);
          } else {
            await supaPatch(cfg.supabaseUrl, cfg.serviceKey!, path, bodyFallback);
          }
          return;
        }
        throw err;
      }
    };

    for (const u of upsertPlan) {
      if (u.op === "insert") {
        const nowIso = new Date().toISOString();
        const recurringDays = extractRecurringDaysFromTitle(u.scraped.title);
        const insertBase = {
          listing_slug: u.scraped.listing_slug,
          project_tag: "green",
          title: u.scraped.title,
          category: inferCategory(u.scraped.title),
          discount_value: u.scraped.discount_value,
          discount_unit:
            u.scraped.discount_unit === "percent"
              ? "percent"
              : u.scraped.discount_unit === "dollar"
                ? "dollar"
                : null,
          discount_type: u.scraped.discount_unit === "percent" ? "percentage" : "other",
          source: SOURCE,
          source_url: u.scraped.source_url,
          is_active: true,
          status_reason: "scraped_direct_source",
          recurring_days: recurringDays,
          is_recurring: recurringDays !== null,
          verified_at: nowIso,
          verified_by: "scraper@puffprice.com",
          created_at: nowIso,
          updated_at: nowIso,
        };
        await tryColumns(
          "",
          { ...insertBase, last_independent_verification: nowIso },
          insertBase,
          "insert"
        );
        summary.deals_inserted.push({ slug: u.scraped.listing_slug, title: u.scraped.title });
      } else if (u.op === "update" && u.existingId) {
        const nowIso = new Date().toISOString();
        const patchBase = {
          verified_at: nowIso,
          verified_by: "scraper@puffprice.com",
          status_reason: "scraped_direct_source",
          is_active: true,
          updated_at: nowIso,
          // Fill category only when we can infer one; never blank out a
          // category someone set by hand.
          ...(inferCategory(u.scraped.title) ? { category: inferCategory(u.scraped.title) } : {}),
        };
        await tryColumns(
          `/deals?id=eq.${u.existingId}`,
          { ...patchBase, last_independent_verification: nowIso },
          patchBase,
          "patch"
        );
        summary.deals_updated.push({ slug: u.scraped.listing_slug, title: u.scraped.title });
      }
    }
    for (const a of agedOut) {
      await supaPatch(cfg.supabaseUrl, cfg.serviceKey, `/deals?id=eq.${a.id}`, {
        status_reason: "not_seen_last_scrape",
        is_active: false,
        updated_at: new Date().toISOString(),
      });
      summary.deals_aged.push({ slug: a.listing_slug, title: a.title });
    }
    for (const d of duplicates) {
      await supaPatch(cfg.supabaseUrl, cfg.serviceKey, `/deals?id=eq.${d.id}`, {
        status_reason: "duplicate_of_newer",
        is_active: false,
        updated_at: new Date().toISOString(),
      });
      summary.deals_deduped.push({ slug: d.listing_slug, title: d.title });
    }
    // Each deal's details in the store's own words (needs the deal_details table).
    const detailed = upsertPlan.map((u) => u.scraped).filter((d) => d.detail);
    if (detailed.length) {
      const saved = await saveDealDetails(cfg.supabaseUrl, cfg.serviceKey, SOURCE, detailed);
      console.log(saved.skipped ? `deal details: not saved — ${saved.skipped}` : `deal details: ${saved.saved} saved${saved.unmatched ? ` · ${saved.unmatched} not matched to a deal row` : ""}`);
    }
  } else {
    for (const d of duplicates) summary.deals_deduped.push({ slug: d.listing_slug, title: d.title });
    for (const u of upsertPlan) {
      if (u.op === "insert") summary.deals_inserted.push({ slug: u.scraped.listing_slug, title: u.scraped.title });
      else summary.deals_updated.push({ slug: u.scraped.listing_slug, title: u.scraped.title });
    }
    for (const a of agedOut) summary.deals_aged.push({ slug: a.listing_slug, title: a.title });
  }

  if (pageReads) {
    // The last page copies. Capped so the Vercel cron (maxDuration 300 s) never waits on them.
    await Promise.race([pageReads.flush({ waitMs: 0 }), sleep(15_000)]);
    console.log(describeTotals(pageReads.totals));
  }

  summary.finished_at = new Date().toISOString();
  return summary;
}
