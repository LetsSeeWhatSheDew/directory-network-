// lib/boardBundlesData.ts
// Pile: plumbing
// Server only. The live deals that can sit under a store's price on the /cheapest board (lib/boardBundles.ts
// decides which): active, not expired, seen on the store's own site within the board's menu window
// (MENU_FRESH_HOURS), and not shown sold out on the store's page (deal_details.sold_out, read with the service
// key when this server has it). Any failed read returns no bundles: the board then shows one pack, as before.
import { boardBundles, type BoardBundle, type BundleDeal } from "./boardBundles";
import { BOARD_READ_KEY as ANON, MENU_FRESH_HOURS, type CheapestBoard, REF_UNITS } from "./menuPrices";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hnbjufmtmrhexmdrfubw.supabase.co";
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY || "";

async function get<T>(path: string, key: string): Promise<T[] | null> {
  if (!key) return null;
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: { apikey: key, Authorization: `Bearer ${key}` }, next: { revalidate: 900 } });
    if (!r.ok) return null;
    return (await r.json()) as T[];
  } catch {
    return null;
  }
}

export async function getBoardBundles(board: CheapestBoard): Promise<Record<string, BoardBundle>> {
  const slugs = [...new Set(REF_UNITS.flatMap((r) => board.byRef[r].map((i) => i.listingSlug)))];
  if (!slugs.length) return {};
  const inList = slugs.map((s) => `"${s}"`).join(",");
  const now = new Date();
  const since = encodeURIComponent(new Date(now.getTime() - MENU_FRESH_HOURS * 3600 * 1000).toISOString());
  const nowIso = encodeURIComponent(now.toISOString());
  const deals = await get<BundleDeal>(
    `deals?select=id,listing_slug,title,category&project_tag=eq.green&is_active=eq.true&verified_at=gte.${since}&or=(expires_at.gt.${nowIso},expires_at.is.null)&listing_slug=in.(${inList})&limit=2000`,
    ANON
  );
  if (!deals) return {};
  const soldOut = new Set(
    ((await get<{ deal_id: string }>(`deal_details?select=deal_id&project_tag=eq.green&sold_out=eq.true&listing_slug=in.(${inList})&limit=2000`, SERVICE)) || []).map(
      (r) => r.deal_id
    )
  );
  return boardBundles(board, deals.filter((d) => !soldOut.has(d.id)));
}
