// lib/scraper/menuCapture.ts
// =============================================================================
// Menu-price capture for the rendered scraper (scripts/scrape-rendered-deals.ts).
//
// While the rendered scraper has a real browser open, it also reads product-
// level shelf prices from each store's OWN online menu for three reference
// units (lib/menuPrices.ts REF_DEF): an eighth (3.5g flower), a 1g vape
// cartridge and a 100mg gummies pack.
//
// One page load per store (the store's own menu page, on its own domain).
// The other categories come from the SAME data calls that menu page makes
// when a shopper taps a category — issued from inside that page, to the
// store's own domain, never to an aggregator:
//
//   dutchie  Dutchie embedded menu (noxx.com, letsascend.com, …): the page's
//            own FilteredProducts GraphQL request (…/api-1/graphql), replayed
//            with the category/size changed.
//   sweed    Sweed storefront (shop.aromahillcannabis.com; the menu embedded on
//            ivyhalldispensary.com): POST …/_api/Products/GetProductList with
//            the page's storeid header, to the same API base the page uses
//            (the store host, or the embed's own Sweed POS proxy).
//   joint    Joint (WordPress) on cookies.co: POST
//            /wp-json/joint-ecommerce/v1/products/ecommerce-production/_search
//            with the page's own businessId.
//   jane     Jane (iHeartJane) headless menu on the store's own site
//            (nueracannabis.com): the page's own Algolia product search. The
//            Algolia app id and public search key ROTATE — they are read at run
//            time from the requests the menu page makes (or, failing that, from
//            the page's own config), never hard-coded. Queries are replayed with
//            the page's own store_id clause and only the category changed.
//   treez    Treez / GapCommerce storefront (trinitydispensaries.com): prices
//            are server-rendered HTML only (no data call to replay), so the
//            reader opens the store's Flower / Vapes / Edibles pages (links
//            found on the store page, never guessed) and reads each product
//            card on its own, line by line. Up to 4 page loads per store.
//   cresco   Cresco Labs' ordering app (sunnyside.shop, cloud9dispensaries.shop):
//            the menu page's own GET api.crescolabs.com/p/inventory/op/browse
//            (store in a `store_id` header, the app's own public client
//            headers read from that request), replayed with only the category
//            and offset changed. Added 2026-12-29.
//
// Platform check at run time: every page load watches for all the platforms'
// data calls. If a store's menu has moved (e.g. Jane → Dutchie) and its
// `alsoTry` platform is what the page actually used, that reader runs;
// otherwise the snapshot is an error that says what the page did load.
//
// Persistence reuses the menu-baseline pipeline's tables and write pattern
// (feat/menu-baseline-pipeline lib/scraper/menu/persist.ts and
// scripts/normalize-menu-items.ts): one menu_snapshots row per store per run
// (recorded even when empty or failed — the breakage ledger), menu_items rows
// only for an ok snapshot, canonical_products upserted on its unique key.
//
// Accuracy over volume: every price passes the REF_DEF sanity band; anything
// ambiguous (infused, >35% THC flower, disposables, ratio edibles, bundle or
// conditional specials) is dropped and logged, never guessed.
// =============================================================================

import type { Frame, Page } from "playwright-core";
import { REF_DEF, REF_UNITS, type RefUnit } from "../menuPrices";
import { calculateOutTheDoor } from "../taxRates";
import { ratesFor } from "../otd";
import {
  StoreProductSet, mapSafely, dutchieProducts, sweedProducts, jointProducts, leafbridgeProducts, crescoProducts, janeProducts,
  htmlCardProducts, type StoreProduct,
} from "./storeProducts";

export type MenuPlatform = "dutchie" | "sweed" | "joint" | "jane" | "treez" | "leafbridge" | "cresco";

export type MenuSource = {
  platform: MenuPlatform;
  /** The one page we load — the store's own menu, on its own domain. */
  url: string;
  /** dispensaries.slug when the pipeline seeded this store under a different
   *  slug than master_listings (reference-data/dispensary_registry.json). */
  dispensarySlug?: string;
  /** Second platform to accept when the page's own data calls show the store
   *  has moved to it (evidence is mixed for High Haven: Jane vs Dutchie). */
  alsoTry?: MenuPlatform;
  /** jane: the REC store id this menu must query, when known. A page that
   *  queries a different store (e.g. the MED menu) is an error, not data. */
  janeStoreId?: number;
  /** treez: a link on `url` whose text matches this leads to the store's own
   *  menu (one domain serves both Trinity stores). */
  storeLink?: RegExp;
  /** treez: the store's own menu must name the store near the top of the
   *  page, or nothing is read (prices could be the other store's). */
  storeLabel?: RegExp;
  /** treez: …and must NOT name this other store there (a header that lists
   *  both stores can't tell us which one is selected). */
  notLabel?: RegExp;
  /** cresco: the store id the menu's own product call must carry (its
   *  `store_id` header and every record). Anything else is not read. */
  crescoStoreId?: number;
};

const TRINITY_GLEN = /\bglen(?:\s+ave(?:nue)?)?\b/i;
const TRINITY_UNIVERSITY = /(?<!\d+\s+(?:n\.?|north)\s+)\buniversity(?:\s+st(?:reet)?)?\b(?!\s+suite)/i;

// Store menus by master_listings slug. Found 2026-09-25 by loading each
// store's site; see docs/ops/2026-09-25-menu-prices-dryrun.log for the per-store
// evidence and the stores not covered yet (and why).
export const MENU_SOURCES: Record<string, MenuSource> = {
  // Dutchie embedded menus — the flower page filtered to 1/8oz, cheapest first.
  // NOXX reads from the Mac (202 items, 2026-12-29) but Cloudflare answers
  // GitHub's runners with a bot check; the run records it and moves on.
  "noxx-east-peoria": { platform: "dutchie", url: "https://noxx.com/stores/noxx-peoria/products/flower?sortby=pricelowtohigh&weight=1-8oz" },
  "ascend-cannabis-downtown-springfield": { platform: "dutchie", url: "https://letsascend.com/stores/springfield-adams-street-illinois/products/flower?sortby=pricelowtohigh&weight=1-8oz" },
  "ascend-cannabis-horizon-drive": { platform: "dutchie", url: "https://letsascend.com/stores/springfield-horizon-drive-illinois/products/flower?sortby=pricelowtohigh&weight=1-8oz" },
  "high-profile-cannabis-springfield": { platform: "dutchie", url: "https://highprofilecannabis.com/stores/il-springfield-hp/products/flower?sortby=pricelowtohigh&weight=1-8oz" },
  "maribis-springfield": { platform: "dutchie", url: "https://www.maribisllc.com/stores/maribis-denver/products/flower?sortby=pricelowtohigh&weight=1-8oz" },
  // Sweed storefronts.
  "aroma-hill-peoria": { platform: "sweed", url: "https://shop.aromahillcannabis.com/peoria/menu" },
  // Ivy Hall's embedded Sweed menu loads its data from web-ui-production.sweedpos.com,
  // whose robots.txt disallows everything — the run records that and reads nothing.
  "ivy-hall-dispensary": { platform: "sweed", url: "https://ivyhalldispensary.com/locations/peoria/menu/recreational", dispensarySlug: "ivy-hall-peoria-heights" },
  // LeafBridge (WordPress plugin over Dutchie data): the home page's own
  // admin-ajax "wizard_show_products" call (robots.txt allows admin-ajax.php).
  // Found 2026-12-13 from GitHub's runners. It read every run since, but no
  // save worked: the database's menu_platform list has no 'leafbridge'
  // (sql/migrations/2026-12-13-menu-platform-leafbridge.sql, not applied).
  // Since 2026-12-29 the rows are saved as 'other' until it is (see
  // withPlatformFallback).
  "share-springfield": { platform: "leafbridge", url: "https://everyoneshares.com/" },
  // Joint (WordPress) storefronts.
  "cookies-bloomington": { platform: "joint", url: "https://bloomington.cookies.co/" },
  "cookies-peoria-heights": { platform: "joint", url: "https://peoriaheights.cookies.co/", dispensarySlug: "cookies-peoria-heights" },
  // Jane headless menus on nueracannabis.com (added 2026-09-27; the cloud
  // could not load them — first real read is the Mac run). Store ids from the
  // store's own menu URLs (…/shop/store/<id>/…): 1517 East Peoria REC (1518 is
  // MED), 1519 Urbana REC (1520 is MED). Champaign and Pekin ids are taken
  // from the page at run time (2026-11-10: the REC menu pages redirect to
  // /shop/store/3057 Champaign and /shop/store/3050 Pekin).
  // 2026-11-10: nuEra moved to Jane "Bloom" (a React Router app on the store's
  // own domain) — no Algolia call any more; see readJaneBloom.
  "nuera-east-peoria": { platform: "jane", url: "https://nueracannabis.com/shop/store/1517/featured", janeStoreId: 1517 },
  "nuera-champaign": { platform: "jane", url: "https://nueracannabis.com/dispensaries/il/champaign/menu-rec/" },
  "nuera-pekin": { platform: "jane", url: "https://nueracannabis.com/dispensaries/il/pekin/menu-rec/" },
  "nuera-urbana": { platform: "jane", url: "https://nueracannabis.com/dispensaries/il/urbana/menu-rec/", janeStoreId: 1519 },
  // High Haven Normal ("The Puff Palace"): listed as a Jane embed on Sep 25,
  // but its current specials links carry Dutchie ids — the run uses whichever
  // the page actually calls. 2026-11-10: Jane frameless embed, store 6285,
  // products from the embed's own dmerch /v2/smart search (readJaneDmerch).
  "high-haven-normal": { platform: "jane", alsoTry: "dutchie", url: "https://highhavencannabis.com/high-haven-normal-il-the-puff-palace/normal-menu/" },
  // Beyond / Hello (Jushi): the store page on beyond-hello.com links its own
  // "Adult-Use Menu" (found 2026-11-10 from …/illinois-dispensaries/<city>/);
  // a Jane frameless embed like High Haven's. REC store ids seen in the page's
  // own query: 2754 Bloomington, 1634 Normal.
  "beyond-hello-bloomington": { platform: "jane", url: "https://beyond-hello.com/illinois-dispensaries/bloomington/adult-use-menu/", janeStoreId: 2754 },
  "beyond-hello-normal": { platform: "jane", url: "https://beyond-hello.com/illinois-dispensaries/normal/adult-use-menu/", janeStoreId: 1634 },
  // Trinity (Treez / GapCommerce): one domain, two stores; the store is
  // picked by following the store's own link from the site's home page.
  // "University St" also appears in street addresses ("3125 N University St"),
  // so a bare street name after a house number never counts as the store.
  "trinity-on-glen": { platform: "treez", url: "https://www.trinitydispensaries.com/", storeLink: TRINITY_GLEN, storeLabel: TRINITY_GLEN, notLabel: TRINITY_UNIVERSITY },
  "trinity-on-university": { platform: "treez", url: "https://www.trinitydispensaries.com/", storeLink: TRINITY_UNIVERSITY, storeLabel: TRINITY_UNIVERSITY, notLabel: TRINITY_GLEN },
  // Cresco Labs' ordering app (added 2026-12-29, read from the Mac; the Sept
  // cloud check saw 0 products). The store's own menu link picks the store;
  // the ids are the app's own (api.crescolabs.com/p/stores: 974 = 406 W Camp
  // St, East Peoria; 970 = 3128 S Dirksen Pkwy, Springfield; 86 = Sunnyside
  // Champaign). Shangri-La Springfield's own domain (shangrila-springfield.shop)
  // now redirects to Cloud9 Springfield, the same address as the listing.
  "cloud-9-east-peoria": { platform: "cresco", url: "https://www.cloud9dispensaries.shop/menu/cloud9-east-peoria/products/flower", crescoStoreId: 974 },
  "shangri-la-springfield": { platform: "cresco", url: "https://www.cloud9dispensaries.shop/menu/cloud9-springfield/products/flower", crescoStoreId: 970 },
  "sunnyside-champaign": { platform: "cresco", url: "https://www.sunnyside.shop/menu/champaign-il/products/flower", crescoStoreId: 86 },
};

// Central IL stores with no menu reader, and why (rechecked 2026-12-29 from the
// Mac; docs/session-reports/2026-12-29-menus-read.md). Printed on every run so
// the gap stays visible. Move a store into MENU_SOURCES once it reads clean.
// (Configured stores that can't be read are in MENU_SOURCES with their reason:
// noxx-east-peoria — Cloudflare blocks GitHub's runners; ivy-hall-dispensary —
// its data host's robots.txt disallows everything.)
export const MENU_NOT_COVERED: Record<string, string> = {
  "beyond-hello-peoria": "Bloom Wellness on risecannabis.com — Cloudflare bot check (\"Just a moment...\") even from the Mac on 2026-12-29; never solved",
  "ayr-wellness-normal": "Bloom Wellness on risecannabis.com, the same site where Beyond Hello Peoria got Cloudflare's bot check even from the Mac on 2026-12-29 (this store's own page not loaded); never solved",
  "revolution-dispensary-normal": "Bloom Wellness on risecannabis.com, the same site where Beyond Hello Peoria got Cloudflare's bot check even from the Mac on 2026-12-29 (this store's own page not loaded); never solved",
  "the-dispensary-champaign": "no store website of its own: thedispensarychampaign.com redirects to The Dispensary Fulton, whose site lists only Fulton and East Dubuque (2026-12-29)",
};

// ---------------------------------------------------------------------------
// Run order. The menu phase stops starting stores at MENU_DEADLINE_MS, so a
// fixed order would starve whichever stores sit at the end whenever the deals
// pass runs long. Instead: least recently ATTEMPTED first. A store is marked
// attempted only when it actually ran (any outcome, error included) — a store
// skipped by the deadline keeps its old time and leads the next run. Stores
// never attempted come first; ties keep MENU_SOURCES order.
// ---------------------------------------------------------------------------

export type MenuOrderState = Record<string, string>; // slug → ISO time of last attempt

export function orderMenuStores(slugs: string[], lastAttempt: MenuOrderState): string[] {
  const t = (slug: string) => {
    const ms = Date.parse(lastAttempt[slug] ?? "");
    return Number.isFinite(ms) ? ms : Number.NEGATIVE_INFINITY;
  };
  return slugs
    .map((slug, i) => ({ slug, i, at: t(slug) }))
    .sort((a, b) => (a.at === b.at ? a.i - b.i : a.at - b.at))
    .map((x) => x.slug);
}

/** Tolerant read of the saved order state: anything unreadable → {} (MENU_SOURCES order). */
export function parseMenuOrderState(text: string | null | undefined): MenuOrderState {
  if (!text) return {};
  try {
    const j = JSON.parse(text);
    if (!j || typeof j !== "object" || Array.isArray(j)) return {};
    const out: MenuOrderState = {};
    for (const [k, v] of Object.entries(j)) if (typeof v === "string" && Number.isFinite(Date.parse(v))) out[k] = v;
    return out;
  } catch {
    return {};
  }
}

export const ADAPTER_VERSION: Record<MenuPlatform, string> = {
  dutchie: "rendered-dutchie@1.0.0",
  sweed: "rendered-sweed@1.0.0",
  joint: "rendered-joint@1.0.0",
  jane: "rendered-jane@1.1.0", // 1.1: Bloom route data + dmerch search (Algolia kept as a fallback)
  treez: "rendered-treez-html@1.0.0",
  leafbridge: "rendered-leafbridge@1.0.0",
  cresco: "rendered-cresco@1.0.0",
};

/** One product at one reference size, as the store's menu lists it. */
export type MenuCandidate = {
  ref: RefUnit;
  name: string;
  brand: string | null;
  category: string;          // platform category / subcategory, verbatim
  weight: string;            // as listed ("1/8oz", "3.5g", "100 mg")
  regular: number;           // shelf price before sale, pre-tax
  sale: number | null;       // non-null only for a plain, unconditional sale price
  thc: string | null;        // "28.2%", "100mg"
  thcPct: number | null;     // flower/cart THC %, when listed
  productId: string | null;
};

export type Dropped = { ref: RefUnit | "?"; name: string; reason: string };

export type StoreMenuResult = {
  slug: string;
  platform: MenuPlatform;
  status: "ok" | "partial" | "empty" | "error";
  items: MenuCandidate[];
  dropped: Dropped[];
  error?: string;
  pageLoads: number;
  dataCalls: number;
  durationMs: number;
  sourceUrl: string;
  /** Every product and size seen on the menu this run (lib/scraper/storeProducts.ts). */
  products?: StoreProduct[];
  /** How much of the rest of the menu (beyond the three reference types) was read. */
  productsNote?: string;
  /** Time spent on the rest of the menu (so the run's pace counts only the reference reads). */
  restMs?: number;
};

// ---------------------------------------------------------------------------
// Classification helpers (pure — shared by every platform)
// ---------------------------------------------------------------------------

const INFUSED = /\b(infused|moon ?rocks?|caviar|kaviar|kief|hash(?!\s*plant)|coated|dipped|rosin[- ]coated)\b/i;
const SHAKE = /\b(shake|trim|grind|ground|pre-?ground)\b/i;
const NOT_CART = /\b(disposable|dispo|all[- ]in[- ]one|aio|ready[- ]to[- ]use|pods?|battery|batteries|kit|minibar|reload)\b/i;
const RATIO = /\b\d+\s*:\s*\d+\b|\bcbd\b|\bcbn\b|\bcbg\b/i;

const num = (x: unknown): number | null => {
  const n = typeof x === "string" ? Number(x.replace(/[$,]/g, "")) : typeof x === "number" ? x : NaN;
  return Number.isFinite(n) ? n : null;
};

/** Validate one candidate against the reference definition and sanity band.
 *  Returns a reason string when it must be dropped. */
export function rejectReason(c: MenuCandidate): string | null {
  if (!c.name) return "no product name";
  if (!(c.regular > 0)) return "no regular price";
  if (c.sale != null && !(c.sale > 0 && c.sale < c.regular)) return `sale price ${c.sale} not below regular ${c.regular}`;
  const price = c.sale ?? c.regular;
  const [lo, hi] = REF_DEF[c.ref].band;
  if (price < lo || price > hi) return `price $${price} outside sanity band $${lo}–$${hi}`;
  if (c.regular > hi * 2.5) return `regular price $${c.regular} implausible`;
  if (c.ref === "eighth") {
    if (INFUSED.test(`${c.name} ${c.category}`)) return "infused / concentrate-coated flower";
    if (SHAKE.test(`${c.name} ${c.category}`)) return "shake/trim, not bud";
    if (/pre-?roll|joint|blunt/i.test(`${c.name} ${c.category}`)) return "pre-roll";
    if (c.thcPct != null && c.thcPct > 35) return "THC above 35% (taxed at the 25% tier)";
  }
  if (c.ref === "cart_1g" && NOT_CART.test(`${c.name} ${c.category}`)) return "disposable / pod, not a cartridge";
  // Dec 29, 2026: a cart the menu lists at 35% THC or under is taxed at the
  // 10% tier, not the 25% we use for carts (IDOR: vapes are taxed by the THC
  // in the solution). Leave it out rather than show a wrong total.
  if (c.ref === "cart_1g" && c.thcPct != null && c.thcPct <= 35) return "THC 35% or under (taxed at the 10% tier)";
  if (c.ref === "gummies_100mg" && RATIO.test(c.name)) return "CBD/ratio product";
  return null;
}

export function splitCandidates(all: MenuCandidate[]): { kept: MenuCandidate[]; dropped: Dropped[] } {
  const dropped: Dropped[] = [];
  // One row per (unit, brand, product name) — the canonical key the
  // latest_menu_items view collapses on — keeping the lowest price, so the
  // view can never surface a pricier duplicate.
  const best = new Map<string, MenuCandidate>();
  for (const c of all) {
    const why = rejectReason(c);
    if (why) { dropped.push({ ref: c.ref, name: `${c.brand ? c.brand + " · " : ""}${c.name}`, reason: why }); continue; }
    const k = `${c.ref}|${(c.brand || "unknown").toLowerCase()}|${c.name.toLowerCase().replace(/\s+/g, " ").trim()}`;
    const cur = best.get(k);
    if (!cur || (c.sale ?? c.regular) < (cur.sale ?? cur.regular)) best.set(k, c);
  }
  return { kept: [...best.values()], dropped };
}

/** Out-the-door price in the store's city (lib/taxRates stacking). */
export function otdPrice(pretax: number, ref: RefUnit, city: string, storeSlug?: string | null): number | null {
  const rates = ratesFor(city, storeSlug);
  if (!rates) return null;
  return Math.round(calculateOutTheDoor(pretax, REF_DEF[ref].taxTier, rates).outTheDoor * 100) / 100;
}

// ---------------------------------------------------------------------------
// Platform readers. Each runs inside the already-loaded store page.
// ---------------------------------------------------------------------------

// `target` is where data calls run: the page itself, or the embedded menu
// frame that made the call we replay (same origin as that call).
type Ctx = {
  page: Page; target?: Page | Frame; deadline: number; calls: { n: number };
  /** Every product seen in any answer (all sizes), for store_products. */
  products?: StoreProductSet;
  /** Answers already read ("sweed:<cat>:<page>" → total), so the rest-of-menu pass skips them. */
  seen?: Map<string, number>;
  /** Time the rest-of-menu pass may use (0 = this run has none to spare). */
  fullMenuMs?: number;
  restNote?: string;
  restMs?: number;
};

function left(ctx: Ctx): number {
  return ctx.deadline - Date.now();
}

async function inPageJson(
  ctx: Ctx,
  url: string,
  init: { method: string; headers: Record<string, string>; body?: string; credentials?: "include" | "omit" }
): Promise<unknown> {
  const ms = Math.max(1000, Math.min(20_000, left(ctx)));
  if (left(ctx) < 1500) throw new Error("store menu budget used up");
  ctx.calls.n++;
  const res = await Promise.race([
    (ctx.target ?? ctx.page).evaluate(
      async ([u, i, t]) => {
        const ac = new AbortController();
        const timer = setTimeout(() => ac.abort(), t as number);
        try {
          const r = await fetch(u as string, { credentials: "include", ...(i as RequestInit), signal: ac.signal });
          return { status: r.status, text: await r.text() };
        } finally {
          clearTimeout(timer);
        }
      },
      [url, init, ms] as const
    ),
    new Promise<never>((_, rej) => setTimeout(() => rej(new Error(`data call timeout ${ms}ms`)), ms + 2000)),
  ]);
  if (res.status !== 200) throw new Error(`data call ${res.status}`);
  return JSON.parse(res.text);
}

// ---- Dutchie ---------------------------------------------------------------

type DutchieProduct = {
  id?: string; _id?: string; Name?: string; brandName?: string; brand?: { name?: string };
  type?: string; subcategory?: string; Options?: string[]; recPrices?: (number | null)[]; recSpecialPrices?: (number | null)[];
  special?: boolean | null; medicalOnly?: boolean | null; THCContent?: { unit?: string; range?: number[] };
  measurements?: { netWeight?: { unit?: string; values?: number[] } };
};

function dutchieCandidates(p: DutchieProduct, ref: RefUnit): MenuCandidate | null {
  if (p.medicalOnly) return null;
  const opts = p.Options || [];
  let idx = -1;
  if (ref === "eighth") idx = opts.findIndex((o) => /^(1\/8\s?oz|3\.5\s?g)$/i.test(String(o).trim()));
  else if (ref === "cart_1g") idx = opts.findIndex((o) => /^1(\.0)?\s?g$/i.test(String(o).trim()));
  else {
    const nw = p.measurements?.netWeight;
    const mg = nw && /MILLIGRAM/i.test(nw.unit || "") && nw.values?.length === 1 ? nw.values[0] : null;
    if (mg !== 100 || opts.length !== 1) return null;
    idx = 0;
  }
  if (idx < 0) return null;
  const regular = num(p.recPrices?.[idx]);
  if (regular == null) return null;
  const sp = p.special ? num(p.recSpecialPrices?.[idx]) : null;
  const thc = p.THCContent?.unit === "PERCENTAGE" && p.THCContent.range?.length ? Math.max(...p.THCContent.range) : null;
  return {
    ref,
    name: String(p.Name || "").trim(),
    brand: p.brandName || p.brand?.name || null,
    category: [p.type, p.subcategory].filter(Boolean).join(" / "),
    weight: ref === "gummies_100mg" ? "100mg" : String(opts[idx]),
    regular,
    sale: sp != null && sp > 0 && sp < regular ? sp : null,
    thc: ref === "gummies_100mg" ? "100mg" : thc != null ? `${thc}%` : null,
    thcPct: ref === "gummies_100mg" ? null : thc,
    productId: p.id || p._id || null,
  };
}

// Filter keys kept when the captured FilteredProducts call was NOT the
// flower-eighths one (a store whose menu page opens on another view): the
// store / pricing identity only. Anything that narrows results (search,
// brand, strain, category) is dropped before the unit queries are set.
const DUTCHIE_IDENTITY_KEYS = new Set(["dispensaryId", "pricingType", "Status", "bypassOnlineThresholds", "isKioskMenu", "removeProductsBelowOptionThresholds", "platformType", "useCache"]);

async function readDutchie(ctx: Ctx, fpUrl: string | null, firstPage: DutchieProduct[] | null, generic = false): Promise<MenuCandidate[]> {
  if (!fpUrl) throw new Error("menu never requested FilteredProducts (menu did not load or layout changed)");
  const out: MenuCandidate[] = [];
  ctx.products?.add(mapSafely(firstPage, dutchieProducts));
  if (!generic) for (const p of firstPage || []) { const c = dutchieCandidates(p, "eighth"); if (c) out.push(c); }
  const base = new URL(fpUrl);
  const vars = JSON.parse(base.searchParams.get("variables") || "{}");
  if (!vars.productsFilter) throw new Error("FilteredProducts variables changed shape");
  if (generic) {
    if (!vars.productsFilter.dispensaryId) throw new Error("FilteredProducts call carries no dispensaryId");
    for (const k of Object.keys(vars.productsFilter)) if (!DUTCHIE_IDENTITY_KEYS.has(k)) delete vars.productsFilter[k];
  }
  const ask = async (filter: Record<string, unknown>, page: number): Promise<{ products: DutchieProduct[]; totalPages: number }> => {
    const v = JSON.parse(JSON.stringify(vars));
    Object.assign(v.productsFilter, filter);
    if (filter.option === undefined) delete v.productsFilter.option;
    v.productsFilter.sortBy = "price";
    v.productsFilter.sortDirection = 1;
    v.page = page;
    v.perPage = 100;
    const u = new URL(base.toString());
    u.searchParams.set("variables", JSON.stringify(v));
    const j = (await inPageJson(ctx, u.toString(), { method: "GET", headers: { "content-type": "application/json" } })) as {
      data?: { filteredProducts?: { products?: DutchieProduct[]; queryInfo?: { totalPages?: number } } };
    };
    const fp = j?.data?.filteredProducts;
    if (!fp) throw new Error("FilteredProducts returned no data");
    ctx.products?.add(mapSafely(fp.products, dutchieProducts));
    return { products: fp.products || [], totalPages: fp.queryInfo?.totalPages || 1 };
  };
  if (generic) {
    for (let page = 0; page < 2; page++) {
      const e = await ask({ types: ["Flower"], option: "1/8oz" }, page);
      for (const p of e.products) { const c = dutchieCandidates(p, "eighth"); if (c) out.push(c); }
      if (page + 1 >= e.totalPages) break;
    }
  } else if ((firstPage || []).length >= 100) {
    // The menu sorts by regular price, so a deep sale can sit past the first
    // 100 — read one more page of eighths when there is one.
    const more = await ask({ option: "1/8oz" }, 1);
    for (const p of more.products) { const c = dutchieCandidates(p, "eighth"); if (c) out.push(c); }
  }
  // Some stores (Ascend) list eighths as "3.5g" rather than "1/8oz".
  if (!out.some((c) => c.ref === "eighth")) {
    for (let page = 0; page < 2; page++) {
      const alt = await ask({ types: ["Flower"], option: "3.5g" }, page);
      for (const p of alt.products) { const c = dutchieCandidates(p, "eighth"); if (c) out.push(c); }
      if (page + 1 >= alt.totalPages) break;
    }
  }
  // Carts: vaporizers / cartridges, 1g option, cheapest first, up to 2 pages.
  for (let page = 0; page < 2; page++) {
    const carts = await ask({ types: ["Vaporizers"], subcategories: ["cartridges"], option: "1g" }, page);
    for (const p of carts.products) { const c = dutchieCandidates(p, "cart_1g"); if (c) out.push(c); }
    if (page + 1 >= carts.totalPages) break;
  }
  // Gummies: sorted cheapest first; 100mg packs sit past the 5–50mg singles,
  // so read up to two pages.
  for (let page = 0; page < 2; page++) {
    const g = await ask({ types: ["Edible"], subcategories: ["gummies"], option: undefined }, page);
    for (const p of g.products) { const c = dutchieCandidates(p, "gummies_100mg"); if (c) out.push(c); }
    if (page + 1 >= g.totalPages) break;
  }
  return out;
}

/** Every product on a Dutchie menu: the page's own query with only the store identity kept, every page. */
async function restDutchie(ctx: Ctx, fpUrl: string): Promise<string> {
  const base = new URL(fpUrl);
  const vars = JSON.parse(base.searchParams.get("variables") || "{}");
  if (!vars.productsFilter?.dispensaryId) return "not read: the menu's query names no store id";
  for (const k of Object.keys(vars.productsFilter)) if (!DUTCHIE_IDENTITY_KEYS.has(k)) delete vars.productsFilter[k];
  let page = 0;
  let totalPages = 1;
  try {
    for (; page < totalPages && page < 40; page++) {
      const v = JSON.parse(JSON.stringify(vars));
      v.productsFilter.sortBy = "price";
      v.productsFilter.sortDirection = 1;
      v.page = page;
      v.perPage = 100;
      const u = new URL(base.toString());
      u.searchParams.set("variables", JSON.stringify(v));
      const j = (await inPageJson(ctx, u.toString(), { method: "GET", headers: { "content-type": "application/json" } })) as {
        data?: { filteredProducts?: { products?: DutchieProduct[]; queryInfo?: { totalPages?: number } } };
      };
      const fp = j?.data?.filteredProducts;
      if (!fp) throw new Error("FilteredProducts returned no data");
      ctx.products?.add(mapSafely(fp.products, dutchieProducts));
      totalPages = fp.queryInfo?.totalPages || 1;
    }
  } catch (e) {
    return `read ${page} of ${totalPages} pages of the whole menu (${(e as Error).message.slice(0, 60)})`;
  }
  return `whole menu read (${totalPages} page${totalPages === 1 ? "" : "s"})`;
}

// ---- Sweed -----------------------------------------------------------------

type SweedVariant = {
  id?: number; name?: string; price?: number; promoPrice?: number | null; unitSize?: { value?: number; unitAbbr?: string };
  unitsInPackage?: number; labTests?: { thc?: { value?: number[]; unitAbbr?: string } };
  promos?: Array<{ isConditional?: boolean | null; isBogo?: boolean | null; isActiveBySchedule?: boolean | null; minCartAmount?: number | null }>;
  saleType?: string;
};
type SweedProduct = { id?: number; name?: string; brand?: { name?: string }; category?: { id?: number; name?: string }; subcategory?: { name?: string }; variants?: SweedVariant[] };

function sweedCandidates(p: SweedProduct, ref: RefUnit): MenuCandidate[] {
  const out: MenuCandidate[] = [];
  const sub = String(p.subcategory?.name || "");
  for (const v of p.variants || []) {
    if (v.saleType && !/both|recreational|adult/i.test(v.saleType)) continue;
    const size = v.unitSize?.value;
    const unit = String(v.unitSize?.unitAbbr || "").toUpperCase();
    const pack = v.unitsInPackage ?? 1;
    const thcVals = v.labTests?.thc?.value || [];
    const thcUnit = String(v.labTests?.thc?.unitAbbr || "");
    if (ref === "eighth" && !(unit === "G" && size === 3.5 && pack === 1)) continue;
    if (ref === "cart_1g" && !(unit === "G" && size === 1 && pack === 1 && /cart/i.test(sub))) continue;
    if (ref === "gummies_100mg") {
      if (!/gumm|chew/i.test(sub)) continue;
      const mg = /mg/i.test(thcUnit) && thcVals.length === 1 ? thcVals[0] : null;
      if (mg !== 100 || !/\b100\s?mg\b/i.test(String(v.name || ""))) continue;
    }
    const regular = num(v.price);
    if (regular == null) continue;
    // Promo price only when every promo on the variant is plain and live:
    // no conditional (cart minimum, loyalty, bundle) and no BOGO.
    const plainPromos = (v.promos || []).length > 0 && (v.promos || []).every((x) => !x.isConditional && !x.isBogo && x.isActiveBySchedule !== false && !x.minCartAmount);
    const promo = num(v.promoPrice);
    const thcPct = /%/.test(thcUnit) && thcVals.length ? Math.max(...thcVals) : null;
    out.push({
      ref,
      name: String(p.name || "").trim(),
      brand: p.brand?.name || null,
      category: [p.category?.name, sub].filter(Boolean).join(" / "),
      weight: String(v.name || `${size}${unit.toLowerCase()}`),
      regular,
      sale: plainPromos && promo != null && promo > 0 && promo < regular ? promo : null,
      thc: thcVals.length ? `${thcVals.join("-")}${/%/.test(thcUnit) ? "%" : thcUnit.toLowerCase()}` : null,
      thcPct: ref === "gummies_100mg" ? null : thcPct,
      productId: v.id != null ? String(v.id) : p.id != null ? String(p.id) : null,
    });
  }
  return out;
}

async function readSweed(ctx: Ctx, storeId: string | null, apiBase: string | null): Promise<MenuCandidate[]> {
  if (!storeId || !apiBase) throw new Error("storefront never sent a storeid (menu did not load)");
  const headers = { "content-type": "application/json", storeid: storeId, ssr: "false" };
  const cats = (await inPageJson(ctx, `${apiBase}Products/GetProductCategoryList`, { method: "POST", headers, body: "{}" })) as Array<{ id: number; name?: string; canonicalName?: string }>;
  if (!Array.isArray(cats)) throw new Error("category list changed shape");
  const find = (re: RegExp) => cats.find((c) => re.test(`${c.canonicalName || ""} ${c.name || ""}`))?.id;
  const plan: Array<[RefUnit, number | undefined]> = [
    ["eighth", find(/^flower\b/i)],
    ["cart_1g", find(/\bvape|vapor/i)],
    ["gummies_100mg", find(/\bedible/i)],
  ];
  const out: MenuCandidate[] = [];
  for (const [ref, catId] of plan) {
    if (!catId) throw new Error(`no ${ref} category on this menu`);
    for (let page = 1; page <= 3; page++) {
      const body = JSON.stringify({ filters: { category: [catId] }, page, pageSize: 100, sortingMethodId: 7, searchTerm: "", platformOs: "web", sourcePage: 0 });
      const j = (await inPageJson(ctx, `${apiBase}Products/GetProductList`, { method: "POST", headers, body })) as { list?: SweedProduct[]; total?: number };
      ctx.products?.add(mapSafely(j.list, sweedProducts));
      ctx.seen?.set(`sweed:${catId}:${page}`, j.total || 0);
      for (const p of j.list || []) out.push(...sweedCandidates(p, ref));
      if (!j.list || page * 100 >= (j.total || 0)) break;
    }
  }
  return out;
}

/** Every category on a Sweed menu, every page (pages already read are skipped). */
async function restSweed(ctx: Ctx, storeId: string, apiBase: string): Promise<string> {
  const headers = { "content-type": "application/json", storeid: storeId, ssr: "false" };
  const cats = (await inPageJson(ctx, `${apiBase}Products/GetProductCategoryList`, { method: "POST", headers, body: "{}" })) as Array<{ id: number; name?: string }>;
  if (!Array.isArray(cats)) return "not read: category list changed shape";
  const short: string[] = [];
  let done = 0;
  for (const c of cats) {
    try {
      for (let page = 1; page <= 30; page++) {
        let total = ctx.seen?.get(`sweed:${c.id}:${page}`);
        if (total == null) {
          const body = JSON.stringify({ filters: { category: [c.id] }, page, pageSize: 100, sortingMethodId: 7, searchTerm: "", platformOs: "web", sourcePage: 0 });
          const j = (await inPageJson(ctx, `${apiBase}Products/GetProductList`, { method: "POST", headers, body })) as { list?: SweedProduct[]; total?: number };
          ctx.products?.add(mapSafely(j.list, sweedProducts));
          total = j.total || 0;
          if (!j.list?.length) break;
        }
        if (page * 100 >= total) break;
      }
      done++;
    } catch (e) {
      short.push(`${c.name || c.id}: ${(e as Error).message.slice(0, 50)}`);
    }
  }
  return `${done} of ${cats.length} categories read in full${short.length ? ` · not finished: ${short.join("; ")}` : ""}`;
}

// ---- Joint -----------------------------------------------------------------

type JointVariant = { option?: string; price?: string; specialPrice?: string | null; menuType?: string; appliedSpecials?: Array<{ specialType?: string; discountType?: string }> | null };
type JointSource = { jointId?: string; name?: string; brandName?: string; category?: string; subCategory?: string; potencyThcRangeHigh?: string | null; potencyThcUnit?: string | null; variants?: JointVariant[] };

function jointCandidates(s: JointSource, ref: RefUnit): MenuCandidate[] {
  const out: MenuCandidate[] = [];
  const sub = String(s.subCategory || "");
  for (const v of s.variants || []) {
    if (v.menuType !== "RECREATIONAL") continue;
    const opt = String(v.option || "").trim();
    if (ref === "eighth" && !/^3\.5\s?g$/i.test(opt)) continue;
    if (ref === "cart_1g" && !(/^1(\.0)?\s?g$/i.test(opt) && /510|CART/i.test(sub))) continue;
    if (ref === "gummies_100mg" && !(/^100\s?mg$/i.test(opt) && /GUMM|CHEW/i.test(sub))) continue;
    const regular = num(v.price);
    if (regular == null) continue;
    // Only a plain discount counts as today's price — bundles, BOGO and
    // "buy N" specials need more than one item.
    const specials = v.appliedSpecials || [];
    const plain = specials.length > 0 && specials.every((x) => x.specialType === "DISCOUNT");
    const sp = num(v.specialPrice);
    const thcPct = /%/.test(String(s.potencyThcUnit || "")) ? num(s.potencyThcRangeHigh) : null;
    out.push({
      ref,
      name: String(s.name || "").replace(/\s+/g, " ").trim(),
      brand: s.brandName || null,
      category: [s.category, sub].filter(Boolean).join(" / "),
      weight: opt,
      regular,
      sale: plain && sp != null && sp > 0 && sp < regular ? sp : null,
      thc: ref === "gummies_100mg" ? "100mg" : thcPct != null ? `${thcPct}%` : null,
      thcPct: ref === "gummies_100mg" ? null : thcPct,
      productId: s.jointId || null,
    });
  }
  return out;
}

async function readJoint(ctx: Ctx, businessId: string | null): Promise<MenuCandidate[]> {
  if (!businessId) throw new Error("storefront never searched products (menu did not load)");
  const plan: Array<[RefUnit, string]> = [["eighth", "FLOWER"], ["cart_1g", "VAPORIZERS"], ["gummies_100mg", "EDIBLES"]];
  const out: MenuCandidate[] = [];
  for (const [ref, cat] of plan) {
    const q = {
      size: 300,
      from: 0,
      query: { bool: { filter: [
        { bool: { should: [{ term: { businessId } }] } },
        { bool: { should: [{ term: { menuType: "RECREATIONAL" } }] } },
        { bool: { must_not: [{ term: { isDeleted: true } }] } },
      ] } },
      post_filter: { bool: { must: [{ bool: { should: [{ term: { category: cat } }] } }] } },
    };
    const j = (await inPageJson(ctx, "/wp-json/joint-ecommerce/v1/products/ecommerce-production/_search", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(q),
    })) as { hits?: { hits?: Array<{ _source?: JointSource }> } };
    if (!j?.hits) throw new Error("product search changed shape");
    ctx.products?.add(mapSafely((j.hits.hits || []).map((h) => h._source).filter((x): x is JointSource => !!x), jointProducts));
    for (const h of j.hits.hits || []) if (h._source) out.push(...jointCandidates(h._source, ref));
  }
  return out;
}

/** Every product on a Joint menu: the same search with no category, paged. */
async function restJoint(ctx: Ctx, businessId: string): Promise<string> {
  let read = 0;
  let total: number | null = null;
  try {
    for (let from = 0, i = 0; i < 20; i++, from += 300) {
      const q = {
        size: 300,
        from,
        query: { bool: { filter: [
          { bool: { should: [{ term: { businessId } }] } },
          { bool: { should: [{ term: { menuType: "RECREATIONAL" } }] } },
          { bool: { must_not: [{ term: { isDeleted: true } }] } },
        ] } },
      };
      const j = (await inPageJson(ctx, "/wp-json/joint-ecommerce/v1/products/ecommerce-production/_search", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(q),
      })) as { hits?: { total?: number | { value?: number }; hits?: Array<{ _source?: JointSource }> } };
      if (!j?.hits) throw new Error("product search changed shape");
      const hits = j.hits.hits || [];
      const t = j.hits.total;
      total = typeof t === "number" ? t : typeof t?.value === "number" ? t.value : total;
      ctx.products?.add(mapSafely(hits.map((h) => h._source).filter((x): x is JointSource => !!x), jointProducts));
      read += hits.length;
      if (!hits.length || (total != null && read >= total)) break;
    }
  } catch (e) {
    return `read ${read}${total != null ? ` of ${total}` : ""} products (${(e as Error).message.slice(0, 60)})`;
  }
  return total != null && read < total ? `read ${read} of ${total} products` : `whole menu read (${read} products)`;
}

// ---- LeafBridge (WordPress plugin) ------------------------------------------
//
// The store's own site posts form data to /wp-admin/admin-ajax.php with
// action=wizard_show_products (its nonce and retailer id included) and gets
// Dutchie-shaped products back: variants with option / priceRec /
// specialPriceRec. Shape captured from SHARE Springfield on 2026-12-13. We
// replay the page's own call once per unit, sorted cheapest first.

type LeafBridgeProduct = {
  id?: string; name?: string; category?: string; subcategory?: string; menuTypes?: string[];
  brand?: { name?: string } | null;
  potencyThc?: { unit?: string; range?: number[] } | null;
  variants?: Array<{ option?: string; priceRec?: number | null; specialPriceRec?: number | null; specialConditionIds?: string[]; specialRewardIds?: string[] }>;
};

export function leafbridgeCandidates(p: LeafBridgeProduct, ref: RefUnit): MenuCandidate[] {
  if (p.menuTypes && !p.menuTypes.includes("RECREATIONAL")) return [];
  const sub = String(p.subcategory || "");
  const cat = String(p.category || "");
  const thcRange = p.potencyThc?.range || [];
  const thcUnit = String(p.potencyThc?.unit || "");
  const out: MenuCandidate[] = [];
  for (const v of p.variants || []) {
    const opt = String(v.option || "").trim();
    if (ref === "eighth" && !(/^FLOWER$/i.test(cat) && /^(3\.5\s?g|1\/8\s?oz)$/i.test(opt))) continue;
    if (ref === "cart_1g" && !(/^VAPORIZERS$/i.test(cat) && /CART/i.test(sub) && /^1(\.0)?\s?g$/i.test(opt))) continue;
    if (ref === "gummies_100mg") {
      const mg = /^mg$/i.test(thcUnit) && thcRange.length ? Math.max(...thcRange) : null;
      if (!(/^EDIBLES$/i.test(cat) && /GUMM|CHEW/i.test(`${sub} ${p.name || ""}`) && mg === 100 && (p.variants || []).length === 1)) continue;
    }
    const regular = num(v.priceRec);
    if (regular == null) continue;
    // Only an unconditional special is today's price; rewards and specials
    // with conditions (bundles, "buy N") need more than one item or an account.
    const plain = !(v.specialConditionIds || []).length && !(v.specialRewardIds || []).length;
    const sp = num(v.specialPriceRec);
    const thcPct = /%/.test(thcUnit) && thcRange.length ? Math.max(...thcRange) : null;
    out.push({
      ref,
      name: String(p.name || "").replace(/\s+/g, " ").trim(),
      brand: p.brand?.name || null,
      category: [cat, sub].filter(Boolean).join(" / "),
      weight: ref === "gummies_100mg" ? "100mg" : opt,
      regular,
      sale: plain && sp != null && sp > 0 && sp < regular ? sp : null,
      thc: ref === "gummies_100mg" ? "100mg" : thcPct != null ? `${thcPct}%` : null,
      thcPct: ref === "gummies_100mg" ? null : thcPct,
      productId: p.id || null,
    });
  }
  return out;
}

async function readLeafBridge(ctx: Ctx, postData: string | null): Promise<MenuCandidate[]> {
  if (!postData) throw new Error("the menu never asked for products (wizard_show_products)");
  const base = new URLSearchParams(postData);
  for (const k of [...base.keys()]) if (/^(prod_categories|filter_attributes)\[/.test(k)) base.delete(k);
  const plan: Array<[RefUnit, string]> = [["eighth", "FLOWER"], ["cart_1g", "VAPORIZERS"], ["gummies_100mg", "EDIBLES"]];
  const out: MenuCandidate[] = [];
  for (const [ref, cat] of plan) {
    const q = new URLSearchParams(base);
    // The plugin reads the same filter from both groups; the page sends both.
    for (const g of ["prod_categories", "filter_attributes"]) {
      q.set(`${g}[fetch_prod_count]`, "52");
      q.set(`${g}[categories]`, cat);
      q.set(`${g}[sort_order]`, "PRICE_ASC");
      q.set(`${g}[prod_slider]`, "true");
      q.set(`${g}[today_specials_only]`, "false");
    }
    const j = (await inPageJson(ctx, "/wp-admin/admin-ajax.php", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded; charset=UTF-8" },
      body: q.toString(),
    })) as { success?: boolean; data?: { products_list?: LeafBridgeProduct[] } };
    if (!j?.success || !Array.isArray(j.data?.products_list)) throw new Error("product call changed shape");
    ctx.products?.add(mapSafely(j.data!.products_list!, leafbridgeProducts));
    for (const p of j.data!.products_list!) out.push(...leafbridgeCandidates(p, ref));
  }
  return out;
}

// Dutchie's category values (LeafBridge passes them through). Which ones a
// store uses is read from the answers: an empty or failed category is reported.
const LEAFBRIDGE_ALL = ["FLOWER", "PRE_ROLLS", "VAPORIZERS", "CONCENTRATES", "EDIBLES", "TINCTURES", "TOPICALS", "CBD", "ACCESSORIES"];
const LEAFBRIDGE_ASK = 500;

/** Every category on a LeafBridge menu, asking for up to LEAFBRIDGE_ASK products each. */
async function restLeafBridge(ctx: Ctx, postData: string): Promise<string> {
  const base = new URLSearchParams(postData);
  for (const k of [...base.keys()]) if (/^(prod_categories|filter_attributes)\[/.test(k)) base.delete(k);
  const got: string[] = [];
  const failed: string[] = [];
  for (const cat of LEAFBRIDGE_ALL) {
    try {
      const q = new URLSearchParams(base);
      for (const g of ["prod_categories", "filter_attributes"]) {
        q.set(`${g}[fetch_prod_count]`, String(LEAFBRIDGE_ASK));
        q.set(`${g}[categories]`, cat);
        q.set(`${g}[sort_order]`, "PRICE_ASC");
        q.set(`${g}[prod_slider]`, "true");
        q.set(`${g}[today_specials_only]`, "false");
      }
      const j = (await inPageJson(ctx, "/wp-admin/admin-ajax.php", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded; charset=UTF-8" },
        body: q.toString(),
      })) as { success?: boolean; data?: { products_list?: LeafBridgeProduct[] } };
      if (!j?.success || !Array.isArray(j.data?.products_list)) throw new Error("no product list");
      ctx.products?.add(mapSafely(j.data!.products_list!, leafbridgeProducts));
      got.push(`${cat.toLowerCase()} ${j.data!.products_list!.length}${j.data!.products_list!.length >= LEAFBRIDGE_ASK ? "+" : ""}`);
    } catch (e) {
      failed.push(`${cat.toLowerCase()} (${(e as Error).message.slice(0, 40)})`);
    }
  }
  return `categories: ${got.join(", ") || "none"}${failed.length ? ` · not read: ${failed.join(", ")}` : ""}`;
}

// ---- Cresco (Sunnyside / Cloud9 storefronts) -------------------------------
//
// sunnyside.shop and cloud9dispensaries.shop are Cresco Labs' own ordering
// app. The store's menu page (/menu/<store>/products/flower) picks the store
// and asks the app's own API for the product list:
//   GET https://api.crescolabs.com/p/inventory/op/browse?category=flower&limit=50&offset=…&usage_type=recreational…
// with the store in a `store_id` header next to the app's public client
// headers (ordering_app_id, x-api-key, x-client-version). Those headers are
// read from the page's own request at run time, never hard-coded, and the
// call is replayed from inside the page with only the category and offset
// changed. Shape captured from the three stores' own menus on 2026-12-29
// (tests/fixtures/cresco-browse.synthetic.json).
//
// Each record is one batch of one product at this store: price_rec is the
// shelf price; discounted_price is the price after the one special the app
// applied (applied_special). Only a plain special counts as today's price:
// percent off, dollar off or a set price on ONE item, with no cart minimum,
// no bundle or "buy N", no promo code, audience or loyalty tier, running now,
// and the app's discounted price must be that special's own math.

type CrescoSpecial = {
  id?: number | null; title?: string | null;
  discount_type?: string | null; discount_level?: string | null;
  discount_percent?: number | null; discount_dollar?: number | null; set_price?: number | null;
  minimum_cart_grand_total?: number | null; usage_type?: string | null;
  is_active?: boolean | null; dev_disabled?: boolean | null;
  start_date_utc?: string | null; end_date_utc?: string | null;
  store_ids?: number[] | null; tier_id?: unknown; uses_per_customer?: number | null;
  promo_codes?: unknown[] | null; customer_ids?: unknown[] | null; audience_keys?: unknown[] | null; aiq_audience_ids?: unknown[] | null;
  targets?: Array<{ quantity?: number | null } | null> | null;
};

export type CrescoRecord = {
  id?: number | null; sku_id?: number | null; product_id?: number | null; store_id?: number | null;
  name?: string | null; ecomm_display_name?: string | null; brand?: string | null;
  hidden?: boolean | null; usage_type?: string | null;
  bt_weight?: number | null; bt_potency_thc_total?: number | null; potency_thc_total?: number | null;
  usable_thc?: number | null; usable_total?: number | null;
  price?: number | null; price_rec?: number | null; discounted_price?: number | null;
  remaining_sellable_qty?: number | null; total_remaining_sellable_qty?: number | null;
  applied_special_id?: number | null; applied_special?: CrescoSpecial | null;
  sku?: {
    hidden?: boolean | null;
    product?: {
      name?: string | null; category?: string | null; sub_category?: string | null;
      weight?: string | null; weight_in_g?: number | null;
      usable_thc?: number | null; usable_total?: number | null; usable_cbd?: number | null; cbd_thc_ratio?: string | null;
      brand?: { name?: string | null } | null;
    } | null;
  } | null;
};

/** What we need to replay the menu page's own product call. */
export type CrescoHandle = { url: string; headers: Record<string, string>; storeId: number };

const CRESCO_HOST = /(^|\.)crescolabs\.com$/i;
// The page's own headers we send back: the store and the app's public client
// ids. Nothing else (no cookies; the call is made with credentials omitted).
const CRESCO_KEEP = ["store_id", "ordering_app_id", "x-api-key", "x-client-version", "accept"];

/** The page's own inventory/op/browse request → handle (store and keys from the page, never from code). */
export function parseCrescoBrowseRequest(url: string, headers: Record<string, string>): CrescoHandle | null {
  let u: URL;
  try { u = new URL(url); } catch { return null; }
  if (u.protocol !== "https:" || !CRESCO_HOST.test(u.host) || !/\/p\/inventory\/op\/browse$/.test(u.pathname)) return null;
  const h: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers || {})) h[k.toLowerCase()] = v;
  const storeId = Number(h["store_id"]);
  if (!Number.isInteger(storeId) || storeId <= 0) return null;
  const keep: Record<string, string> = {};
  for (const k of CRESCO_KEEP) if (h[k]) keep[k] = h[k];
  return { url: u.toString(), headers: keep, storeId };
}

/** One browse answer → its records and the menu's total. */
export function crescoBrowseRecords(j: unknown): { records: CrescoRecord[]; total: number | null } {
  const data = (j as { data?: unknown } | null)?.data;
  if (!Array.isArray(data)) throw new Error("Cresco browse answer changed shape (no data[])");
  return { records: data as CrescoRecord[], total: num((j as { total_rows?: unknown }).total_rows) };
}

const CRESCO_PLAIN = new Set(["percent_off", "dollar_off", "set_price"]);

/** The record's sale price when its applied special is plain and its numbers agree; else null. */
export function crescoSalePrice(r: CrescoRecord, regular: number, storeId: number, now = Date.now()): number | null {
  const s = r.applied_special;
  const dp = num(r.discounted_price);
  if (!s || dp == null || !(dp > 0 && dp < regular)) return null;
  if (r.applied_special_id != null && s.id != null && Number(r.applied_special_id) !== Number(s.id)) return null;
  if (!CRESCO_PLAIN.has(String(s.discount_type || ""))) return null; // bundles, "buy N", tiers
  if (s.discount_level && s.discount_level !== "inventory") return null; // cart-level specials
  if (num(s.minimum_cart_grand_total)) return null;
  if (s.usage_type && !/rec|adult/i.test(s.usage_type)) return null;
  if (s.is_active === false || s.dev_disabled) return null;
  if (s.tier_id != null || num(s.uses_per_customer)) return null; // loyalty tier, first-time / once-per-customer
  for (const k of ["promo_codes", "customer_ids", "audience_keys", "aiq_audience_ids"] as const) {
    const v = s[k];
    if (Array.isArray(v) && v.length) return null;
  }
  if ((s.targets || []).some((t) => t?.quantity != null && t.quantity > 1)) return null;
  if (Array.isArray(s.store_ids) && s.store_ids.length && !s.store_ids.map(Number).includes(storeId)) return null;
  const from = Date.parse(s.start_date_utc || "");
  const to = Date.parse(s.end_date_utc || "");
  if ((Number.isFinite(from) && now < from) || (Number.isFinite(to) && now > to)) return null;
  const pct = num(s.discount_percent);
  const off = num(s.discount_dollar);
  const want = s.discount_type === "percent_off" ? (pct != null ? regular * (1 - pct / 100) : null)
    : s.discount_type === "dollar_off" ? (off != null ? regular - off : null)
    : num(s.set_price);
  if (want == null || Math.abs(want - dp) > 0.011) return null;
  return dp;
}

/** One Cresco inventory record → candidates for one reference unit (0 or 1). */
export function crescoCandidates(r: CrescoRecord, ref: RefUnit, storeId: number, now = Date.now()): MenuCandidate[] {
  if (Number(r.store_id) !== storeId) return [];
  if (r.hidden || r.sku?.hidden) return [];
  if (r.usage_type && !/rec|adult|both/i.test(r.usage_type)) return [];
  if (num(r.total_remaining_sellable_qty ?? r.remaining_sellable_qty) === 0) return [];
  const p = r.sku?.product || {};
  const cat = clean(p.category).toLowerCase();
  const sub = clean(p.sub_category).toLowerCase();
  const name = clean(r.ecomm_display_name) || clean(r.name) || clean(p.name);
  const full = `${clean(r.name)} ${clean(p.name)}`;
  const grams = num(p.weight_in_g) ?? num(r.bt_weight);
  const weight = clean(p.weight);
  if (ref === "eighth") {
    if (cat !== "flower" || /pre.?roll/.test(sub)) return [];
    if (!(grams === 3.5 || /^3\.5\s?g$/i.test(weight))) return [];
  } else if (ref === "cart_1g") {
    if (cat !== "vapes" || !/cart/.test(sub) || /dispos|all.?in.?one|\baio\b|pod/.test(sub)) return [];
    if (!(grams === 1 || /^1(?:\.0)?\s?g$/i.test(weight))) return [];
  } else {
    if (cat !== "edibles" || !/gumm|chew/i.test(`${sub} ${name}`)) return [];
    const mg = num(r.usable_thc) ?? num(p.usable_thc);
    const total = num(r.usable_total) ?? num(p.usable_total);
    if (mg !== 100) return [];
    // THC only: the app lists any CBD / CBN / CBG in usable_total or a ratio.
    if (p.cbd_thc_ratio || num(p.usable_cbd) || (total != null && total !== mg)) return [];
    // "10mg x 10" style names are fine only when every mg number says 100.
    if ([...`${full} ${name}`.matchAll(/\b(\d+(?:\.\d+)?)\s?mg\b/gi)].some((m) => Number(m[1]) !== 100)) return [];
  }
  const regular = num(r.price_rec) ?? num(r.price);
  if (regular == null) return [];
  const thcPct = ref === "gummies_100mg" ? null : num(r.bt_potency_thc_total) ?? num(r.potency_thc_total);
  return [{
    ref,
    name,
    brand: clean(r.brand) || clean(p.brand?.name) || null,
    category: [cat, sub].filter(Boolean).join(" / "),
    weight: ref === "gummies_100mg" ? "100mg" : weight || `${grams}g`,
    regular,
    sale: crescoSalePrice(r, regular, storeId, now),
    thc: ref === "gummies_100mg" ? "100mg" : thcPct != null ? `${thcPct}%` : null,
    thcPct,
    productId: r.sku_id != null ? String(r.sku_id) : r.product_id != null ? String(r.product_id) : r.id != null ? String(r.id) : null,
  }];
}

const CRESCO_PLAN: Array<[RefUnit, string]> = [["eighth", "flower"], ["cart_1g", "vapes"], ["gummies_100mg", "edibles"]];

async function readCresco(ctx: Ctx, h: CrescoHandle): Promise<{ raw: MenuCandidate[]; missing: string[] }> {
  const raw: MenuCandidate[] = [];
  const missing: string[] = [];
  const base = new URL(h.url);
  const limit = Math.min(100, Math.max(10, Number(base.searchParams.get("limit")) || 50));
  for (const [ref, category] of CRESCO_PLAN) {
    // One category failing keeps what the others read.
    try {
      let read = 0;
      let total: number | null = null;
      for (let page = 0; page < 12; page++) {
        const u = new URL(base.toString());
        u.searchParams.set("category", category);
        u.searchParams.set("limit", String(limit));
        if (page) u.searchParams.set("offset", String(page * limit));
        else u.searchParams.delete("offset");
        const j = await inPageJson(ctx, u.toString(), { method: "GET", headers: h.headers, credentials: "omit" });
        const b = crescoBrowseRecords(j);
        ctx.products?.add(mapSafely(b.records, crescoProducts));
        total = b.total ?? total;
        read += b.records.length;
        for (const r of b.records) raw.push(...crescoCandidates(r, ref, h.storeId));
        if (b.records.length < limit || (total != null && read >= total)) break;
      }
      if (total != null && read < total) missing.push(`${category}: read ${read} of ${total} products`);
    } catch (e) {
      missing.push(`${category}: ${(e as Error).message.slice(0, 80)}`);
    }
  }
  return { raw, missing };
}

// The app's other category values. Which ones a store uses is read from the
// answers: a category that returns nothing is reported, never assumed.
const CRESCO_OTHER = ["pre-rolls", "concentrates", "tinctures", "topicals", "accessories", "beverages", "capsules"];

/** The category values the store's own menu links to (/menu/<store>/products/<category>). */
async function crescoMenuCategories(page: Page): Promise<string[]> {
  const hrefs = await Promise.race([
    page.evaluate(() => Array.from(document.querySelectorAll("a[href]")).map((a) => (a as HTMLAnchorElement).href)).catch(() => [] as string[]),
    new Promise<string[]>((r) => setTimeout(() => r([]), 5000)),
  ]);
  const cats = new Set<string>();
  for (const h of hrefs) {
    const m = h.match(/\/menu\/[^/?#]+\/products\/([a-z0-9_-]{2,40})(?:[/?#]|$)/i);
    if (m) cats.add(m[1].toLowerCase());
  }
  return [...cats];
}

/** The rest of a Cresco menu: the other categories, every page. */
async function restCresco(ctx: Ctx, h: CrescoHandle): Promise<string> {
  const base = new URL(h.url);
  const limit = Math.min(100, Math.max(10, Number(base.searchParams.get("limit")) || 50));
  const got: string[] = [];
  const short: string[] = [];
  // The store's own category links when the page has them; else the app's known values.
  const linked = (await crescoMenuCategories(ctx.page)).filter((c) => !CRESCO_PLAN.some(([, k]) => k === c));
  const from = linked.length ? "the store's menu links" : "the app's known category names";
  for (const category of linked.length ? linked : CRESCO_OTHER) {
    let read = 0;
    let total: number | null = null;
    try {
      for (let page = 0; page < 20; page++) {
        const u = new URL(base.toString());
        u.searchParams.set("category", category);
        u.searchParams.set("limit", String(limit));
        if (page) u.searchParams.set("offset", String(page * limit));
        else u.searchParams.delete("offset");
        const b = crescoBrowseRecords(await inPageJson(ctx, u.toString(), { method: "GET", headers: h.headers, credentials: "omit" }));
        ctx.products?.add(mapSafely(b.records, crescoProducts));
        total = b.total ?? total;
        read += b.records.length;
        if (b.records.length < limit || (total != null && read >= total)) break;
      }
      if (read) got.push(`${category} ${read}${total != null && read < total ? ` of ${total}` : ""}`);
    } catch (e) {
      short.push(`${category} (${(e as Error).message.slice(0, 40)})`);
    }
  }
  return `other categories (from ${from}): ${got.join(", ") || "none returned products"}${short.length ? ` · not read: ${short.join(", ")}` : ""}`;
}

// ---- Jane (iHeartJane) via Algolia ------------------------------------------
//
// Record shape: the Jane product record, as captured from nuEra East Peoria's
// menu on 2026-07-09 (reference-data/captures-jul09/jane-1517-flower.json;
// tests/fixtures/jane-algolia-1517-flower.json). Prices live in one field per
// weight (price_eighth_ounce, price_gram, price_each …); a plain product
// special adds special_price_<weight> {price, discount_price, special_id} and
// discounted_price_<weight>. Bundle / cart-total / brand specials (which need
// more than one item or a signed-in segment) are ignored.

export type JaneRecord = {
  objectID?: number | string;
  product_id?: number;
  store_id?: number;
  name?: string;
  brand?: string | null;
  kind?: string;
  kind_subtype?: string | null;
  root_subtype?: string | null;
  custom_product_subtype?: string | null;
  available_weights?: string[];
  store_types?: string[];
  amount?: string | null;
  net_weight_grams?: number | null;
  percent_thc?: number | null;
  inventory_potencies?: Array<{ price_id?: string; thc_potency?: number | null }>;
  applicable_special_ids?: number[];
  [field: string]: unknown;
};

const JANE_WEIGHT_KEY: Record<string, string> = {
  "half gram": "half_gram", gram: "gram", "two gram": "two_gram", "eighth ounce": "eighth_ounce",
  "quarter ounce": "quarter_ounce", "half ounce": "half_ounce", ounce: "ounce", each: "each",
};

function janePrice(r: JaneRecord, key: string): { regular: number; sale: number | null } | null {
  const regular = num(r[`price_${key}`]);
  if (regular == null) return null;
  let sale: number | null = null;
  const sp = r[`special_price_${key}`] as { price?: unknown; discount_price?: unknown; special_id?: unknown } | undefined;
  if (sp && typeof sp === "object") {
    const base = num(sp.price);
    const dp = num(sp.discount_price);
    const shown = num(r[`discounted_price_${key}`]);
    const ids = r.applicable_special_ids || [];
    const idOk = sp.special_id == null || ids.includes(Number(sp.special_id));
    // Every number has to agree: the special's base is today's shelf price,
    // and the menu shows the same discounted price.
    if (dp != null && base != null && Math.abs(base - regular) < 0.01 && idOk && (shown == null || Math.abs(shown - dp) < 0.01) && dp > 0 && dp < regular) sale = dp;
  }
  return { regular, sale };
}

const clean = (x: unknown) => String(x ?? "").replace(/[\u2122\u00ae]/g, "").replace(/\s+/g, " ").trim();

/** One Jane record → candidates for one reference unit (0 or 1). */
export function janeCandidates(r: JaneRecord, ref: RefUnit): MenuCandidate[] {
  if (r.store_types?.length && !r.store_types.some((t) => /rec|adult/i.test(t))) return [];
  const kind = clean(r.kind).toLowerCase();
  const sub = [r.kind_subtype, r.root_subtype, r.custom_product_subtype].map(clean).filter(Boolean).join(" / ");
  const name = clean(r.name);
  const weights = (r.available_weights || []).map((w) => String(w).toLowerCase());
  const amount = clean(r.amount);
  const netG = num(r.net_weight_grams);
  // Sold by the unit: "each" is its only weight — or (Jane Bloom / dmerch
  // records, 2026-11-10) no weights listed at all and a price_each.
  const eachOnly = (weights.length === 1 && weights[0] === "each") || (weights.length === 0 && num(r.price_each) != null);
  let label: string | null = null;
  if (ref === "eighth") {
    if (kind !== "flower") return [];
    if (weights.includes("eighth ounce")) label = "eighth ounce";
    else if (eachOnly && (netG === 3.5 || /^3\.5\s?g$/i.test(amount))) label = "each";
  } else if (ref === "cart_1g") {
    if (kind !== "vape" || !/cart/i.test(sub)) return [];
    if (weights.includes("gram")) label = "gram";
    else if (eachOnly && (netG === 1 || /^1(?:\.0)?\s?g$/i.test(amount))) label = "each";
  } else {
    if (kind !== "edible" || !/gumm|chew/i.test(`${sub} ${name}`) || !eachOnly) return [];
    // 100mg in total: the listed amount says so, and nothing in the name
    // says otherwise ("10 x 10mg" names that also say 100mg are dropped).
    const inName = [...name.matchAll(/\b(\d+(?:\.\d+)?)\s?mg\b/gi)].map((m) => Number(m[1]));
    const am = amount.match(/^(\d+(?:\.\d+)?)\s?mg$/i);
    if (am ? Number(am[1]) !== 100 || inName.some((n) => n !== 100) : !(inName.length && inName.every((n) => n === 100))) return [];
    label = "each";
  }
  if (!label) return [];
  const key = JANE_WEIGHT_KEY[label];
  const price = janePrice(r, key);
  if (!price) return [];
  const pot = (r.inventory_potencies || []).find((x) => x.price_id === key)?.thc_potency;
  const thcPct = ref === "gummies_100mg" ? null : num(pot) ?? num(r.percent_thc);
  return [{
    ref,
    name,
    brand: clean(r.brand) || null,
    category: [kind, sub].filter(Boolean).join(" / "),
    weight: ref === "gummies_100mg" ? "100mg" : label === "each" ? amount || `${netG}g` : label,
    regular: price.regular,
    sale: price.sale,
    thc: ref === "gummies_100mg" ? "100mg" : thcPct != null ? `${thcPct}%` : null,
    thcPct,
    productId: r.product_id != null ? String(r.product_id) : r.objectID != null ? String(r.objectID) : null,
  }];
}

/** Algolia hits → candidates, keeping only records of the store we asked for. */
export function janeHitsToCandidates(hits: JaneRecord[], storeId: number, ref: RefUnit): MenuCandidate[] {
  return hits.filter((h) => Number(h.store_id) === storeId).flatMap((h) => janeCandidates(h, ref));
}

/** What we need to replay the menu page's own Algolia product search. */
export type AlgoliaHandle = {
  host: string;
  appId: string;
  apiKey: string;
  indexName: string;
  storeIds: number[];
  storeClause: string | null; // the page's own store filter, e.g. "store_id:1517"
  via: "network" | "config";
};

const ALGOLIA_HOST = /(^|\.)(algolia\.net|algolianet\.com|algolia\.io)$/i;
const STORE_CLAUSE = /\bstore_id\s*(?::|=)\s*"?(\d+)"?/g;

/**
 * Read the Algolia app id, public search key, product index and store filter
 * from one request the menu page made. Returns null for anything that is not
 * an Algolia product query with a key (the key must come from the page — it
 * rotates).
 */
export function parseAlgoliaRequest(url: string, headers: Record<string, string>, postData: string | null): AlgoliaHandle | null {
  let u: URL;
  try { u = new URL(url); } catch { return null; }
  if (!ALGOLIA_HOST.test(u.host) || !u.pathname.startsWith("/1/indexes/")) return null;
  const h: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers || {})) h[k.toLowerCase()] = v;
  const apiKey = u.searchParams.get("x-algolia-api-key") || h["x-algolia-api-key"];
  const appId = u.searchParams.get("x-algolia-application-id") || h["x-algolia-application-id"] || u.host.match(/^([a-z0-9]{6,12})(?:-dsn|-\d)?\./i)?.[1]?.toUpperCase();
  if (!apiKey || !appId) return null;
  const queries: Array<{ index: string; filters: string[] }> = [];
  const pathIndex = decodeURIComponent(u.pathname.split("/")[3] || "");
  const fromParams = (params: unknown, extra: Record<string, unknown>) => {
    const f: string[] = [];
    if (typeof params === "string") {
      const sp = new URLSearchParams(params);
      for (const k of ["filters", "facetFilters", "numericFilters"]) { const v = sp.get(k); if (v) f.push(v); }
    }
    for (const k of ["filters", "facetFilters", "numericFilters"]) if (extra[k] != null) f.push(typeof extra[k] === "string" ? (extra[k] as string) : JSON.stringify(extra[k]));
    return f;
  };
  let body: Record<string, unknown> | null = null;
  try { body = postData ? JSON.parse(postData) : null; } catch { body = null; }
  if (body && Array.isArray(body.requests)) {
    for (const r of body.requests as Array<Record<string, unknown>>) queries.push({ index: String(r.indexName || pathIndex), filters: fromParams(r.params, r) });
  } else {
    queries.push({ index: pathIndex, filters: body ? fromParams(body.params, body) : [] });
  }
  // "menu-products-production" — a products index ("stores-production" is not).
  const product = queries.filter((q) => q.index && q.index !== "*" && /(?:^|[-_.])products?(?:[-_.]|$)/i.test(q.index));
  if (!product.length) return null;
  const storeIds = new Set<number>();
  let storeClause: string | null = null;
  for (const q of product) for (const f of q.filters) for (const m of f.matchAll(STORE_CLAUSE)) {
    storeIds.add(Number(m[1]));
    storeClause ??= m[0].replace(/"/g, "");
  }
  return { host: u.host, appId, apiKey, indexName: product[0].index, storeIds: [...storeIds], storeClause, via: "network" };
}

/** Fallback: the page's own config (inline scripts, __NEXT_DATA__, env blobs). */
export function findAlgoliaConfig(text: string): { appId: string; apiKey: string; indexName: string | null } | null {
  const q = `\\\\?["']`; // a quote, possibly JSON-escaped inside a script string
  const key = text.match(new RegExp(`algolia[\\w-]*?(?:search[_-]?)?(?:api)?[_-]?key${q}?\\s*[:=]\\s*${q}([A-Za-z0-9=+/_-]{20,400})${q}`, "i"))?.[1];
  const app = text.match(new RegExp(`algolia[\\w-]*?app(?:lication)?[_-]?id${q}?\\s*[:=]\\s*${q}([A-Za-z0-9]{8,12})${q}`, "i"))?.[1];
  if (!key || !app) return null;
  const index = text.match(new RegExp(`${q}(menu-products-[a-z0-9-]+)${q}`, "i"))?.[1] || null;
  return { appId: app.toUpperCase(), apiKey: key, indexName: index };
}

async function readJane(ctx: Ctx, h: AlgoliaHandle, storeId: number): Promise<MenuCandidate[]> {
  const clause = h.storeClause && new RegExp(`\\b${storeId}\\b`).test(h.storeClause) ? h.storeClause : `store_id:${storeId}`;
  // Key and app id in the query string (as Algolia's own browser client does),
  // so the call needs no CORS preflight; no cookies go to Algolia.
  const url = `https://${h.host}/1/indexes/*/queries?x-algolia-api-key=${encodeURIComponent(h.apiKey)}&x-algolia-application-id=${encodeURIComponent(h.appId)}`;
  const plan: Array<[RefUnit, string]> = [["eighth", "flower"], ["cart_1g", "vape"], ["gummies_100mg", "edible"]];
  const out: MenuCandidate[] = [];
  for (const [ref, kind] of plan) {
    for (let page = 0; page < 3; page++) {
      const params = new URLSearchParams({ query: "", filters: `${clause} AND (kind:"${kind}" OR root_types:"${kind}")`, hitsPerPage: "1000", page: String(page) }).toString();
      const j = (await inPageJson(ctx, url, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: JSON.stringify({ requests: [{ indexName: h.indexName, params }] }),
        credentials: "omit",
      })) as { results?: Array<{ hits?: JaneRecord[]; nbPages?: number }> };
      const r0 = j?.results?.[0];
      if (!r0 || !Array.isArray(r0.hits)) throw new Error("Algolia answer changed shape (no results[0].hits)");
      ctx.products?.add(mapSafely(r0.hits.filter((x) => Number(x.store_id) === storeId), janeProducts));
      out.push(...janeHitsToCandidates(r0.hits, storeId, ref));
      if (page + 1 >= (r0.nbPages || 1)) break;
    }
  }
  return out;
}

/** Every product in the store's Algolia index: the store clause alone, every page. */
async function restAlgolia(ctx: Ctx, h: AlgoliaHandle, storeId: number): Promise<string> {
  const clause = h.storeClause && new RegExp(`\\b${storeId}\\b`).test(h.storeClause) ? h.storeClause : `store_id:${storeId}`;
  const url = `https://${h.host}/1/indexes/*/queries?x-algolia-api-key=${encodeURIComponent(h.apiKey)}&x-algolia-application-id=${encodeURIComponent(h.appId)}`;
  let page = 0;
  let pages = 1;
  try {
    for (; page < pages && page < 10; page++) {
      const params = new URLSearchParams({ query: "", filters: clause, hitsPerPage: "1000", page: String(page) }).toString();
      const j = (await inPageJson(ctx, url, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: JSON.stringify({ requests: [{ indexName: h.indexName, params }] }),
        credentials: "omit",
      })) as { results?: Array<{ hits?: JaneRecord[]; nbPages?: number }> };
      const r0 = j?.results?.[0];
      if (!r0 || !Array.isArray(r0.hits)) throw new Error("Algolia answer changed shape");
      ctx.products?.add(mapSafely(r0.hits.filter((x) => Number(x.store_id) === storeId), janeProducts));
      pages = r0.nbPages || 1;
    }
  } catch (e) {
    return `read ${page} of ${pages} pages of the whole menu (${(e as Error).message.slice(0, 60)})`;
  }
  return `whole menu read (${pages} page${pages === 1 ? "" : "s"})`;
}

// ---- Jane without Algolia (2026-11-10) ---------------------------------------
//
// Jane stopped making Algolia calls from the browser. Two shapes now, both
// carrying the same Jane product record (JaneRecord) as before:
//
//   Bloom    nuera (…/shop/store/<id>/…): a React Router app on the store's own
//            domain. Each category route's loader data holds
//            `recommendedSortResults`, a JSON string with `products[].attributes`
//            (= JaneRecord) and `totalProducts`. `?currentPage=N` is the page's
//            own "load more": it returns the first 15 + 60·(N−1) products.
//            Read by navigating the page's own router to each category, so the
//            data calls are the store domain's own `<category>.data` requests.
//   dmerch   High Haven / Beyond Hello frameless embed: the page POSTs a product
//            search to dmerch.iheartjane.com/v2/smart (public jdm_api_key in the
//            URL, store_ids in the body). Replayed with only the category filter
//            and page size changed; `products[].search_attributes` = JaneRecord.

/** What we need to replay the embed's own dmerch product search. */
export type JaneSmartHandle = { url: string; body: Record<string, unknown>; storeIds: number[] };

const DMERCH_HOST = /(^|\.)dmerch\.iheartjane\.com$/i;

/** The page's own dmerch /v2/smart request → handle (key and store from the page, never from code). */
export function parseJaneSmartRequest(url: string, postData: string | null): JaneSmartHandle | null {
  let u: URL;
  try { u = new URL(url); } catch { return null; }
  if (!DMERCH_HOST.test(u.host) || u.pathname !== "/v2/smart" || !u.searchParams.get("jdm_api_key")) return null;
  let body: Record<string, unknown>;
  try { body = JSON.parse(postData || ""); } catch { return null; }
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const ids = Array.isArray(body.store_ids) ? body.store_ids : body.store_id != null ? [body.store_id] : [];
  const storeIds = [...new Set(ids.map(Number).filter((n) => Number.isInteger(n) && n > 0))];
  if (!storeIds.length) return null;
  return { url: u.toString(), body, storeIds };
}

/** dmerch /v2/smart answer → Jane records (each keeps its store id). */
export function janeSmartToRecords(j: unknown): JaneRecord[] {
  const products = (j as { products?: unknown })?.products;
  if (!Array.isArray(products)) throw new Error("Jane dmerch answer changed shape (no products[])");
  const out: JaneRecord[] = [];
  for (const p of products as Array<{ search_attributes?: JaneRecord | null; store_id?: number }>) {
    const sa = p?.search_attributes;
    if (!sa || typeof sa !== "object") continue;
    out.push({ ...sa, store_id: sa.store_id ?? p.store_id });
  }
  return out;
}

/** A Bloom category route's `recommendedSortResults` string → Jane records + the menu's total. */
export function bloomResultsToRecords(s: unknown): { records: JaneRecord[]; total: number | null } {
  if (typeof s !== "string") throw new Error("Jane Bloom: category page has no recommendedSortResults");
  const j = JSON.parse(s) as { products?: Array<{ attributes?: JaneRecord | null }>; totalProducts?: number };
  if (!Array.isArray(j?.products)) throw new Error("Jane Bloom: recommendedSortResults changed shape (no products[])");
  const records = j.products.map((p) => p?.attributes).filter((a): a is JaneRecord => !!a && typeof a === "object");
  return { records, total: typeof j.totalProducts === "number" ? j.totalProducts : null };
}

const JANE_PLAN: Array<[RefUnit, string]> = [["eighth", "flower"], ["cart_1g", "vape"], ["gummies_100mg", "edible"]];

/** Object ids the /v2/smart answer listed without their record (the rest of the "load more" pages). */
export function janeSmartMissingIds(j: unknown): string[] {
  const products = (j as { products?: Array<{ object_id?: unknown; search_attributes?: unknown }> })?.products || [];
  return products.filter((p) => !p?.search_attributes && p?.object_id != null).map((p) => String(p.object_id));
}

async function readJaneDmerch(ctx: Ctx, h: JaneSmartHandle, storeId: number): Promise<{ raw: MenuCandidate[]; missing: string[] }> {
  const raw: MenuCandidate[] = [];
  const missing: string[] = [];
  // The embed's own "load more" call: same host and query string, /v2/smartpage.
  const pageUrl = h.url.replace(/\/v2\/smart\?/, "/v2/smartpage?");
  const post = (url: string, body: unknown) =>
    inPageJson(ctx, url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), credentials: "omit" });
  for (const [ref, kind] of JANE_PLAN) {
    // The page's own search, with only the category and page size changed.
    // It lists every matching product but returns the record for the first
    // 60 only; the rest come from smartpage, 60 object ids at a time.
    const j = await post(h.url, { ...h.body, store_ids: [storeId], search_filter: `root_types:"${kind}"`, search_query: "", max_products: 1000, page_size: 1000, disable_ads: true });
    const records = janeSmartToRecords(j);
    const rest = janeSmartMissingIds(j);
    let i = 0;
    for (; i < rest.length && i < 600 && left(ctx) > 5000; i += 60) {
      const pj = await post(pageUrl, { app_mode: h.body.app_mode, jane_device_id: h.body.jane_device_id, object_ids: rest.slice(i, i + 60), search_attributes: ["*"] });
      records.push(...janeSmartToRecords(pj));
    }
    if (i < rest.length) missing.push(`${kind}: read ${records.length} of ${records.length + rest.length - i} products`);
    ctx.products?.add(mapSafely(records.filter((x) => Number(x.store_id) === storeId), janeProducts));
    raw.push(...janeHitsToCandidates(records, storeId, ref));
  }
  return { raw, missing };
}

/** Is this page a Jane Bloom menu (React Router app with a store id in its URL)? */
async function bloomStoreId(page: Page): Promise<number | null> {
  const id = Number(new URL(page.url()).pathname.match(/\/store\/(\d+)(?:\/|$)/)?.[1]) || null;
  if (!id) return null;
  const isBloom = await Promise.race([
    page.evaluate(() => {
      const w = window as unknown as { __reactRouterDataRouter?: { navigate?: unknown }; __BLOOM_CLIENT_ENV__?: unknown };
      return typeof w.__reactRouterDataRouter?.navigate === "function" && w.__BLOOM_CLIENT_ENV__ != null;
    }).catch(() => false),
    new Promise<boolean>((r) => setTimeout(() => r(false), 5000)),
  ]);
  return isBloom ? id : null;
}

/** One Bloom category route's products, read through the page's own router (its `<category>.data` call). */
async function bloomCategory(
  ctx: Ctx, storeId: number, kind: string, currentPage: number, isAllowed: (url: string) => Promise<boolean>
): Promise<{ records: JaneRecord[]; total: number | null }> {
  const { page } = ctx;
  const origin = new URL(page.url()).origin;
  if (left(ctx) < 5000) throw new Error("store menu budget used up");
  const bloomBase = await page.evaluate(() => (window as unknown as { __reactRouterDataRouter?: { basename?: string } }).__reactRouterDataRouter?.basename || "");
  if (!(await isAllowed(`${origin}${bloomBase.replace(/\/+$/, "")}/store/${storeId}/${kind}.data`))) throw new Error("robots.txt disallows the menu data path");
  ctx.calls.n++;
  const ms = Math.max(2000, Math.min(25_000, left(ctx) - 2000));
  const got = await Promise.race([
    page.evaluate(
      async ([path, k, t]) => {
        // (No named helper functions in here: tsx wraps them in __name().)
        const router = (window as unknown as { __reactRouterDataRouter: { navigate: (to: string) => Promise<void>; state: { navigation: { state: string }; loaderData: Record<string, Record<string, unknown> | null> } } }).__reactRouterDataRouter;
        await router.navigate(path as string);
        const until = Date.now() + (t as number);
        while (router.state.navigation.state !== "idle" && Date.now() < until) await new Promise((r) => setTimeout(r, 200));
        for (const [id, d] of Object.entries(router.state.loaderData || {})) {
          if (new RegExp(`\\.${k}\\._index$`).test(id) && d && typeof d.recommendedSortResults === "string") return { route: id, s: d.recommendedSortResults as string };
        }
        return { route: null, s: null };
      },
      [`/store/${storeId}/${kind}?currentPage=${currentPage}`, kind, ms] as const
    ),
    new Promise<never>((_, rej) => setTimeout(() => rej(new Error(`category page timeout ${ms}ms`)), ms + 2000)),
  ]);
  if (new URL(page.url()).pathname.match(/\/store\/(\d+)\//)?.[1] !== String(storeId)) throw new Error(`menu switched store (${page.url()})`);
  return bloomResultsToRecords(got.s);
}

/** A Bloom category in full: 15 + 60·19 = 1155 products first, a second, bigger read if the menu is longer. */
async function bloomCategoryAll(
  ctx: Ctx, storeId: number, kind: string, isAllowed: (url: string) => Promise<boolean>
): Promise<{ records: JaneRecord[]; total: number | null }> {
  let currentPage = 20;
  for (let attempt = 0; ; attempt++) {
    const r = await bloomCategory(ctx, storeId, kind, currentPage, isAllowed);
    if (attempt === 0 && r.total != null && r.records.length < r.total) {
      currentPage = Math.min(60, 1 + Math.ceil((r.total - 15) / 60));
      if (currentPage > 20) continue;
    }
    ctx.products?.add(mapSafely(r.records.filter((x) => Number(x.store_id) === storeId), janeProducts));
    return r;
  }
}

async function readJaneBloom(ctx: Ctx, storeId: number, isAllowed: (url: string) => Promise<boolean>): Promise<{ raw: MenuCandidate[]; missing: string[] }> {
  const raw: MenuCandidate[] = [];
  const missing: string[] = [];
  for (const [ref, kind] of JANE_PLAN) {
    try {
      const { records, total } = await bloomCategoryAll(ctx, storeId, kind, isAllowed);
      raw.push(...janeHitsToCandidates(records, storeId, ref));
      if (total != null && records.length < total) missing.push(`${kind}: read ${records.length} of ${total} products`);
    } catch (e) {
      missing.push(`${kind}: ${(e as Error).message.slice(0, 80)}`);
    }
  }
  return { raw, missing };
}

// Jane's other product kinds. Which ones a store has is read from its answers:
// a kind it doesn't carry is reported, never assumed.
const JANE_OTHER = ["pre-roll", "extract", "tincture", "topical", "gear", "merch"];

function kindNote(got: string[], short: string[]): string {
  return `other kinds: ${got.join(", ") || "none returned products"}${short.length ? ` · not read: ${short.join(", ")}` : ""}`;
}

/** The rest of a Bloom menu: Jane's other kinds, each in full. */
async function restBloom(ctx: Ctx, storeId: number, isAllowed: (url: string) => Promise<boolean>): Promise<string> {
  const got: string[] = [];
  const short: string[] = [];
  for (const kind of JANE_OTHER) {
    try {
      const { records, total } = await bloomCategoryAll(ctx, storeId, kind, isAllowed);
      got.push(`${kind} ${records.length}${total != null && records.length < total ? ` of ${total}` : ""}`);
    } catch (e) {
      short.push(`${kind} (${(e as Error).message.slice(0, 40)})`);
    }
  }
  return kindNote(got, short);
}

/** The rest of a dmerch menu: Jane's other kinds, and the reference kinds past the first 660 products. */
async function restDmerch(ctx: Ctx, h: JaneSmartHandle, storeId: number): Promise<string> {
  const pageUrl = h.url.replace(/\/v2\/smart\?/, "/v2/smartpage?");
  const post = (url: string, body: unknown) =>
    inPageJson(ctx, url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), credentials: "omit" });
  const got: string[] = [];
  const short: string[] = [];
  const kinds: Array<[string, number]> = [...JANE_OTHER.map((k) => [k, 0] as [string, number]), ...JANE_PLAN.map(([, k]) => [k, 600] as [string, number])];
  for (const [kind, from] of kinds) {
    try {
      const j = await post(h.url, { ...h.body, store_ids: [storeId], search_filter: `root_types:"${kind}"`, search_query: "", max_products: 1000, page_size: 1000, disable_ads: true });
      const records = from ? [] : janeSmartToRecords(j);
      const rest = janeSmartMissingIds(j);
      if (from && rest.length <= from) continue; // that kind was read in full already
      let i = from;
      for (; i < rest.length && left(ctx) > 5000; i += 60) {
        const pj = await post(pageUrl, { app_mode: h.body.app_mode, jane_device_id: h.body.jane_device_id, object_ids: rest.slice(i, i + 60), search_attributes: ["*"] });
        records.push(...janeSmartToRecords(pj));
      }
      ctx.products?.add(mapSafely(records.filter((x) => Number(x.store_id) === storeId), janeProducts));
      if (records.length || rest.length) got.push(`${kind}${from ? " (past 660)" : ""} ${records.length}${i < rest.length ? ` (${rest.length - i} more not read)` : ""}`);
    } catch (e) {
      short.push(`${kind} (${(e as Error).message.slice(0, 40)})`);
    }
  }
  return kindNote(got, short);
}

// ---- Treez / GapCommerce (server-rendered HTML) ----------------------------
//
// No data call to replay: each product is a card in the page's HTML. A card
// is the largest box around ONE product link (…/product/…) that holds no
// other product link, and it is parsed on its own, line by line, so one
// card's price can never be read against the next card's name. The one
// layout seen on Trinity (2026-09-25, "$90 ounces" groups) prints a price as
// "$90" / "/" / "28g" on separate lines; a card may list several sizes.

export type HtmlCard = { href: string; name: string; lines: string[] };

const TREEZ_SIZE: Record<RefUnit, (n: number, u: string) => boolean> = {
  eighth: (n, u) => u === "g" && n === 3.5,
  cart_1g: (n, u) => u === "g" && n === 1,
  gummies_100mg: (n, u) => u === "mg" && n === 100,
};
// "2 for $50", "BOGO", "buy 3", "mix & match", "bundle": needs more than one item.
const CONDITIONAL = /\b\d+\s*(?:for|\/)\s*\$\s?\d|\bbogo\b|\bb\dg\d\b|\bbuy\s+(?:\d|one|two)|\bmix\s*(?:&|and|n)\s*match|\bbundle\b/i;
const NOT_A_NAME = /^(\$|\/$)|^\d+(?:\.\d+)?\s?(?:g|mg|oz)$|^(thc|cbd|tac)\b|^(sale|new|special|staff pick|limited|add to cart|add|sold out|in stock|indica|sativa|hybrid)$/i;

/** One rendered product card → candidates for one reference unit. */
export function htmlCardCandidates(card: HtmlCard, ref: RefUnit, pageCategory: "flower" | "vape" | "edible"): MenuCandidate[] {
  const lines = card.lines.map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
  // (2026-11-10: a card's link can carry only an aria-label, "Go to <name>".)
  const name = clean(card.name).replace(/^go to\s+/i, "") || lines.find((l) => l.length > 2 && !NOT_A_NAME.test(l)) || "";
  const text = lines.join("\n");
  const want = { eighth: "flower", cart_1g: "vape", gummies_100mg: "edible" }[ref];
  if (pageCategory !== want) return [];
  if (ref === "cart_1g" && !/\b(cart|carts|cartridge|cartridges|510)\b/i.test(`${name}\n${text}`)) return [];
  if (ref === "gummies_100mg" && !/gumm|chew/i.test(`${name}\n${text}`)) return [];
  const conditional = CONDITIONAL.test(text);
  // Price pairs: one or two prices, then "/", then the size ("each" for a
  // unit sold whole) — and, on the 2026-11 layout, the struck-through regular
  // price right after the size ("$27 / 3.5g $45"), unless that price starts
  // the next "$x / size" pair.
  const P = String.raw`\$\s?(\d{1,3}(?:\.\d{2})?)(?!\.?\d)`; // whole prices only ("$55" never reads as "$5")
  const re = new RegExp(String.raw`${P}\s*(?:\n\s*)?(?:${P}\s*(?:\n\s*)?)?\/\s*(?:\n\s*)?(?:(\d+(?:\.\d+)?)\s?(g|mg)|(each))\b(?:\s*(?:\n\s*)?${P}(?!\s*(?:\n\s*)?\/))?`, "gi");
  const pairs: Array<{ prices: number[]; n: number; u: string }> = [];
  for (const m of text.matchAll(re)) {
    pairs.push({ prices: [m[1], m[2], m[6]].filter(Boolean).map(Number), n: m[5] ? NaN : Number(m[3]), u: m[5] ? "each" : m[4].toLowerCase() });
  }
  const sized = pairs.filter((p) => p.u !== "each");
  let prices: number[] | null = null;
  let weight = "";
  const hit = sized.filter((p) => TREEZ_SIZE[ref](p.n, p.u));
  if (hit.length > 1) return []; // the same size listed twice: ambiguous
  if (hit.length === 1) {
    prices = hit[0].prices;
    weight = `${hit[0].n}${hit[0].u}`;
  } else if (!sized.length) {
    // No "$x / size" pair: the size must be in the product name, and the card
    // must show exactly one "$x / each" pair — or exactly one price.
    const each = pairs.filter((p) => p.u === "each");
    const all = [...new Set([...text.matchAll(/\$\s?(\d{1,3}(?:\.\d{2})?)\b/g)].map((m) => Number(m[1])))];
    const sizeInName = { eighth: /\b3\.5\s?g\b|\b1\/8\s?(?:oz|ounce)\b/i, cart_1g: /\b1(?:\.0)?\s?g\b/i, gummies_100mg: /\b100\s?mg\b/i }[ref];
    const otherMg = ref === "gummies_100mg" && [...name.matchAll(/\b(\d+(?:\.\d+)?)\s?mg\b/gi)].some((m) => Number(m[1]) !== 100);
    if (!sizeInName.test(name) || otherMg) return [];
    if (each.length === 1) prices = each[0].prices;
    else if (!each.length && all.length === 1) prices = all;
    else return [];
    weight = REF_DEF[ref].size;
  }
  if (!prices?.length) return [];
  const regular = Math.max(...prices);
  const low = Math.min(...prices);
  const sale = !conditional && prices.length === 2 && low < regular ? low : null;
  const thcPct = ref === "gummies_100mg" ? null : num(text.match(/\bTHC\b[^\d\n]{0,6}(\d{1,2}(?:\.\d+)?)\s?%/i)?.[1]);
  return [{
    ref, name, brand: null, category: pageCategory, weight, regular, sale,
    thc: ref === "gummies_100mg" ? "100mg" : thcPct != null ? `${thcPct}%` : null,
    thcPct, productId: card.href || null,
  }];
}

// Category links on the store's menu page, by visible text.
const CATEGORY_LINK: Array<["flower" | "vape" | "edible", RegExp]> = [
  ["flower", /^flower$/i],
  ["vape", /^(vapes?|vaporizers?|vape cartridges|cartridges|carts)$/i],
  ["edible", /^edibles?$/i],
];

async function linksByText(page: Page): Promise<Array<{ text: string; href: string }>> {
  return Promise.race([
    page.evaluate(() =>
      Array.from(document.querySelectorAll("a[href]"))
        .filter((a) => (a as HTMLAnchorElement).host === location.host)
        .map((a) => ({ text: ((a as HTMLElement).innerText || a.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim(), href: (a as HTMLAnchorElement).href }))
        .filter((l) => l.text && l.text.length < 60)
    ),
    new Promise<never>((_, rej) => setTimeout(() => rej(new Error("link scan timeout")), 10_000)),
  ]);
}

async function htmlCards(page: Page): Promise<HtmlCard[]> {
  return Promise.race([
    page.evaluate(() => {
      // (No named helper functions in here: tsx wraps them in __name(), which
      // does not exist inside the browser.)
      const links = Array.from(document.querySelectorAll("a[href]")).filter(
        (a) => (a as HTMLAnchorElement).host === location.host && /\/products?\/[^/]+/.test((a as HTMLAnchorElement).pathname) && !/\/product-groups?\//.test((a as HTMLAnchorElement).pathname)
      ) as HTMLAnchorElement[];
      const productPaths = new Set(links.map((a) => a.pathname));
      const out: Array<{ href: string; name: string; lines: string[] }> = [];
      const done = new Set<string>();
      for (const a of links) {
        if (done.has(a.pathname)) continue;
        let el: Element | null = a;
        let card: Element | null = null;
        for (let d = 0; d < 8 && el && el !== document.body; d++) {
          const paths = new Set(Array.from(el.querySelectorAll("a[href]")).map((x) => (x as HTMLAnchorElement).pathname).filter((p) => productPaths.has(p)));
          if (el !== a && [...paths].some((p) => p !== a.pathname)) break;
          if (/\$\s?\d/.test((el as HTMLElement).innerText || "")) card = el;
          el = el.parentElement;
        }
        if (!card) continue;
        done.add(a.pathname);
        const own = ((a.innerText || "").split("\n").map((x) => x.trim()).filter((x) => x.length > 2 && !/^\$/.test(x))[0]) || a.getAttribute("aria-label") || a.querySelector("img")?.getAttribute("alt") || "";
        out.push({ href: a.pathname, name: own, lines: ((card as HTMLElement).innerText || "").split("\n").map((x) => x.trim()).filter(Boolean) });
      }
      return out.filter((c) => c.lines.length <= 30);
    }),
    new Promise<never>((_, rej) => setTimeout(() => rej(new Error("card scan timeout")), 10_000)),
  ]);
}

/**
 * The site's own store picker (Trinity, 2026-11-10): a dialog of radio
 * options ("Select store: Trinity Glen - Peoria, IL") plus a confirm button
 * ("SHOP PICKUP"); the choice is kept in a cookie. Opens the dialog when it is
 * not already showing. Exactly one option must match, or nothing is picked.
 */
async function pickStore(page: Page, store: RegExp, timeoutMs: number): Promise<boolean> {
  const radio = page.getByRole("radio", { name: store });
  if ((await radio.count().catch(() => 0)) === 0) {
    const opener = page.getByRole("button", { name: /store selector|select (?:a |your )?store|change store/i }).first();
    if (!(await opener.count().catch(() => 0))) return false;
    await opener.click({ timeout: 5000 });
    await page.waitForTimeout(800);
  }
  if ((await radio.count().catch(() => 0)) !== 1) return false;
  await radio.check({ timeout: 5000 });
  await page.waitForTimeout(300);
  const confirm = page.getByRole("button", { name: /^(?:shop pickup|shop now|start shopping|confirm|continue|select store)$/i }).first();
  if (await confirm.count().catch(() => 0)) await confirm.click({ timeout: 5000 });
  await page.waitForLoadState("networkidle", { timeout: timeoutMs }).catch(() => {});
  await page.waitForTimeout(800);
  return true;
}

async function readTreez(
  ctx: Ctx,
  source: MenuSource,
  opts: { navTimeoutMs: number; passAgeGate: (p: Page) => Promise<boolean>; isAllowed: (url: string) => Promise<boolean>; loads: { n: number } }
): Promise<{ raw: MenuCandidate[]; missing: string[] }> {
  const { page } = ctx;
  const host = new URL(source.url).host;
  const go = async (url: string) => {
    if (left(ctx) < 8000) throw new Error("store menu budget used up");
    if (!(await opts.isAllowed(url))) throw new Error(`robots.txt disallows ${new URL(url).pathname}`);
    opts.loads.n++;
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: Math.min(opts.navTimeoutMs, left(ctx) - 3000) });
    if (await opts.passAgeGate(page)) {
      await page.waitForTimeout(1200);
      // The age gate can drop the return path — go back to the page we wanted.
      if (new URL(page.url()).pathname.replace(/\/+$/, "") !== new URL(url).pathname.replace(/\/+$/, "")) {
        await page.goto(url, { waitUntil: "domcontentloaded", timeout: Math.min(opts.navTimeoutMs, left(ctx) - 3000) });
      }
    }
    await page.waitForLoadState("networkidle", { timeout: Math.max(1000, Math.min(10_000, left(ctx) - 5000)) }).catch(() => {});
    if (new URL(page.url()).host !== host) throw new Error(`left the store's domain (${new URL(page.url()).host})`);
  };
  // 1. The store's own menu: follow its link from the start page — or, on the
  //    current site (2026-11-10), pick the store in the site's own store picker.
  let picked = false;
  if (source.storeLink) {
    const store = (await linksByText(page)).find((l) => source.storeLink!.test(l.text) && !/\/product/.test(new URL(l.href).pathname));
    if (store) await go(store.href);
    else {
      picked = await pickStore(page, source.storeLink, Math.max(1000, Math.min(10_000, left(ctx) - 5000)));
      if (!picked) throw new Error(`no link or store-picker option matching ${source.storeLink} on ${source.url} — store picker changed?`);
    }
  }
  // 2. Make sure the menu is this store's, not the other one's. With the
  //    picker, the selected store is shown on the store-selector button.
  const checkStore = async (where: string) => {
    if (!source.storeLabel) return;
    const top = await Promise.race([
      page.evaluate((usePicker) => {
        const sel = usePicker ? (document.querySelector('button[aria-label*="store selector" i]') as HTMLElement | null) : null;
        return sel ? sel.innerText || "" : (document.body?.innerText || "").split("\n").slice(0, 60).join("\n");
      }, picked),
      new Promise<string>((r) => setTimeout(() => r(""), 5000)),
    ]);
    if (!source.storeLabel.test(top)) throw new Error(`${where} does not name the store (${source.storeLabel}) ${picked ? "as the selected store" : "near the top"} — not read, prices could be another store's`);
    if (source.notLabel?.test(top)) throw new Error(`${where} names both stores ${picked ? "as the selected store" : "near the top"} — can't tell which store's prices these are, not read`);
  };
  await checkStore("menu page");
  // 3. The category pages the store's menu links to.
  const links = await linksByText(page);
  const plan: Array<[RefUnit, "flower" | "vape" | "edible", string | undefined]> = [];
  for (const [cat, re] of CATEGORY_LINK) {
    const l = links.find((x) => re.test(x.text));
    const ref: RefUnit = cat === "flower" ? "eighth" : cat === "vape" ? "cart_1g" : "gummies_100mg";
    plan.push([ref, cat, l?.href]);
  }
  if (!plan.some((p) => p[2])) throw new Error("no Flower / Vapes / Edibles links on the store's menu page");
  const raw: MenuCandidate[] = [];
  const missing: string[] = [];
  for (const [ref, cat, href] of plan) {
    if (!href) { missing.push(`${cat}: no link`); continue; }
    // One category failing (slow page, budget) keeps what the others read.
    try {
      await go(href);
      // The picked store lives in a cookie; make sure each category page still shows it.
      if (picked) await checkStore(`${cat} page`);
      // Lazy-loaded grids: scroll a few times (bounded).
      for (let i = 0; i < 4 && left(ctx) > 10_000; i++) {
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)).catch(() => {});
        await page.waitForTimeout(700);
      }
      const cards = await htmlCards(page);
      // Paged grids (2026-11: 20 cards a page): follow the page's own "Next"
      // link a couple of times while the store's budget allows.
      for (let pg = 0; pg < 2 && cards.length && left(ctx) > 40_000; pg++) {
        const here = new URL(page.url());
        const next = (await linksByText(page)).find((l) => /^next$/i.test(l.text) && new URL(l.href).pathname === here.pathname && new URL(l.href).search !== here.search);
        if (!next) break;
        await go(next.href);
        if (picked) await checkStore(`${cat} page`);
        const seenHref = new Set(cards.map((c) => c.href));
        cards.push(...(await htmlCards(page)).filter((c) => !seenHref.has(c.href)));
      }
      if (!cards.length) missing.push(`${cat}: no product cards found`);
      ctx.products?.add(cards.flatMap((c) => htmlCardProducts(c, cat, page.url())));
      for (const c of cards) raw.push(...htmlCardCandidates(c, ref, cat));
    } catch (e) {
      missing.push(`${cat}: ${(e as Error).message.slice(0, 80)}`);
    }
  }
  // 4. The rest of the menu: the store's other category links, while this run has time to spare.
  if (ctx.fullMenuMs && ctx.fullMenuMs > 0) {
    const saved = ctx.deadline;
    const restStart = Date.now();
    ctx.deadline = Math.min(ctx.deadline, restStart + ctx.fullMenuMs);
    const done = new Set(plan.map((x) => x[2]).filter(Boolean));
    const extra = [...new Map(links.filter((l) => TREEZ_OTHER.test(l.text) && !done.has(l.href)).map((l) => [l.href, l])).values()];
    const got: string[] = [];
    const short: string[] = [];
    for (const l of extra) {
      try {
        await go(l.href);
        if (picked) await checkStore(`${l.text} page`);
        for (let i = 0; i < 3 && left(ctx) > 10_000; i++) {
          await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)).catch(() => {});
          await page.waitForTimeout(700);
        }
        const cards = await htmlCards(page);
        for (let pg = 0; pg < 3 && cards.length && left(ctx) > 15_000; pg++) {
          const here = new URL(page.url());
          const next = (await linksByText(page)).find((x) => /^next$/i.test(x.text) && new URL(x.href).pathname === here.pathname && new URL(x.href).search !== here.search);
          if (!next) break;
          await go(next.href);
          if (picked) await checkStore(`${l.text} page`);
          const seenHref = new Set(cards.map((c) => c.href));
          cards.push(...(await htmlCards(page)).filter((c) => !seenHref.has(c.href)));
        }
        ctx.products?.add(cards.flatMap((c) => htmlCardProducts(c, l.text.toLowerCase(), page.url())));
        got.push(`${l.text.toLowerCase()} ${cards.length}`);
      } catch (e) {
        short.push(`${l.text.toLowerCase()} (${(e as Error).message.slice(0, 40)})`);
      }
    }
    ctx.deadline = saved;
    ctx.restMs = Date.now() - restStart;
    ctx.restNote = extra.length
      ? `other categories: ${got.join(", ") || "none read"}${short.length ? ` · not read: ${short.join(", ")}` : ""}`
      : "no other category links on the store's menu page";
  }
  return { raw, missing };
}

// The store's other category links, by visible text (which ones a store has is read from its page).
const TREEZ_OTHER = /^(pre-?rolls?|prerolls?|concentrates?|extracts?|dabs|tinctures?|topicals?|drinks?|beverages?|accessories|gear|cbd|capsules?|disposables?|vape pens?)$/i;

// ---------------------------------------------------------------------------
// Entry point: load the store's menu page once and read all three units.
// ---------------------------------------------------------------------------

export async function captureStoreMenu(opts: {
  page: Page;
  slug: string;
  source: MenuSource;
  budgetMs: number;
  navTimeoutMs: number;
  passAgeGate: (p: Page) => Promise<boolean>;
  isAllowed: (url: string) => Promise<boolean>;
  /** Time this store may spend on the rest of the menu after the three reference reads (0 or unset = none). */
  fullMenuMs?: number;
}): Promise<StoreMenuResult> {
  const { page, slug, source } = opts;
  const t0 = Date.now();
  const ctx: Ctx = { page, deadline: t0 + opts.budgetMs, calls: { n: 0 }, products: new StoreProductSet(), seen: new Map() };
  let restMs = 0;
  const base: Omit<StoreMenuResult, "status" | "items" | "dropped"> = {
    slug, platform: source.platform, pageLoads: 0, dataCalls: 0, durationMs: 0, sourceUrl: source.url,
  };
  // Every product read is kept, whatever happens after (an error later in the store keeps what came before).
  const done = (r: Partial<StoreMenuResult> & { status: StoreMenuResult["status"] }): StoreMenuResult => ({
    ...base, items: [], dropped: [], ...r, products: ctx.products!.list(), dataCalls: ctx.calls.n, durationMs: Date.now() - t0,
  });

  if (!(await opts.isAllowed(source.url))) return done({ status: "error", error: "robots.txt disallows the menu page" });

  // Watch the page's own data calls for the handles we replay — for every
  // platform, so a store whose menu moved is reported (or read, via alsoTry)
  // instead of silently coming back empty.
  let dutchieUrl: string | null = null;
  let dutchieAny = null as { url: string; frame: Frame } | null; // any FilteredProducts call (menu opened elsewhere)
  let dutchieFirst: Promise<DutchieProduct[] | null> | null = null;
  let sweedStore: string | null = null;
  let sweedApi: string | null = null; // "https://<store host>/_api/" or the store embed's "…/_api/proxy/"
  let jointBusiness: string | null = null;
  const algolia: AlgoliaHandle[] = [];
  const janeSmart: JaneSmartHandle[] = [];
  let janeDmerch = false;
  let leafbridgePost: string | null = null;
  let cresco = null as CrescoHandle | null;
  const onRequest = (r: import("playwright-core").Request) => {
    const u = r.url();
    try {
      if (!leafbridgePost && r.method() === "POST" && /\/wp-admin\/admin-ajax\.php$/.test(u.split("?")[0]) && /(?:^|&)action=wizard_show_products(?:&|$)/.test(r.postData() || "")) {
        leafbridgePost = r.postData();
      } else if (CRESCO_HOST.test(new URL(u).host)) {
        if (!cresco && r.method() === "GET") cresco = parseCrescoBrowseRequest(u, r.headers());
      } else if (/[?&]operationName=FilteredProducts\b/.test(u)) {
        if (!dutchieUrl && /"option":"1\/8oz"|%22option%22%3A%221%2F8oz%22/.test(u)) dutchieUrl = u;
        if (!dutchieAny) dutchieAny = { url: u, frame: r.frame() };
      } else if (!sweedStore && r.headers()["storeid"] && /^https:\/\/[^/]+\/_api\/(?:proxy\/)?/.test(u)) {
        sweedStore = r.headers()["storeid"];
        sweedApi = u.match(/^(https:\/\/[^/]+\/_api\/(?:proxy\/)?)/)![1];
      } else if (!jointBusiness && /joint-ecommerce\/v1\/products\/[^/]+\/_search/.test(u)) {
        const m = (r.postData() || "").match(/"businessId"\s*:\s*"?(\d+)"?/);
        if (m) jointBusiness = m[1];
      } else if (ALGOLIA_HOST.test(new URL(u).host)) {
        const h = parseAlgoliaRequest(u, r.headers(), r.postData());
        if (h) algolia.push(h);
      } else if (DMERCH_HOST.test(new URL(u).host)) {
        janeDmerch = true;
        const h = r.method() === "POST" ? parseJaneSmartRequest(u, r.postData()) : null;
        if (h) janeSmart.push(h);
      }
    } catch {
      /* a malformed request never breaks the capture */
    }
  };
  const onResponse = (r: import("playwright-core").Response) => {
    if (!dutchieFirst && dutchieUrl && r.url() === dutchieUrl) {
      dutchieFirst = r.json().then((j) => (j?.data?.filteredProducts?.products as DutchieProduct[]) || null).catch(() => null);
    }
  };
  page.on("request", onRequest);
  page.on("response", onResponse);
  try {
    base.pageLoads = 1;
    await page.goto(source.url, { waitUntil: "domcontentloaded", timeout: opts.navTimeoutMs });
    if (await opts.passAgeGate(page)) await page.waitForTimeout(1200);
    await page.waitForLoadState("networkidle", { timeout: Math.max(1000, Math.min(15_000, left(ctx) - 5000)) }).catch(() => {});
    const title = (await page.title().catch(() => "")).toLowerCase();
    if (/just a moment|attention required|access denied|verify you are human/.test(title)) {
      return done({ status: "error", error: "bot challenge (Cloudflare) — skipped, not solved" });
    }
    // The page we read must be the store's own domain.
    const pageHost = new URL(page.url()).host.replace(/^www\./, "");
    const wantHost = new URL(source.url).host.replace(/^www\./, "");
    if (pageHost !== wantHost) return done({ status: "error", error: `menu redirected off the store's domain (${pageHost})` });

    // Which reader: the expected platform when the page shows its handle,
    // else `alsoTry` when the page shows that one instead.
    const bloomId = source.platform === "jane" || source.alsoTry === "jane" ? await bloomStoreId(page) : null;
    // A Jane embed can fire its product search late (after a busy page never
    // goes network-idle): give it a few more seconds before calling it missing.
    if (source.platform === "jane" && bloomId == null) {
      for (let i = 0; i < 20 && !algolia.length && !janeSmart.length && !dutchieUrl && !dutchieAny && left(ctx) > 20_000; i++) await page.waitForTimeout(500);
    }
    // LeafBridge asks for products late (after its retailer calls).
    if (source.platform === "leafbridge") {
      for (let i = 0; i < 40 && !leafbridgePost && left(ctx) > 20_000; i++) await page.waitForTimeout(500);
    }
    // So can the Cresco app (after its store and specials calls).
    if (source.platform === "cresco") {
      for (let i = 0; i < 40 && !cresco && left(ctx) > 20_000; i++) await page.waitForTimeout(500);
    }
    const seen: Partial<Record<MenuPlatform, boolean>> = {
      dutchie: !!(dutchieUrl || dutchieAny), sweed: !!sweedStore, joint: !!jointBusiness, jane: algolia.length > 0 || janeSmart.length > 0 || bloomId != null, treez: true,
      leafbridge: !!leafbridgePost, cresco: !!cresco,
    };
    let platform: MenuPlatform = source.platform;
    if (!seen[platform] && source.alsoTry && seen[source.alsoTry]) platform = source.alsoTry;
    base.platform = platform;
    const seenList: string[] = (Object.keys(seen) as MenuPlatform[]).filter((k) => k !== "treez" && seen[k]);
    if (janeDmerch && !seen.jane) seenList.push("jane (dmerch only, no product search)");
    const notSeen = (what: string) => `${what}; data calls this page did make: ${seenList.length ? seenList.join(", ") : "none of the known menu platforms"}`;

    let raw: MenuCandidate[] = [];
    let missing: string[] = [];
    // The rest of the menu for this platform (every category), run after the reference reads.
    let rest: (() => Promise<string>) | null = null;
    if (platform === "dutchie") {
      const generic = !dutchieUrl && !!dutchieAny;
      const fpUrl = dutchieUrl ?? dutchieAny?.url ?? null;
      if (!fpUrl) return done({ status: "error", error: notSeen("menu never requested FilteredProducts (menu did not load or layout changed)") });
      // (Typed by hand: it is set inside the response handler, which the
      // compiler's narrowing can't follow once this function grows.)
      const firstCall = dutchieFirst as Promise<DutchieProduct[] | null> | null;
      const first: DutchieProduct[] | null = !generic && firstCall ? await Promise.race([firstCall, new Promise<null>((r) => setTimeout(() => r(null), 5000))]) : null;
      if (!(await opts.isAllowed(fpUrl))) return done({ status: "error", error: "robots.txt disallows the menu data path" });
      // Replay from the frame that made the call (the page itself, or the
      // store's embedded menu frame) — same origin as the original call.
      const frame = generic ? dutchieAny!.frame : null;
      if (frame && frame !== page.mainFrame()) {
        if (frame.isDetached()) return done({ status: "error", error: "the embedded menu frame went away before it could be read" });
        ctx.target = frame;
      }
      raw = await readDutchie(ctx, fpUrl, first, generic);
      rest = () => restDutchie(ctx, fpUrl);
    } else if (platform === "sweed") {
      if (sweedApi && !(await opts.isAllowed(`${sweedApi}Products/GetProductList`))) return done({ status: "error", error: "robots.txt disallows the menu data path" });
      raw = await readSweed(ctx, sweedStore, sweedApi);
      if (sweedStore && sweedApi) { const id = sweedStore, api = sweedApi; rest = () => restSweed(ctx, id, api); }
    } else if (platform === "joint") {
      if (!(await opts.isAllowed(new URL("/wp-json/joint-ecommerce/v1/products/", page.url()).toString()))) return done({ status: "error", error: "robots.txt disallows the menu data path" });
      raw = await readJoint(ctx, jointBusiness);
      if (jointBusiness) { const b = jointBusiness; rest = () => restJoint(ctx, b); }
    } else if (platform === "leafbridge") {
      if (!leafbridgePost) return done({ status: "error", error: notSeen("LeafBridge: the page never asked for products (wizard_show_products)") });
      if (!(await opts.isAllowed(new URL("/wp-admin/admin-ajax.php", page.url()).toString()))) return done({ status: "error", error: "robots.txt disallows the menu data path" });
      raw = await readLeafBridge(ctx, leafbridgePost);
      const post: string = leafbridgePost;
      rest = () => restLeafBridge(ctx, post);
    } else if (platform === "cresco") {
      const h = cresco;
      if (!h) return done({ status: "error", error: notSeen("Cresco: the menu never asked for products (inventory/op/browse with a store_id)") });
      if (source.crescoStoreId == null) return done({ status: "error", error: "Cresco: set crescoStoreId for this store — not read" });
      if (h.storeId !== source.crescoStoreId) return done({ status: "error", error: `Cresco: page asked for store ${h.storeId}, expected ${source.crescoStoreId} — not read` });
      if (!(await opts.isAllowed(h.url))) return done({ status: "error", error: "robots.txt disallows the menu data path" });
      ({ raw, missing } = await readCresco(ctx, h));
      rest = () => restCresco(ctx, h);
    } else if (platform === "jane" && (bloomId != null || janeSmart.length)) {
      // 2026-11-10 shapes (no Algolia from the browser): Bloom or dmerch.
      const want = source.janeStoreId;
      const ids = bloomId != null ? [bloomId] : [...new Set(janeSmart.flatMap((h) => h.storeIds))];
      let storeId: number | null = null;
      if (want != null) {
        if (!ids.includes(want)) return done({ status: "error", error: `Jane: page queried store ${ids.join("/")}, expected REC store ${want} — not read` });
        storeId = want;
      } else if (ids.length === 1) storeId = ids[0];
      else return done({ status: "error", error: `Jane: page queried several stores (${ids.join(", ")}) — set janeStoreId for this store` });
      if (bloomId != null) {
        ({ raw, missing } = await readJaneBloom(ctx, storeId, opts.isAllowed));
        const id = storeId;
        rest = () => restBloom(ctx, id, opts.isAllowed);
      } else {
        const h = janeSmart.find((x) => x.storeIds.includes(storeId!))!;
        if (!(await opts.isAllowed(h.url))) return done({ status: "error", error: "robots.txt disallows the menu data path" });
        ({ raw, missing } = await readJaneDmerch(ctx, h, storeId));
        const id = storeId;
        rest = () => restDmerch(ctx, h, id);
      }
    } else if (platform === "jane") {
      let handle: AlgoliaHandle | null = null;
      // Prefer a captured call that queried the expected store.
      const want = source.janeStoreId;
      handle =algolia.find((h) => want != null && h.storeIds.includes(want)) || algolia.find((h) => h.storeIds.length) || algolia[0] || null;
      if (!handle) {
        // No Algolia call seen: look for the key in the page's own config.
        const texts: string[] = [];
        for (const f of page.frames()) {
          texts.push(await Promise.race([f.content().catch(() => ""), new Promise<string>((r) => setTimeout(() => r(""), 5000))]));
        }
        const cfg = findAlgoliaConfig(texts.join("\n"));
        if (!cfg) {
          return done({ status: "error", error: notSeen("Jane: no Algolia search key found — the menu page made no Algolia product query and its config names no key (never hard-coded; Jane may have changed how the menu loads)") });
        }
        if (!cfg.indexName) return done({ status: "error", error: "Jane: found an Algolia key in the page config but no menu-products index name" });
        handle = { host: `${cfg.appId.toLowerCase()}-dsn.algolia.net`, appId: cfg.appId, apiKey: cfg.apiKey, indexName: cfg.indexName, storeIds: [], storeClause: null, via: "config" };
      }
      const idsSeen = [...new Set(algolia.flatMap((h) => h.storeIds))];
      const urlId = Number(new URL(page.url()).pathname.match(/\/store\/(\d+)(?:\/|$)/)?.[1]) || null;
      let storeId: number | null = null;
      if (want != null) {
        if (idsSeen.length && !idsSeen.includes(want)) return done({ status: "error", error: `Jane: page queried store ${idsSeen.join("/")}, expected REC store ${want} — not read` });
        storeId = want;
      } else if (idsSeen.length === 1) storeId = idsSeen[0];
      else if (!idsSeen.length && urlId) storeId = urlId;
      else if (idsSeen.length > 1) return done({ status: "error", error: `Jane: page queried several stores (${idsSeen.join(", ")}) — set janeStoreId for this store` });
      if (storeId == null) return done({ status: "error", error: "Jane: no store id in the page's query or URL — set janeStoreId for this store" });
      if (!(await opts.isAllowed(`https://${handle.host}/1/indexes/`))) return done({ status: "error", error: "robots.txt disallows the menu data path" });
      raw = await readJane(ctx, handle, storeId);
      const hh = handle, id = storeId;
      rest = () => restAlgolia(ctx, hh, id);
    } else {
      const loads = { n: 0 };
      ctx.fullMenuMs = opts.fullMenuMs || 0; // Treez reads its other category pages inside readTreez
      try {
        ({ raw, missing } = await readTreez(ctx, source, { navTimeoutMs: opts.navTimeoutMs, passAgeGate: opts.passAgeGate, isAllowed: opts.isAllowed, loads }));
      } finally {
        base.pageLoads += loads.n;
      }
    }
    // The rest of the menu, with only the time this run can spare. The three
    // reference reads above are already done, so this can never cost them.
    let productsNote: string;
    if (platform === "treez") restMs = ctx.restMs ?? 0;
    if (platform === "treez") productsNote = ctx.restNote ?? "not read this run (no spare time)";
    else if (!rest) productsNote = "no way to read it for this store yet";
    else if (!opts.fullMenuMs || opts.fullMenuMs <= 0) productsNote = "not read this run (no spare time)";
    else if (left(ctx) < 6000) productsNote = "not read (this store's time was used up)";
    else {
      const saved = ctx.deadline;
      const restStart = Date.now();
      ctx.deadline = Math.min(ctx.deadline, restStart + opts.fullMenuMs);
      try {
        productsNote = await rest();
      } catch (e) {
        productsNote = `stopped: ${(e as Error).message.slice(0, 100)}`;
      } finally {
        ctx.deadline = saved;
        restMs = Date.now() - restStart;
      }
    }
    const { kept, dropped } = splitCandidates(raw);
    const refsFound = new Set(kept.map((k) => k.ref));
    const status = kept.length === 0 ? "empty" : REF_UNITS.every((r) => refsFound.has(r)) ? "ok" : "partial";
    return done({ status, items: kept, dropped, productsNote, restMs, ...(missing.length && status !== "ok" ? { error: missing.join("; ").slice(0, 200) } : {}) });
  } catch (e) {
    return done({ status: "error", error: (e as Error).message.slice(0, 200) });
  } finally {
    page.off("request", onRequest);
    page.off("response", onResponse);
  }
}

// ---------------------------------------------------------------------------
// Persistence (service key, --apply only). Same tables and write order as
// the pipeline's persist.ts + normalize step.
// ---------------------------------------------------------------------------

type Env = { supabaseUrl: string; serviceKey: string };

async function rest(env: Env, path: string, init: { method: string; body?: unknown; prefer?: string }): Promise<unknown> {
  const res = await fetch(`${env.supabaseUrl}/rest/v1/${path}`, {
    method: init.method,
    headers: {
      apikey: env.serviceKey,
      Authorization: `Bearer ${env.serviceKey}`,
      "Content-Type": "application/json",
      ...(init.prefer ? { Prefer: init.prefer } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`${init.method} ${path.split("?")[0]} ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const t = await res.text();
  return t ? JSON.parse(t) : null;
}

const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_-]+/g, "_") || "unknown";

/**
 * Find this store's `dispensaries` row (the pipeline's store table), creating
 * it when missing. Match order: master_listing_slug → pipeline slug → the
 * master slug. A found row without master_listing_slug gets it set (the
 * schema's soft join into master_listings).
 */
export async function resolveDispensaryId(
  env: Env,
  listing: { slug: string; name: string; city: string; address?: string | null },
  source: MenuSource,
  /** The menu_platform value to store when the row is created (default: source.platform). */
  dbPlatform: string = source.platform
): Promise<string> {
  type D = { id: string; master_listing_slug: string | null };
  const q = (f: string) => rest(env, `dispensaries?select=id,master_listing_slug&${f}&limit=1`, { method: "GET" }) as Promise<D[]>;
  let row = (await q(`master_listing_slug=eq.${encodeURIComponent(listing.slug)}`))[0];
  if (!row) row = (await q(`slug=eq.${encodeURIComponent(source.dispensarySlug || listing.slug)}`))[0];
  if (!row && source.dispensarySlug) row = (await q(`slug=eq.${encodeURIComponent(listing.slug)}`))[0];
  if (row) {
    if (!row.master_listing_slug) {
      await rest(env, `dispensaries?id=eq.${row.id}`, { method: "PATCH", body: { master_listing_slug: listing.slug }, prefer: "return=minimal" });
    }
    return row.id;
  }
  const created = (await rest(env, "dispensaries", {
    method: "POST",
    prefer: "return=representation",
    body: [{
      slug: listing.slug,
      name: listing.name,
      city: listing.city,
      state: "IL",
      address: listing.address || null,
      menu_platform: dbPlatform,
      menu_url: source.url,
      master_listing_slug: listing.slug,
      is_active: true,
      notes: "created by scripts/scrape-rendered-deals.ts menu phase",
    }],
  })) as D[];
  if (!created?.[0]?.id) throw new Error("dispensaries insert returned no row");
  return created[0].id;
}

// The migration that adds each newer reader to the database's menu_platform
// list (Written by Code, NOT applied: Matthew runs them). Until one runs,
// that reader's rows are saved with menu_platform 'other' (a value the list
// has had from the start), so a read is never lost to a missing label. The
// real reader stays on the row: adapter_version and raw_payload.platform.
export const PLATFORM_MIGRATION: Partial<Record<MenuPlatform, string>> = {
  jane: "sql/migrations/2026-09-27-menu-platforms-jane-treez.sql",
  treez: "sql/migrations/2026-09-27-menu-platforms-jane-treez.sql",
  leafbridge: "sql/migrations/2026-12-13-menu-platform-leafbridge.sql",
  cresco: "sql/migrations/2026-12-29-menu-platform-cresco.sql",
};
export const FALLBACK_DB_PLATFORM = "other";
const isPlatformEnumError = (e: unknown) => /enum menu_platform/i.test((e as Error)?.message || "");
// Platforms this run already found missing from the list (skip the failing first try).
const dbLacksPlatform = new Set<string>();

/**
 * Run a write with menu_platform = `platform`; when the database's list
 * doesn't have that value yet, run it once more with 'other'. Returns the
 * value actually stored. Any other error is thrown as is.
 */
export async function withPlatformFallback<T>(platform: string, write: (dbPlatform: string) => Promise<T>): Promise<{ value: T; storedAs: string }> {
  const first = dbLacksPlatform.has(platform) ? FALLBACK_DB_PLATFORM : platform;
  try {
    return { value: await write(first), storedAs: first };
  } catch (e) {
    if (first === FALLBACK_DB_PLATFORM || !isPlatformEnumError(e)) throw e;
    dbLacksPlatform.add(platform);
    return { value: await write(FALLBACK_DB_PLATFORM), storedAs: FALLBACK_DB_PLATFORM };
  }
}

export async function persistStoreMenu(
  env: Env,
  listing: { slug: string; name: string; city: string; address?: string | null },
  source: MenuSource,
  result: StoreMenuResult
): Promise<{ snapshotId: string; inserted: number; storedAs: string; migration?: string }> {
  // The platform the page actually used (a store can move, see alsoTry).
  const platform = result.platform;
  const d = await withPlatformFallback(platform, (p) => resolveDispensaryId(env, listing, { ...source, platform }, p));
  const dispensaryId = d.value;
  // Rows we'd write (need a tax rate for the city — no rate, no row).
  const rows = result.items
    .map((c) => ({ c, pretax: c.sale ?? c.regular }))
    .map((x) => ({ ...x, otd: otdPrice(x.pretax, x.c.ref, listing.city, listing.slug) }))
    .filter((x) => x.otd != null);
  const status = rows.length === 0 && result.status !== "error" ? "empty" : result.status;
  const s = await withPlatformFallback(platform, (p) => rest(env, "menu_snapshots", {
    method: "POST",
    prefer: "return=representation",
    body: [{
      dispensary_id: dispensaryId,
      platform: p,
      status,
      item_count: rows.length,
      duration_ms: result.durationMs,
      error_message: result.error ?? (result.status === "partial" ? "not every reference unit was found on this menu" : null),
      adapter_version: ADAPTER_VERSION[platform],
    }],
  }) as Promise<Array<{ id: string; scraped_at: string }>>);
  const snap = s.value[0];
  if (!snap?.id) throw new Error("menu_snapshots insert returned no row");
  const storedAs = s.storedAs;
  const migration = storedAs !== platform ? PLATFORM_MIGRATION[platform] : undefined;
  // Empty / error snapshots are recorded, items are not (never overwrite a good day with a bad one).
  if (status === "error" || rows.length === 0) return { snapshotId: snap.id, inserted: 0, storedAs, migration };

  // canonical_products on its unique key (brand, name, unit, pack count).
  const keyOf = (b: string, n: string, u: string) => `${b}::${n}::${u}::1`;
  const products = new Map<string, Record<string, unknown>>();
  for (const { c } of rows) {
    const def = REF_DEF[c.ref];
    const brandId = slugify(c.brand || "unknown");
    const pname = c.name.toLowerCase().replace(/\s+/g, " ").trim();
    products.set(keyOf(brandId, pname, def.canonicalUnit), {
      canonical_brand_id: brandId,
      product_name: pname,
      product_name_display: c.name,
      canonical_category: def.canonicalCategory,
      canonical_unit: def.canonicalUnit,
      unit_count: 1,
      default_thc_tier: def.thcTier,
      last_seen_at: snap.scraped_at,
    });
  }
  const upserted = (await rest(env, "canonical_products?on_conflict=canonical_brand_id,product_name,canonical_unit,unit_count", {
    method: "POST",
    prefer: "resolution=merge-duplicates,return=representation",
    body: [...products.values()],
  })) as Array<{ id: string; canonical_brand_id: string; product_name: string; canonical_unit: string }>;
  const idByKey = new Map(upserted.map((p) => [keyOf(p.canonical_brand_id, p.product_name, p.canonical_unit), p.id]));

  const items = rows.map(({ c, pretax, otd }) => {
    const def = REF_DEF[c.ref];
    const brandId = slugify(c.brand || "unknown");
    const pname = c.name.toLowerCase().replace(/\s+/g, " ").trim();
    return {
      snapshot_id: snap.id,
      dispensary_id: dispensaryId,
      scraped_at: snap.scraped_at,
      raw_name: c.name,
      raw_brand: c.brand,
      raw_category: c.category,
      raw_weight: c.weight,
      raw_price: c.regular,
      raw_sale_price: c.sale,
      raw_thc: c.thc,
      is_on_sale: c.sale != null,
      raw_payload: {
        puffprice_ref: c.ref,
        listing_slug: listing.slug,
        source_url: result.sourceUrl,
        platform: source.platform,
        platform_product_id: c.productId,
      },
      canonical_product_id: idByKey.get(keyOf(brandId, pname, def.canonicalUnit)) || null,
      canonical_brand_id: brandId,
      canonical_category: def.canonicalCategory,
      canonical_unit: def.canonicalUnit,
      unit_count: 1,
      thc_pct: c.thcPct,
      thc_tier: def.thcTier,
      price_pretax: pretax,
      price_out_the_door: otd,
      match_confidence: 1,
    };
  });
  let inserted = 0;
  for (let i = 0; i < items.length; i += 100) {
    await rest(env, "menu_items", { method: "POST", prefer: "return=minimal", body: items.slice(i, i + 100) });
    inserted += Math.min(100, items.length - i);
  }
  return { snapshotId: snap.id, inserted, storedAs, migration };
}
