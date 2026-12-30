// lib/menuPrices.ts
// =============================================================================
// Shelf prices for three reference units, read from each store's own online
// menu: an eighth of flower (3.5g), a 1g vape cartridge (not a disposable)
// and a 100mg pack of gummies.
//
// Writer: scripts/scrape-rendered-deals.ts (menu phase, lib/scraper/menuCapture.ts)
// writes menu_snapshots + menu_items rows — the menu-baseline pipeline tables
// (sql/menu-baseline-schema.sql on feat/menu-baseline-pipeline). Each row it
// writes carries raw_payload.puffprice_ref ("eighth" | "cart_1g" |
// "gummies_100mg") and raw_payload.listing_slug (the master_listings slug), so
// this reader needs only the anon-readable `latest_menu_items` view plus
// master_listings — never the RLS-protected `dispensaries` table.
//
// Methodology (docs/deal-data-policy.md): this is the "same size, any brand"
// rung — the lowest shelf price per store for one exact size in one category.
// Never a blended index. Out-the-door prices use lib/taxRates via lib/otd.
//
// HARD RULE: never invents a price. Any read error → empty result, and the
// page shows an honest empty state.
// =============================================================================

import { unstable_cache } from "next/cache";
import { cityCenter, milesBetween } from "./cityProfiles";
import { menuOtd } from "./otd";
import { CENTRAL_IL_CITIES } from "./constants/regions";

export type RefUnit = "eighth" | "cart_1g" | "gummies_100mg";

export const REF_UNITS: RefUnit[] = ["eighth", "cart_1g", "gummies_100mg"];

export const REF_DEF: Record<
  RefUnit,
  {
    label: string;          // "Eighth of flower"
    short: string;          // "eighth"
    size: string;           // "3.5g"
    canonicalCategory: "flower" | "vape" | "edible";
    canonicalUnit: string;  // menu_items.canonical_unit
    thcTier: "non_infused_le_35" | "non_infused_gt_35" | "infused";
    taxTier: "flower" | "concentrate" | "edible"; // lib/taxRates ThcTier
    band: [number, number]; // sanity band on the pre-tax price, USD
    taxNote: string;
  }
> = {
  eighth: {
    label: "Eighth of flower",
    short: "eighth",
    size: "3.5g",
    canonicalCategory: "flower",
    canonicalUnit: "3.5g",
    thcTier: "non_infused_le_35",
    taxTier: "flower",
    band: [10, 80],
    taxNote: "taxed as flower under 35% THC (10% state excise); infused flower and anything the menu lists above 35% THC is left out",
  },
  cart_1g: {
    label: "1g vape cartridge",
    short: "cart",
    size: "1g",
    canonicalCategory: "vape",
    canonicalUnit: "1g",
    thcTier: "non_infused_gt_35",
    taxTier: "concentrate",
    band: [10, 80],
    taxNote: "taxed at the 25% state excise tier for over 35% THC; carts the menu lists at 35% or under are left out, and a cart with no THC listed is assumed over 35%; disposables and pods are left out",
  },
  gummies_100mg: {
    label: "100mg of gummies",
    short: "gummies",
    size: "100mg",
    canonicalCategory: "edible",
    canonicalUnit: "100mg",
    thcTier: "infused",
    taxTier: "edible",
    band: [5, 40],
    taxNote: "taxed as an edible (20% state excise); only packs with 100mg THC in total",
  },
};

/** The rung-of-the-ladder label every surface shows with these numbers. */
export const RUNG_LABEL = "Same size, any brand — lowest price per store";

/** How long a store's latest menu read counts as "today". The reader runs
 *  several times a day; 36h tolerates one missed run, never shows last week. */
export const MENU_FRESH_HOURS = 36;

/** Stores within this many miles of a city count as "near" it. */
export const NEAR_MILES = 15;

// City centers live in lib/cityProfiles (shared with the homepage orb).
export { cityCenter };

export function cityName(slug: string): string | null {
  return CENTRAL_IL_CITIES.find((c) => c.slug === slug)?.name || null;
}

export const citySlugOf = (city: string | null | undefined) =>
  String(city || "").trim().toLowerCase().replace(/\s+/g, "-");

// -----------------------------------------------------------------------------
// Read side
// -----------------------------------------------------------------------------

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hnbjufmtmrhexmdrfubw.supabase.co";
const ANON =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhuYmp1Zm10bXJoZXhtZHJmdWJ3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ3NzQ3MTksImV4cCI6MjA4MDM1MDcxOX0.-HzY9AayfTnAKAEwKNovWgFCxdYJkwEPptzR7DHj300";
// menu_items / menu_snapshots are RLS-closed to anon, so the fast path
// (readRowsBySnapshot) needs the service key — server-only, the same pattern
// as lib/analyticsDb.ts and lib/priceBoard.ts. Without it, the anon-readable
// latest_menu_items view is the fallback (slow; see readRowsBySnapshot).
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY || "";
/** The anon key the board reads with, for its server helpers (lib/boardBundlesData.ts). */
export const BOARD_READ_KEY = ANON;

type MenuRow = {
  snapshot_id: string;
  dispensary_id: string;
  scraped_at: string;
  raw_name: string | null;
  raw_brand: string | null;
  raw_weight: string | null;
  raw_price: number | null;
  raw_sale_price: number | null;
  is_on_sale: boolean | null;
  price_pretax: number | null;
  price_out_the_door: number | null;
  thc_pct?: number | null;
  raw_payload: { puffprice_ref?: string; listing_slug?: string; source_url?: string; platform?: string; platform_product_id?: string } | null;
};

type ListingRow = { slug: string; name: string | null; city: string | null; lat?: number | null; lng?: number | null };

export type CheapestItem = {
  ref: RefUnit;
  listingSlug: string;
  storeName: string;
  city: string;
  citySlug: string;
  brand: string | null;
  product: string;
  weight: string | null;
  regular: number;           // shelf price before any sale, pre-tax
  pretax: number;            // what the shelf says today (sale if on sale)
  otd: number;               // out the door, this store's city
  onSale: boolean;
  checkedAt: string;         // ISO — when the store's menu was read
  sourceUrl: string | null;  // the store's own menu page
  milesFrom?: number;        // set when scoped to a city or an origin point
  lat?: number | null;       // the store's own point, when the listing has one
  lng?: number | null;
  /** The menu's THC % (carts/flower). null = the menu lists none; undefined = not read. */
  thcPct?: number | null;
  /** The store's menu system (dutchie, jane, treez...) and its id for the product. */
  platform?: string | null;
  productId?: string | null;
};

/** Dec 29, 2026: a cart whose menu lists no THC is taxed as over 35% (25%); say so on the row. */
export function thcAssumed(it: Pick<CheapestItem, "ref" | "thcPct">): boolean {
  return it.ref === "cart_1g" && it.thcPct === null;
}
export const THC_ASSUMED_LABEL = "THC not listed: taxed as over 35%";

export type CheapestBoard = {
  byRef: Record<RefUnit, CheapestItem[]>; // one row per store, cheapest first
  stores: number;                          // stores with any fresh menu data in scope
  newest: string | null;                   // newest checkedAt in scope
  oldest: string | null;
};

const EMPTY: CheapestBoard = { byRef: { eighth: [], cart_1g: [], gummies_100mg: [] }, stores: 0, newest: null, oldest: null };

// PostgREST caps every response at 1,000 rows (the project's max-rows), so a
// single request silently dropped most stores once 16 menus were read at once
// (Nov 10: 3,333 rows). Read in pages.
//
// Speed (Nov 29): the homepage spent ~3 s here on every visit. Each page of
// this view takes ~1 s, the pages ran one after another, and the URL carried
// a to-the-millisecond cutoff, so Next's data cache never matched and every
// visit went back to Supabase. Now: the cutoff moves once an hour (rounded
// toward fresher, so nothing older than MENU_FRESH_HOURS slips in), only the
// three payload fields we use are read, and pages 2+ run side by side once
// page 1 says how many rows there are.
const PAGE = 1000;
const MAX_PAGES = 20;
const HOUR = 3600_000;

type SlimRow = Omit<MenuRow, "raw_payload" | "dispensary_id" | "raw_sale_price"> & {
  slug: string | null;
  ref: string | null;
  src: string | null;
  plat?: string | null;
  pid?: string | null;
};

const ROW_SELECT =
  `select=snapshot_id,scraped_at,raw_name,raw_brand,raw_weight,raw_price,is_on_sale,price_pretax,price_out_the_door,thc_pct,` +
  `slug:raw_payload->>listing_slug,ref:raw_payload->>puffprice_ref,src:raw_payload->>source_url,plat:raw_payload->>platform,pid:raw_payload->>platform_product_id` +
  `&raw_payload->>puffprice_ref=in.(${REF_UNITS.join(",")})` +
  `&price_out_the_door=not.is.null`;
// The slow fallback view may not carry thc_pct: read it without.
const VIEW_SELECT = ROW_SELECT.replace("price_out_the_door,thc_pct,", "price_out_the_door,");
const ROW_ORDER = `&order=snapshot_id.asc,raw_name.asc,raw_weight.asc,price_out_the_door.asc`;

function freshSince(): string {
  return new Date(Math.ceil((Date.now() - MENU_FRESH_HOURS * HOUR) / HOUR) * HOUR).toISOString();
}

/**
 * Dec 12: latest_menu_items (DISTINCT ON over all of menu_items, 315k rows)
 * hits the anon statement timeout on every request, so /cheapest showed "No
 * menu prices yet" with ~5,000 fresh priced rows in the table. With the
 * service key, read the newest good snapshot per store from menu_snapshots
 * (small) and then only those snapshots' rows via the (dispensary_id,
 * snapshot_id) index: ~0.1 s instead of a timeout. Same rows the page used:
 * the board only ever kept each store's newest snapshot.
 */
async function readRowsBySnapshot(key: string, strict = false, until?: Date): Promise<MenuRow[] | null> {
  try {
    // With `until`, the window is the 36 hours before that moment (a past read).
    const from = until ? new Date(until.getTime() - MENU_FRESH_HOURS * HOUR).toISOString() : freshSince();
    const r = await fetch(
      `${SUPABASE_URL}/rest/v1/menu_snapshots?select=id,dispensary_id,scraped_at&status=eq.ok` +
        `&scraped_at=gte.${encodeURIComponent(from)}` +
        (until ? `&scraped_at=lte.${encodeURIComponent(until.toISOString())}` : "") +
        `&order=scraped_at.desc&limit=1000`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` }, next: { revalidate: 900, tags: ["menu-prices"] } }
    );
    if (!r.ok) return null;
    const snaps = (await r.json()) as { id: string; dispensary_id: string; scraped_at: string }[];
    if (!Array.isArray(snaps)) return null;
    const newest = new Map<string, string>();
    for (const sn of snaps) if (sn?.dispensary_id && !newest.has(sn.dispensary_id)) newest.set(sn.dispensary_id, sn.id);
    if (newest.size === 0) return [];
    const base =
      `${SUPABASE_URL}/rest/v1/menu_items?${ROW_SELECT}` +
      `&dispensary_id=in.(${[...newest.keys()].join(",")})` +
      `&snapshot_id=in.(${[...newest.values()].join(",")})` +
      `&canonical_product_id=not.is.null` +
      ROW_ORDER;
    return await readPaged(base, key, strict);
  } catch {
    return null;
  }
}

/** The view path: anon can read it, but it times out at today's table size. */
async function readRows(key: string, strict = false): Promise<MenuRow[] | null> {
  const base =
    `${SUPABASE_URL}/rest/v1/latest_menu_items?${VIEW_SELECT}` +
    `&scraped_at=gte.${encodeURIComponent(freshSince())}` +
    ROW_ORDER;
  return readPaged(base, key, strict);
}

// Each page gets one retry (a page can fail on one try and pass on the next).
// With `strict` (the monthly Price Check), a page that still fails voids the
// whole read: a frozen snapshot must not silently miss stores.
async function readPaged(base: string, key: string, strict = false): Promise<MenuRow[] | null> {
  const page = async (n: number, count = false): Promise<{ rows: SlimRow[]; total: number | null } | null> =>
    (await pageOnce(n, count)) ?? (await pageOnce(n, count));
  const pageOnce = async (n: number, count = false): Promise<{ rows: SlimRow[]; total: number | null } | null> => {
    const r = await fetch(`${base}&limit=${PAGE}&offset=${n * PAGE}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}`, ...(count ? { Prefer: "count=exact" } : {}) },
      next: { revalidate: 900, tags: ["menu-prices"] },
    });
    if (!r.ok) return null;
    const j = await r.json();
    if (!Array.isArray(j)) return null;
    const total = Number((r.headers.get("content-range") || "").split("/")[1]);
    return { rows: j as SlimRow[], total: Number.isFinite(total) ? total : null };
  };
  const toRow = (s: SlimRow): MenuRow => ({
    ...s,
    dispensary_id: "",
    raw_sale_price: null,
    raw_payload: { listing_slug: s.slug || undefined, puffprice_ref: s.ref || undefined, source_url: s.src || undefined, platform: s.plat || undefined, platform_product_id: s.pid || undefined },
  });
  try {
    const first = await page(0, true);
    if (!first) return null;
    const out = first.rows.map(toRow);
    if (first.rows.length < PAGE) return out;
    const pages = Math.min(MAX_PAGES, first.total != null ? Math.ceil(first.total / PAGE) : MAX_PAGES);
    if (first.total != null) {
      const rest = await Promise.all(Array.from({ length: pages - 1 }, (_, i) => page(i + 1)));
      if (strict && rest.some((p) => !p)) return null;
      for (const p of rest) if (p) out.push(...p.rows.map(toRow));
      if (strict && out.length !== first.total) return null;
      return out;
    }
    // No count came back: the old way, one page at a time until a short one.
    for (let n = 1; n < pages; n++) {
      const p = await page(n);
      if (!p) { if (strict) return null; break; }
      out.push(...p.rows.map(toRow));
      if (p.rows.length < PAGE) break;
    }
    return out;
  } catch {
    return null;
  }
}

async function readListings(slugs: string[]): Promise<ListingRow[]> {
  if (!slugs.length) return [];
  try {
    const r = await fetch(
      `${SUPABASE_URL}/rest/v1/master_listings?select=slug,name,city,lat,lng&project_tag=eq.green&is_active=eq.true&slug=in.(${slugs.map(encodeURIComponent).join(",")})`,
      { headers: { apikey: ANON, Authorization: `Bearer ${ANON}` }, next: { revalidate: 900, tags: ["listings"] } }
    );
    return r.ok ? await r.json() : [];
  } catch {
    return [];
  }
}

/** One store's cheapest item per reference unit, before any distance filter. */
export type StoreBest = Omit<CheapestItem, "milesFrom">;

/**
 * The heavy part of the board: read every fresh menu row (thousands, several
 * pages), keep each store's newest snapshot, and pick the lowest out-the-door
 * price per (unit, store). The answer is small (stores x 3 units) and the same
 * for every visitor, so it is cached for 15 minutes (tag "menu-prices"); the
 * per-visitor distance filter in getCheapestBoard is cheap. Dec 27, 2026: the
 * home page ran the full read on every visit and pushed the Vercel Hobby
 * account past its Fluid Active CPU limit (site paused Dec 19).
 */
async function computeStoreBests(strict = false, until?: Date): Promise<StoreBest[]> {
  let rows = SERVICE ? await readRowsBySnapshot(SERVICE, strict, until) : null;
  if (!until && (rows === null || rows.length === 0)) rows = await readRows(ANON, strict);
  if (!rows || rows.length === 0) return [];

  // Only each store's newest snapshot: an item missing from the latest read
  // is sold out or delisted, and latest_menu_items would otherwise keep
  // showing its last-seen row.
  const newestSnap = new Map<string, { id: string; at: string }>();
  for (const r of rows) {
    const slug = r.raw_payload?.listing_slug;
    if (!slug) continue;
    const cur = newestSnap.get(slug);
    if (!cur || r.scraped_at > cur.at) newestSnap.set(slug, { id: r.snapshot_id, at: r.scraped_at });
  }
  const listings = await readListings([...newestSnap.keys()]);
  const listingBySlug = new Map(listings.map((l) => [l.slug, l]));

  const best = new Map<string, StoreBest>(); // `${ref}|${slug}`
  for (const r of rows) {
    const slug = r.raw_payload?.listing_slug;
    const ref = r.raw_payload?.puffprice_ref as RefUnit | undefined;
    if (!slug || !ref || !REF_DEF[ref]) continue;
    if (newestSnap.get(slug)?.id !== r.snapshot_id) continue;
    const l = listingBySlug.get(slug);
    if (!l || !l.name || !l.city) continue; // not a live PuffPrice store
    // Dec 29, 2026: a cart listed at 35% THC or under is taxed at 10%, not 25%.
    if (ref === "cart_1g" && r.thc_pct != null && Number(r.thc_pct) <= 35) continue;
    const pretax = Number(r.price_pretax);
    // Refigured from the shelf price with today's tax rule (lib/otd menuOtd).
    const otd = menuOtd(pretax, REF_DEF[ref].taxTier, l.city, slug, Number(r.price_out_the_door)) ?? NaN;
    const regular = Number(r.raw_price);
    const [lo, hi] = REF_DEF[ref].band;
    if (!(pretax >= lo && pretax <= hi) || !(otd > pretax) || !(regular >= pretax)) continue; // belt and braces
    const item: StoreBest = {
      ref,
      listingSlug: slug,
      storeName: l.name,
      city: l.city,
      citySlug: citySlugOf(l.city),
      brand: r.raw_brand,
      product: String(r.raw_name || "").trim(),
      weight: r.raw_weight,
      regular,
      pretax,
      otd,
      onSale: !!r.is_on_sale && pretax < regular,
      checkedAt: r.scraped_at,
      sourceUrl: r.raw_payload?.source_url || null,
      thcPct: r.thc_pct === undefined ? undefined : r.thc_pct == null ? null : Number(r.thc_pct),
      platform: r.raw_payload?.platform || null,
      productId: r.raw_payload?.platform_product_id || null,
      lat: l.lat != null && Number.isFinite(Number(l.lat)) ? Number(l.lat) : null,
      lng: l.lng != null && Number.isFinite(Number(l.lng)) ? Number(l.lng) : null,
    };
    const k = `${ref}|${slug}`;
    const cur = best.get(k);
    if (!cur || item.otd < cur.otd) best.set(k, item);
  }
  return [...best.values()];
}

// The shared, cached copy. `strict` reads (the monthly Price Check freeze)
// skip it and always read fresh. An empty answer (a failed read) is not kept
// for 15 minutes: it is re-read on the next request.
const cachedStoreBests = unstable_cache(
  async () => {
    const out = await computeStoreBests(false);
    if (out.length === 0) throw new Error("menu read empty");
    return out;
  },
  ["menu-store-bests-v1"],
  { revalidate: 900, tags: ["menu-prices"] }
);

/** Each store's cheapest eighth / cart / gummies as its menu read in the 36
 *  hours before `until` (e.g. a week ago). Service key only; [] if none. */
export async function getStoreBestsAt(until: Date): Promise<StoreBest[]> {
  try {
    return await computeStoreBests(false, until);
  } catch {
    return [];
  }
}

async function getStoreBests(strict = false): Promise<StoreBest[]> {
  if (strict) return computeStoreBests(true);
  try {
    return await cachedStoreBests();
  } catch {
    return computeStoreBests(false);
  }
}

/**
 * Lowest out-the-door price per store for each reference unit, from each
 * store's most recent menu read (within MENU_FRESH_HOURS). With `nearCity`,
 * only stores within NEAR_MILES of that city are included.
 */
export async function getCheapestBoard(
  opts: { nearCity?: string; origin?: { lat: number; lng: number } | null; strict?: boolean } = {}
): Promise<CheapestBoard> {
  const bests = await getStoreBests(opts.strict);
  if (bests.length === 0) return EMPTY;

  // With `origin` (a phone's GPS point or a city center), distance runs from
  // that point to the store's own lat/lng (city center when the store has
  // none): the same points lib/exhale.ts milesTo uses for deals, so a store
  // shows the same miles everywhere on a page. Without it, `nearCity` keeps
  // the older city-center-to-city-center filter the /cheapest pages use.
  const origin = opts.origin ?? null;
  const center = origin ? null : opts.nearCity ? cityCenter(opts.nearCity) : null;
  if (!origin && opts.nearCity && !center) return EMPTY;

  const all: CheapestItem[] = [];
  for (const b of bests) {
    let milesFrom: number | undefined;
    if (origin) {
      const p = b.lat != null && b.lng != null ? { lat: b.lat, lng: b.lng } : cityCenter(b.citySlug);
      if (!p) continue;
      milesFrom = Math.round(milesBetween(origin, p) * 10) / 10;
      if (milesFrom > NEAR_MILES) continue;
    } else if (center) {
      const c = cityCenter(b.citySlug);
      if (!c) continue;
      milesFrom = Math.round(milesBetween(center, c) * 10) / 10;
      if (milesFrom > NEAR_MILES) continue;
    }
    all.push({ ...b, milesFrom });
  }

  const byRef = { eighth: [], cart_1g: [], gummies_100mg: [] } as Record<RefUnit, CheapestItem[]>;
  for (const it of all) byRef[it.ref].push(it);
  for (const k of REF_UNITS) byRef[k].sort((a, b) => a.otd - b.otd || a.storeName.localeCompare(b.storeName));
  const storeSet = new Set(all.map((i) => i.listingSlug));
  const times = all.map((i) => i.checkedAt).sort();
  return { byRef, stores: storeSet.size, newest: times[times.length - 1] || null, oldest: times[0] || null };
}

/** Stores with fresh menu data within NEAR_MILES of each scope city (for the
 *  sitemap / noindex rule: a city page is indexed at 2+ stores). */
export function storesNearEachCity(board: CheapestBoard): Record<string, number> {
  const stores = new Map<string, string>(); // listingSlug -> citySlug
  for (const r of REF_UNITS) for (const it of board.byRef[r]) stores.set(it.listingSlug, it.citySlug);
  const out: Record<string, number> = {};
  for (const c of CENTRAL_IL_CITIES) {
    const center = cityCenter(c.slug);
    let n = 0;
    if (center) for (const cs of stores.values()) { const p = cityCenter(cs); if (p && milesBetween(center, p) <= NEAR_MILES) n++; }
    out[c.slug] = n;
  }
  return out;
}

// Words that stay in capitals when a shouted menu name is re-cased.
const KEEP_CAPS = new Set(["OG", "GMO", "THC", "CBD", "CBN", "CBG", "AIO", "RSO", "BHO", "FSHO", "GSC", "NGW", "RYTHM", "IL", "XL", "XXL", "LA", "SFV", "MAC", "ZKZ"]);
// Menu fields that only repeat the category, not the product.
const GENERIC_PART = /^(flower|cartridge|cart|vape|vape cartridge|pod|edible|edibles|gummies|gummy|pre-?roll|concentrate|indica|sativa|hybrid)$/i;
const WEIGHT_PART = /^\(?\d+(\.\d+)?\s*(g|mg|oz|gram|grams)\)?$/i;

function recase(s: string): string {
  if (/[a-z]/.test(s) || !/[A-Z].*[A-Z]/.test(s)) return s; // has lowercase already, or nothing to fix
  return s.replace(/[A-Za-z0-9'’.]+/g, (w) => {
    const bare = w.replace(/['’.]/g, "");
    if (KEEP_CAPS.has(bare)) return w;
    if (/\d/.test(w)) return w.toLowerCase(); // 10PK -> 10pk
    return w.charAt(0) + w.slice(1).toLowerCase();
  });
}

/** A brand as people say it: "BETTY'S EDDIES" -> "Betty's Eddies"; "RYTHM" stays. */
export function cleanBrand(brand: string | null | undefined): string | null {
  const b = String(brand || "").trim();
  return b ? recase(b) : null;
}

/**
 * A menu item name fit to read aloud. Menus pack "BRAND | 3.5G | STRAIN" into
 * one field and some shout it in capitals. Drops the parts that repeat the
 * brand, the size or the category, and re-cases all-caps names.
 */
export function cleanProduct(name: string | null | undefined, brand?: string | null): string {
  const raw = String(name || "").trim();
  if (!raw) return "";
  const b = String(brand || "").trim().toLowerCase();
  const parts = raw
    .split(/\s*\|\s*/)
    .map((p) => p.replace(/\s+[-–]\s*\d+(\.\d+)?\s*(g|mg|oz)$/i, "").trim()) // "Graffiti - 3.5 g"
    .filter(Boolean);
  const kept = parts.filter((p) => !WEIGHT_PART.test(p) && !GENERIC_PART.test(p) && p.toLowerCase() !== b);
  return recase((kept.length ? kept : parts).join(" · "));
}

export const money = (n: number) => `$${n.toFixed(2)}`;

/** "Fri 7:14 AM" in Central time. */
export function checkedLabel(iso: string): string {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  return d.toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: "America/Chicago" });
}
