// lib/brandShelf.ts: the shelf rows behind the brand demo (lib/brandReport.ts).
// Server-only (service key), the same read as lib/priceBoard.ts: each store's
// newest good menu read in the last 36 hours, one request per store (the API
// caps a response at 1,000 rows). Responses are cached 15 minutes. Only live
// PuffPrice stores count (master_listings, project_tag=green).
import { REF_DEF, MENU_FRESH_HOURS } from "./menuPrices";
import { orderHref } from "./orderLink";
import { signStoreLink, storeLinkQuery } from "./storeLink";
import type { ShelfRow, ShelfStore, ShelfRef } from "./brandReport";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hnbjufmtmrhexmdrfubw.supabase.co";
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY || "";
const H = { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` };
const CACHE: RequestInit = { next: { revalidate: 900, tags: ["menu-prices"] } };

type Item = {
  raw_name: string | null;
  raw_brand: string | null;
  raw_price: number | null;
  is_on_sale: boolean | null;
  price_pretax: number | null;
  canonical_product_id: string | null;
  canonical_brand_id: string | null;
  thc_pct?: number | null;
  slug: string | null;
  ref: string | null;
  src?: string | null;
};

export type Shelf = { rows: ShelfRow[]; stores: ShelfStore[] };

/** Every priced eighth / 1g cart / 100mg gummies row on the menus we read now. */
export async function getShelf(): Promise<Shelf> {
  if (!SERVICE) return { rows: [], stores: [] };
  try {
    const since = new Date(Math.floor((Date.now() - MENU_FRESH_HOURS * 3_600_000) / 900_000) * 900_000).toISOString();
    const sr = await fetch(
      `${SUPABASE_URL}/rest/v1/menu_snapshots?select=id,dispensary_id,scraped_at&status=eq.ok&scraped_at=gte.${encodeURIComponent(since)}&order=scraped_at.desc&limit=1000`,
      { headers: H, ...CACHE }
    );
    if (!sr.ok) return { rows: [], stores: [] };
    const snaps = (await sr.json()) as { id: string; dispensary_id: string; scraped_at: string }[];
    const newest = new Map<string, { id: string; at: string }>();
    for (const s of Array.isArray(snaps) ? snaps : []) if (s?.dispensary_id && !newest.has(s.dispensary_id)) newest.set(s.dispensary_id, { id: s.id, at: s.scraped_at });
    const perStore = await Promise.all(
      [...newest.entries()].map(async ([disp, snap]) => {
        try {
          const r = await fetch(
            `${SUPABASE_URL}/rest/v1/menu_items?select=raw_name,raw_brand,raw_price,is_on_sale,price_pretax,canonical_product_id,canonical_brand_id,thc_pct,` +
              `slug:raw_payload->>listing_slug,ref:raw_payload->>puffprice_ref,src:raw_payload->>source_url` +
              `&dispensary_id=eq.${disp}&snapshot_id=eq.${snap.id}&price_pretax=not.is.null&limit=1000`,
            { headers: H, ...CACHE }
          );
          const items = r.ok ? ((await r.json()) as Item[]) : [];
          return { at: snap.at, items: Array.isArray(items) ? items : [] };
        } catch {
          return { at: snap.at, items: [] as Item[] };
        }
      })
    );
    const slugs = [...new Set(perStore.flatMap((p) => p.items.map((i) => i.slug)).filter((s): s is string => !!s))];
    if (!slugs.length) return { rows: [], stores: [] };
    const lr = await fetch(
      `${SUPABASE_URL}/rest/v1/master_listings?select=slug,name,city&project_tag=eq.green&is_active=eq.true&slug=in.(${slugs.map(encodeURIComponent).join(",")})`,
      { headers: H, ...CACHE }
    );
    const listings = lr.ok ? ((await lr.json()) as { slug: string; name: string | null; city: string | null }[]) : [];
    const live = new Map(listings.filter((l) => l.name && l.city).map((l) => [l.slug, l]));

    const stores = new Map<string, ShelfStore>();
    const rows: ShelfRow[] = [];
    for (const p of perStore) {
      for (const i of p.items) {
        const l = i.slug ? live.get(i.slug) : undefined;
        const ref = i.ref as ShelfRef | null;
        if (!l || !ref || !REF_DEF[ref]) continue;
        if (!stores.has(l.slug)) stores.set(l.slug, { slug: l.slug, store: l.name!, city: l.city!, checkedAt: p.at, menuUrl: null });
        const st = stores.get(l.slug)!;
        if (!st.menuUrl && i.src) st.menuUrl = orderHref({ ref, sourceUrl: i.src });
        const pretax = Number(i.price_pretax);
        const regular = Number(i.raw_price ?? pretax);
        const [lo, hi] = REF_DEF[ref].band;
        if (!(pretax >= lo && pretax <= hi) || !(regular >= pretax)) continue; // same sanity band as the price pages
        rows.push({
          slug: l.slug,
          ref,
          brandId: String(i.canonical_brand_id || "unknown"),
          brand: String(i.raw_brand || ""),
          product: String(i.raw_name || "").trim(),
          productId: i.canonical_product_id,
          regular,
          pretax,
          onSale: !!i.is_on_sale && pretax < regular,
          thcPct: i.thc_pct == null ? null : Number(i.thc_pct),
          src: i.src ?? null,
        });
      }
    }
    return { rows, stores: [...stores.values()] };
  } catch {
    return { rows: [], stores: [] };
  }
}

/** A brand's private report link (signed like store links, under "brand:"). Null with no secret. */
export async function brandReportUrl(brandId: string, opts: { days?: number | null } = {}): Promise<string | null> {
  const expiresAt = opts.days && opts.days > 0 ? new Date(Date.now() + opts.days * 86400000) : null;
  const p = await signStoreLink(`brand:${brandId}`, { expiresAt });
  return p ? `https://www.puffprice.com/for-brands/${encodeURIComponent(brandId)}${storeLinkQuery(p)}` : null;
}
