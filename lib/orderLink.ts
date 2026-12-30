// lib/orderLink.ts: "Order on their menu" (Matthew, Dec 29, 2026: "Order this
// product on the store's own menu, count the taps, add them to the store
// report"; the idea came from Olivia).
//
// PuffPrice never takes the order or the money. The link opens the STORE'S
// OWN online menu, where the shopper orders and pays the store, same as
// today. Never a marketplace (Leafly, Weedmaps, dutchie.com, iheartjane.com...).
//
// The menu reader saves one menu page per store, not a page per product, so:
//   * Dutchie store menus (/stores/<store>/products/...) open at the right
//     size, cheapest first (flower eighths, 1g vapes, gummies; checked on
//     NOXX Dec 29, 2026).
//   * Every other menu opens at the page we read; the row names the product.
// Treez (Trinity) saves each product's own page path, but its site sits
// behind an age gate we didn't click through, so those links aren't proven
// yet and aren't used.
import type { RefUnit } from "./menuPrices";

const MARKETPLACES = /(^|\.)(leafly\.com|weedmaps\.com|dutchie\.com|iheartjane\.com|jane\.com|eaze\.com|allbud\.com)$/i;

const DUTCHIE_SIZE: Record<RefUnit, string> = {
  eighth: "/flower?sortby=pricelowtohigh&weight=1-8oz",
  cart_1g: "/vaporizers?sortby=pricelowtohigh&weight=1g",
  gummies_100mg: "/edibles?subcategory=gummies&sortby=pricelowtohigh",
};

export type OrderItem = { ref: RefUnit; sourceUrl: string | null; platform?: string | null };

/** The store's own menu page for this item, or null when we have none we trust. */
export function orderHref(it: OrderItem): string | null {
  if (!it.sourceUrl) return null;
  let u: URL;
  try {
    u = new URL(it.sourceUrl);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  if (MARKETPLACES.test(u.hostname)) return null;
  const dutchie = u.pathname.match(/^(\/stores\/[^/]+)\/products(?:\/|$)/);
  if (it.platform === "dutchie" && dutchie) return `${u.origin}${dutchie[1]}/products${DUTCHIE_SIZE[it.ref]}`;
  return u.toString();
}

/** The tap's source label, e.g. "compare_cart_1g" (lib/trackEvent.ts keeps [A-Za-z0-9._-]). */
export const orderFrom = (where: string, ref: RefUnit) => `${where}_${ref}`;

export const ORDER_LABEL = "Order on their menu";
export const ORDER_TITLE = (store: string, product: string) =>
  `Opens ${store}'s own menu. You order and pay the store; look for ${product}.`;
