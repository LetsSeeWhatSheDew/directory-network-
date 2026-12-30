// lib/productFinderData.ts: server side of "Find this product" (Dec 30, 2026).
// The shelf rows we already read for the store and brand reports (getShelf,
// cached 15 minutes), shaped for the browser tool (lib/productFinder.ts). The
// store's own menu link is built here: lib/orderLink.ts reaches
// lib/menuPrices.ts, which browser code must not import.
import { getShelf } from "./brandShelf";
import { menuOtd } from "./otd";
import { REF_DEF, NEAR_MILES, cleanProduct } from "./menuPrices";
import { orderHref } from "./orderLink";
import { CENTRAL_IL_PUBLIC_CITIES } from "./constants/regions";
import { findCityRates } from "./taxRates";
import { cityCenter, milesBetween } from "./cityProfiles";
import { getRegionStoreCountsByCity } from "./waysToBuy";
import { allNearFrom } from "./goodPriceTowns";
import { buildFinder, type FinderData, type FinderStore } from "./productFinder";

export async function getFinderData(): Promise<FinderData> {
  const [shelf, byCity] = await Promise.all([
    getShelf().catch(() => ({ rows: [], stores: [] })),
    getRegionStoreCountsByCity().catch(() => ({}) as Record<string, number>),
  ]);
  const stores: FinderStore[] = shelf.stores
    .map((s) => ({ slug: s.slug, name: s.store, city: s.city, readAt: s.checkedAt }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const built = buildFinder(shelf.rows, stores, {
    otdOf: (r, s) => menuOtd(r.pretax, REF_DEF[r.ref].taxTier, s.city, s.slug),
    hrefOf: (r) => (r.src ? orderHref({ ref: r.ref, sourceUrl: r.src }) : null),
    clean: (product, brand) => cleanProduct(product, brand),
  });
  const allNear = allNearFrom(byCity);
  const towns = CENTRAL_IL_PUBLIC_CITIES.filter((c) => findCityRates(c.slug))
    .map((c) => {
      const center = cityCenter(c.slug);
      const near = built.stores
        .map((s, i) => ({ i, at: cityCenter(s.city) }))
        .filter((x) => center && x.at && milesBetween(center, x.at) <= NEAR_MILES)
        .map((x) => x.i);
      return { slug: c.slug, name: c.name, near, allStores: allNear(c.slug) };
    })
    .filter((t) => t.near.length > 0);
  return { ...built, towns };
}
