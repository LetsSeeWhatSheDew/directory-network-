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
import { dealMoney, type MoneyKind } from "./scraper/dealMoney";
import type { StatedPrice } from "./scraper/dealDetail";
import type { StoreProduct } from "./scraper/storeProducts";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hnbjufmtmrhexmdrfubw.supabase.co";
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY || "";
const FRESH_HOURS = 36;
const PAGE = 1000;
const MAX_ROWS = 5000; // one store's products; a bigger answer is a bad read, not a menu

export type CardMoney = { kind: MoneyKind; lines: string[]; puffPrice: number | null; shelfPrice: number | null; thcNote?: string | null };

type DetailRow = { deal_id: string; store_text: string; fine_print: string | null; stated_prices: StatedPrice[] | null; sold_out: boolean | null };

const PRODUCT_COLS =
  "product_key,store_product_id,name,brand,category,subcategory,strain_type,size_text,grams,mg_total,pack_count,thc_text,cbd_text,price_regular,price_sale,price_medical,sale_note,in_stock,qty,product_url";

async function get<T>(path: string): Promise<T[] | null> {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` }, cache: "no-store" });
    if (!r.ok) return null;
    return (await r.json()) as T[];
  } catch {
    return null;
  }
}

async function readStore(slug: string): Promise<{ details: DetailRow[]; products: StoreProduct[] }> {
  if (!SERVICE || !slug) return { details: [], products: [] };
  const s = encodeURIComponent(slug);
  const details =
    (await get<DetailRow>(`deal_details?select=deal_id,store_text,fine_print,stated_prices,sold_out&listing_slug=eq.${s}&project_tag=eq.green&limit=${PAGE}`)) || [];
  const since = encodeURIComponent(new Date(Date.now() - FRESH_HOURS * 3600 * 1000).toISOString());
  const products: StoreProduct[] = [];
  for (let off = 0; off < MAX_ROWS; off += PAGE) {
    const rows = await get<Omit<StoreProduct, "image_url" | "description" | "raw">>(
      `store_products?select=${PRODUCT_COLS}&listing_slug=eq.${s}&project_tag=eq.green&last_seen_at=gte.${since}&order=product_key.asc&limit=${PAGE}&offset=${off}`
    );
    if (!rows) return { details, products: [] }; // a failed page never leaves half a menu
    products.push(...rows.map((p) => ({ ...p, image_url: null, description: null, raw: null })));
    if (rows.length < PAGE) break;
  }
  return { details, products };
}

const cachedStore = unstable_cache(readStore, ["deal-money-store-v1"], { revalidate: 900, tags: ["menu-prices"] });

type MoneyDeal = { category?: string | null; deal_id?: string | null; deal_title?: string | null; title?: string | null; listing_slug?: string | null; slug?: string | null; city?: string | null };

/** The same deals, each carrying `money` (kind + the card's lines). */
export async function withDealMoney<T extends MoneyDeal>(deals: T[]): Promise<(T & { money?: CardMoney })[]> {
  if (!deals.length) return deals;
  const slugs = [...new Set(deals.map((d) => d.listing_slug || d.slug || "").filter(Boolean))];
  const stores = new Map<string, { details: Map<string, DetailRow>; products: StoreProduct[] }>();
  await Promise.all(
    slugs.map(async (slug) => {
      let got: { details: DetailRow[]; products: StoreProduct[] } = { details: [], products: [] };
      try {
        got = await cachedStore(slug);
      } catch {
        // keep the empty read: the deal's own words still count
      }
      stores.set(slug, { details: new Map(got.details.map((r) => [r.deal_id, r])), products: got.products });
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
      return { ...d, money: { kind: m.kind, lines: m.lines, puffPrice: m.puffPrice, shelfPrice: m.shelfPrice, thcNote: m.thcNote } };
    } catch {
      return d;
    }
  });
  console.log(`[deal-money] deals=${deals.length} stores=${slugs.length} ${Object.entries(kinds).map(([k, n]) => `${k}=${n}`).join(" ")}`);
  return out;
}
