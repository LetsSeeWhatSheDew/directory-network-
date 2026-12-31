// lib/dealMoneyHome.ts
// Pile: plumbing
// =============================================================================
// The homepage's deal tickets get one honest money label each (Dec 30, 2026).
// Matthew: "it's also a disservice that there's no dollar amount on any other
// cards. It's just a percentage off." Claude 2's lib/scraper/dealMoney.ts
// decides the words (SHELF PRICE · $X · BEFORE TAX / PUFF PRICE · $X · TAX IN /
// "2 for $100 · before tax" / "Item prices vary" ...); this file feeds it, on
// the server only: each deal's own line from deal_details and the store's
// products from its latest good menu read (store_products, last 36 hours;
// the table is private, so the service key is needed). Without the key (test
// fixtures) or without a detail row, dealMoney still reads the deal's own
// title, so a "$25 eighths" deal keeps its shelf price.
// Cached per store for 15 minutes, like the homepage itself.
// =============================================================================

import { unstable_cache } from "next/cache";
import { dealMoney, type DealSize, type MoneyKind } from "./scraper/dealMoney";
import type { StatedPrice } from "./scraper/dealDetail";
import type { StoreProduct } from "./scraper/storeProducts";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hnbjufmtmrhexmdrfubw.supabase.co";
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY || "";
const FRESH_HOURS = 36;
const PAGE = 1000;
const MAX_ROWS = 5000; // one store's products; a bigger answer is a bad read, not a menu

export type CardMoney = {
  kind: MoneyKind; lines: string[]; puffPrice: number | null; shelfPrice: number | null; thcNote?: string | null;
  /** The item's size, when one is known (the top pick compares one size: lib/cheapestDeal). */
  size?: DealSize | null;
  /** Where the figure came from: the store's menu, or the deal's own words. */
  source?: "menu_special" | "menu_sale" | "deal_words" | null;
  /** When the store's menu behind a menu figure was read (ISO), else null. */
  readAt?: string | null;
};

type DetailRow = { deal_id: string; store_text: string; fine_print: string | null; stated_prices: StatedPrice[] | null; sold_out: boolean | null };

const PRODUCT_COLS =
  "product_key,store_product_id,name,brand,category,subcategory,strain_type,size_text,grams,mg_total,pack_count,thc_text,cbd_text,price_regular,price_sale,price_medical,sale_note,in_stock,qty,product_url,last_seen_at";

async function get<T>(path: string): Promise<T[] | null> {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` }, cache: "no-store" });
    if (!r.ok) return null;
    return (await r.json()) as T[];
  } catch {
    return null;
  }
}

async function readStore(slug: string): Promise<{ details: DetailRow[]; products: StoreProduct[]; readAt: string | null }> {
  if (!SERVICE || !slug) return { details: [], products: [], readAt: null };
  const s = encodeURIComponent(slug);
  const details =
    (await get<DetailRow>(`deal_details?select=deal_id,store_text,fine_print,stated_prices,sold_out&listing_slug=eq.${s}&project_tag=eq.green&limit=${PAGE}`)) || [];
  const since = encodeURIComponent(new Date(Date.now() - FRESH_HOURS * 3600 * 1000).toISOString());
  const products: StoreProduct[] = [];
  let readAt: string | null = null;
  for (let off = 0; off < MAX_ROWS; off += PAGE) {
    const rows = await get<Omit<StoreProduct, "image_url" | "description" | "raw"> & { last_seen_at?: string | null }>(
      `store_products?select=${PRODUCT_COLS}&listing_slug=eq.${s}&project_tag=eq.green&last_seen_at=gte.${since}&order=product_key.asc&limit=${PAGE}&offset=${off}`
    );
    if (!rows) return { details, products: [], readAt: null }; // a failed page never leaves half a menu
    for (const r of rows) if (r.last_seen_at && (!readAt || r.last_seen_at > readAt)) readAt = r.last_seen_at;
    products.push(...rows.map(({ last_seen_at: _seen, ...p }) => ({ ...p, image_url: null, description: null, raw: null })));
    if (rows.length < PAGE) break;
  }
  return { details, products, readAt };
}

const cachedStore = unstable_cache(readStore, ["deal-money-store-v2"], { revalidate: 900, tags: ["menu-prices"] });

type MoneyDeal = { category?: string | null; deal_id?: string | null; deal_title?: string | null; title?: string | null; listing_slug?: string | null; slug?: string | null; city?: string | null };

/** The same deals, each carrying `money` (kind + the card's lines). */
export async function withDealMoney<T extends MoneyDeal>(deals: T[]): Promise<(T & { money?: CardMoney })[]> {
  if (!deals.length) return deals;
  const slugs = [...new Set(deals.map((d) => d.listing_slug || d.slug || "").filter(Boolean))];
  const stores = new Map<string, { details: Map<string, DetailRow>; products: StoreProduct[]; readAt: string | null }>();
  await Promise.all(
    slugs.map(async (slug) => {
      let got: { details: DetailRow[]; products: StoreProduct[]; readAt: string | null } = { details: [], products: [], readAt: null };
      try {
        got = await cachedStore(slug);
      } catch {
        // keep the empty read: the deal's own words still count
      }
      stores.set(slug, { details: new Map(got.details.map((r) => [r.deal_id, r])), products: got.products, readAt: got.readAt ?? null });
    })
  );
  const kinds: Record<string, number> = {};
  const out = deals.map((d) => {
    const slug = d.listing_slug || d.slug || "";
    const title = d.deal_title || d.title || "";
    if (!title) return d;
    const store = stores.get(slug);
    const det = d.deal_id ? store?.details.get(d.deal_id) : undefined;
    try {
      const m = dealMoney({
        dealName: title,
        storeText: det?.store_text ?? title,
        finePrint: det?.fine_print ?? null,
        statedPrices: det ? det.stated_prices || [] : undefined,
        soldOut: det?.sold_out ?? null,
        category: d.category ?? null,
        products: store?.products || [],
        city: d.city || "",
        storeSlug: slug || null,
      });
      kinds[m.kind] = (kinds[m.kind] || 0) + 1;
      const fromMenu = m.source === "menu_special" || m.source === "menu_sale";
      return {
        ...d,
        money: { kind: m.kind, lines: m.lines, puffPrice: m.puffPrice, shelfPrice: m.shelfPrice, thcNote: m.thcNote, size: m.size, source: m.source, readAt: fromMenu ? store?.readAt ?? null : null },
      };
    } catch {
      return d;
    }
  });
  console.log(`[deal-money] deals=${deals.length} stores=${slugs.length} ${Object.entries(kinds).map(([k, n]) => `${k}=${n}`).join(" ")}`);
  return out;
}
