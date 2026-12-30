// lib/menuDealTotals.ts (server only). Real out-the-door totals for percent
// deals, from the store's own menu (Dec 28, 2026, Matthew: "work out real
// totals from store menus"). "50% off Cresco Liquid Live Resin Cartridge" at
// NOXX + NOXX's menu listing that cart at $40 = a real total.
//
// Never a guess (Matthew Dec 27: "Real Totals please - keep it simple"):
//   * the deal must name a brand that is on THAT store's newest menu read
//     (36h) and at least one product word; sizes in the title must match;
//   * store-wide or brand-wide deals ("20% off all vapes"), "up to" deals and
//     anything matching more than MAX_ITEMS items get no total;
//   * if the menu already shows a sale price that doesn't equal the deal,
//     that item is skipped (we can't tell which price the counter uses);
//   * tax is the menu reader's own out-the-door ratio for that item.
//
// Brand-wide deals (Dec 29, Matthew picked "Show cheapest item"): "35% off
// ALL Ogeez! edibles" names no one product, so the total shown is the
// cheapest item of that brand (and that type, when the title names one) on
// the store's menu read, with its name. The menu reader only saves eighths,
// 1g carts and 100mg gummies, so it is the cheapest one WE READ, and the
// words on the page say so. A deal naming a type we don't read (pre-rolls,
// concentrates, drinks...) gets no total.
import { unstable_cache } from "next/cache";
import { menuOtd, tierOfCategory } from "./otd";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hnbjufmtmrhexmdrfubw.supabase.co";
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY || "";
const FRESH_HOURS = 36;
export const MAX_ITEMS = 15;

export type MenuItem = {
  raw_name: string | null;
  raw_brand: string | null;
  raw_weight: string | null;
  raw_price: number | null;
  price_pretax: number | null;
  price_out_the_door: number | null;
  thc_pct?: number | null;
  is_on_sale: boolean | null;
  scraped_at: string;
  canonical_category?: string | null; // "flower" | "vape" | "edible" (lib/menuPrices REF_DEF)
};
/** cheapest: set for brand-wide deals; the one item the total is for. */
export type MenuOtd = { low: number; high: number; items: number; checkedAt: string; cheapest?: { name: string; weight: string | null; brand: string } };

const STOP = new Set(
  "off the and all any select our for with sale deal deals percent get buy now today only plus from each per new item items product products special specials discount discounts your this that live day days week every".split(" ")
);
const SYN: Record<string, string> = {
  cartridge: "cart", cartridges: "cart", carts: "cart", vapes: "vape", gummy: "gummies", gummie: "gummies",
  prerolls: "preroll", "pre-roll": "preroll", "pre-rolls": "preroll", joints: "preroll", joint: "preroll",
  edibles: "edible", concentrates: "concentrate", flowers: "flower", disposables: "disposable", chews: "chew",
};
// Type words in a title -> the menu reader's category. Types it doesn't read
// mean no total at all.
const CAT: Record<string, string> = { edible: "edible", gummies: "edible", chew: "edible", vape: "vape", cart: "vape", disposable: "vape", flower: "flower" };
const NOT_READ = new Set("preroll concentrate concentrates wax badder shatter sauce diamonds tincture tinctures topical topicals beverage beverages drink drinks capsule capsules".split(" "));
// Words that just mean "the whole brand".
const WHOLE = new Set(["brand", "brands", "line", "lineup", "collection", "everything", "menu", "store", "entire", "whole"]);
const norm = (s: string | null | undefined) => String(s || "").toLowerCase().replace(/pre-rolls?/g, "preroll").replace(/[^a-z0-9./]+/g, " ").trim();
const words = (s: string) => norm(s).split(" ").filter(Boolean).map((w) => SYN[w] || w);

/** "1g", "0.5g", "3.5g", "100mg" found in a string. */
export function sizesIn(s: string | null | undefined): Set<string> {
  const out = new Set<string>();
  const t = String(s || "").toLowerCase();
  for (const m of t.matchAll(/(\d*\.?\d+)\s*(mg|g)\b/g)) out.add(`${Number(m[1])}${m[2]}`);
  if (/\b1\/8\b|\beighth\b/.test(t)) out.add("3.5g");
  if (/\bhalf gram\b/.test(t)) out.add("0.5g");
  return out;
}

const brandWords = (b: string) => words(b).filter((w) => w.length >= 2);

/** The menu brand named in the title (longest wins), or null. */
export function brandIn(title: string, brands: string[]): string | null {
  const t = ` ${words(title).join(" ")} `;
  let best: string | null = null;
  for (const b of brands) {
    const bw = brandWords(b);
    if (!bw.length || bw.join("").length < 3) continue;
    if (t.includes(` ${bw.join(" ")} `) && (!best || bw.join(" ").length > brandWords(best).join(" ").length)) best = b;
  }
  return best;
}

/** One item's out-the-door price after `pct` off, or null when it can't be told. */
export function itemTotal(it: MenuItem, pct: number): number | null {
  const reg = Number(it.raw_price), pre = Number(it.price_pretax), otd = Number(it.price_out_the_door);
  if (!(reg > 0 && pre > 0 && otd > pre)) return null;
  // Dec 29, 2026: a vape listed at 35% THC or under is taxed at 10%, not the 25% in its total.
  if (it.canonical_category === "vape" && it.thc_pct != null && Number(it.thc_pct) <= 35) return null;
  const mult = otd / pre;
  if (mult < 1.05 || mult > 1.6) return null;
  const want = reg * (1 - pct / 100);
  if (it.is_on_sale && pre < reg - 0.005) {
    // The menu already shows a sale: only trust it if it IS this deal.
    return Math.abs(pre - want) <= Math.max(0.02 * reg, 0.05) ? Math.round(otd * 100) / 100 : null;
  }
  return Math.round(want * mult * 100) / 100;
}

/** Match one percent deal against one store's menu. Pure. */
export function matchDeal(title: string, pct: number, items: MenuItem[]): MenuOtd | null {
  if (!title || !(pct > 0 && pct < 100) || /\bup to\b/i.test(title)) return null;
  const brands = [...new Set(items.map((i) => i.raw_brand || "").filter(Boolean))];
  const brand = brandIn(title, brands);
  if (!brand) return null;
  const bset = new Set(brandWords(brand));
  const sizes = sizesIn(title);
  const tokens = [...new Set(words(title).filter((w) => w.length >= 3 && !STOP.has(w) && !bset.has(w) && !/\d/.test(w)))];
  if (tokens.some((t) => NOT_READ.has(t))) return null; // a type the menu reader doesn't save
  const named = tokens.filter((t) => !CAT[t] && !WHOLE.has(t));
  if (!named.length) return cheapestOf(brand, sizes, tokens.filter((t) => CAT[t]).map((t) => CAT[t]), pct, items);
  const need = Math.min(2, tokens.length);
  const matched = items.filter((it) => {
    if (norm(it.raw_brand) !== norm(brand)) return false;
    if (sizes.size) {
      const own = sizesIn(`${it.raw_weight || ""} ${it.raw_name || ""}`);
      if (![...own].some((s) => sizes.has(s))) return false;
    }
    const iw = new Set(words(it.raw_name || ""));
    return tokens.filter((t) => iw.has(t)).length >= need;
  });
  if (!matched.length || matched.length > MAX_ITEMS) return null;
  const totals = matched.map((it) => itemTotal(it, pct)).filter((n): n is number => n != null);
  if (totals.length !== matched.length) return null; // one unclear item = no total
  return { low: Math.min(...totals), high: Math.max(...totals), items: matched.length, checkedAt: matched[0].scraped_at };
}

/** Brand-wide deal: the cheapest item of `brand` (of `cats`, if any) with a real total. */
function cheapestOf(brand: string, sizes: Set<string>, cats: string[], pct: number, items: MenuItem[]): MenuOtd | null {
  const pool = items.filter((it) => {
    if (norm(it.raw_brand) !== norm(brand)) return false;
    if (cats.length && !cats.includes(String(it.canonical_category || ""))) return false;
    if (sizes.size) {
      const own = sizesIn(`${it.raw_weight || ""} ${it.raw_name || ""}`);
      if (![...own].some((s) => sizes.has(s))) return false;
    }
    return !!it.raw_name;
  });
  let best: { it: MenuItem; total: number } | null = null;
  for (const it of pool) {
    const t = itemTotal(it, pct); // an item whose menu shows a different sale is skipped
    if (t != null && (!best || t < best.total)) best = { it, total: t };
  }
  if (!best) return null;
  return {
    low: best.total,
    high: best.total,
    items: pool.length,
    checkedAt: best.it.scraped_at,
    cheapest: { name: String(best.it.raw_name).trim(), weight: best.it.raw_weight ? String(best.it.raw_weight).trim() : null, brand },
  };
}

// ------------------------------------------------------------------ reads
async function get<T>(path: string): Promise<T | null> {
  if (!SERVICE) return null;
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` }, cache: "no-store" });
    if (!r.ok) return null;
    const j = await r.json();
    return Array.isArray(j) ? (j as T) : null;
  } catch {
    return null;
  }
}

async function readStoreMenu(slug: string): Promise<MenuItem[]> {
  if (!/^[a-z0-9-]+$/.test(slug)) return [];
  const d = await get<{ id: string; city: string | null }[]>(`dispensaries?select=id,city&slug=eq.${slug}&limit=1`);
  const id = d?.[0]?.id;
  const city = d?.[0]?.city ?? null;
  if (!id) return [];
  const since = new Date(Date.now() - FRESH_HOURS * 3600_000).toISOString();
  const s = await get<{ id: string }[]>(`menu_snapshots?select=id&dispensary_id=eq.${id}&status=eq.ok&scraped_at=gte.${encodeURIComponent(since)}&order=scraped_at.desc&limit=1`);
  const snap = s?.[0]?.id;
  if (!snap) return [];
  const out: MenuItem[] = [];
  for (let off = 0; off < 5000; off += 1000) {
    const rows = await get<MenuItem[]>(
      `menu_items?select=raw_name,raw_brand,raw_weight,raw_price,price_pretax,price_out_the_door,is_on_sale,scraped_at,canonical_category,thc_pct&dispensary_id=eq.${id}&snapshot_id=eq.${snap}&price_out_the_door=not.is.null&limit=1000&offset=${off}`
    );
    if (!rows) return [];
    // Refigured from the shelf price with today's tax rule (lib/otd menuOtd).
    out.push(...rows.map((r) => ({ ...r, price_out_the_door: menuOtd(r.price_pretax, tierOfCategory(r.canonical_category), city, slug, r.price_out_the_door) })));
    if (rows.length < 1000) break;
  }
  return out;
}

const cachedMenu = unstable_cache(async (slug: string) => readStoreMenu(slug), ["store-menu-v3"], { revalidate: 3600, tags: ["menu-prices"] });

type PctDeal = { deal_title?: string | null; title?: string | null; discount_value?: number | string | null; discount_unit?: string | null; discount_type?: string | null; listing_slug?: string | null; slug?: string | null };

function pctOf(d: PctDeal): number | null {
  const unit = String(d.discount_unit || "").toLowerCase();
  const type = String(d.discount_type || "").toLowerCase();
  const v = Number(d.discount_value);
  if (!(unit === "percent" || (!unit && type === "percentage"))) return null;
  return v > 0 && v < 100 ? v : null;
}

/** The same deals, each percent deal that matches its store's menu carrying `menu_otd`. */
export async function withMenuTotals<T extends PctDeal>(deals: T[]): Promise<(T & { menu_otd?: MenuOtd })[]> {
  if (!SERVICE || !deals.length) return deals;
  const slugs = [...new Set(deals.filter((d) => pctOf(d) != null).map((d) => d.listing_slug || d.slug || "").filter(Boolean))];
  const menus = new Map<string, MenuItem[]>();
  await Promise.all(
    slugs.map(async (s) => {
      try {
        menus.set(s, await cachedMenu(s));
      } catch {
        menus.set(s, []);
      }
    })
  );
  const out: (T & { menu_otd?: MenuOtd })[] = deals.map((d) => {
    const pct = pctOf(d);
    const items = menus.get(d.listing_slug || d.slug || "");
    if (pct == null || !items?.length) return d;
    const m = matchDeal(d.deal_title || d.title || "", pct, items);
    return m ? { ...d, menu_otd: m } : d;
  });
  if (deals.length <= 3 || process.env.MENU_OTD_LOG === "1") {
    // One line per call (deal page = 1 deal): why a deal did or didn't get a menu total.
    for (const d of out.slice(0, 3)) {
      const items = menus.get(d.listing_slug || d.slug || "") || [];
      const title = d.deal_title || d.title || "";
      const brand = brandIn(title, [...new Set(items.map((i) => i.raw_brand || "").filter(Boolean))]);
      const sample = brand ? items.filter((i) => norm(i.raw_brand) === norm(brand)).slice(0, 3).map((i) => `${i.raw_name}|${i.raw_weight}`).join(" ; ") : "";
      console.log(`[menu-otd] slug=${d.listing_slug || d.slug} menuItems=${items.length} brand=${brand ?? "none"} matched=${d.menu_otd ? d.menu_otd.items : 0} title="${title.slice(0, 60)}" sample="${sample.slice(0, 200)}"`);
    }
  } else {
    console.log(`[menu-otd] deals=${deals.length} stores=${slugs.length} withMenu=${[...menus.values()].filter((m) => m.length).length} matched=${out.filter((d) => d.menu_otd).length}`);
  }
  return out;
}
