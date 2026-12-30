// lib/goodPriceTowns.ts — server side of "Is this a good price?" (Dec 29, 2026).
// Today's menu reads per town, shaped for the browser tool (lib/goodPrice.ts).
// Used by /good-price and the top of /puff-price.
import { getCheapestBoard, cleanProduct, REF_UNITS } from "./menuPrices";
import { CENTRAL_IL_PUBLIC_CITIES } from "./constants/regions";
import { findCityRates } from "./taxRates";
import { townRef, type GoodPriceTown, type GoodPriceRef, type RefUnit } from "./goodPrice";
import { storesFromItems, type OneStopTown } from "./oneStop";
import { getRegionStoreCountsByCity } from "./waysToBuy";
import { cityCenter, milesBetween } from "./cityProfiles";
import { NEAR_MILES } from "./menuPrices";
import { CENTRAL_IL_CITIES } from "./constants/regions";
import { orderHref } from "./orderLink";

// Every licensed store within 15 miles (city center to city center, the board's rule), read or not.
export function allNearFrom(byCity: Record<string, number>) {
  return (slug: string) => {
    const a = cityCenter(slug);
    if (!a) return 0;
    return CENTRAL_IL_CITIES.reduce((n, c) => {
      const b = cityCenter(c.slug);
      return b && milesBetween(a, b) <= NEAR_MILES ? n + (byCity[c.name] || 0) : n;
    }, 0);
  };
}

/** Towns with a tax rate and at least one menu read within 15 miles today. */
export async function getGoodPriceTowns(): Promise<GoodPriceTown[]> {
  const cities = CENTRAL_IL_PUBLIC_CITIES.filter((c) => findCityRates(c.slug));
  const [boards, byCity] = await Promise.all([
    Promise.all(cities.map((c) => getCheapestBoard({ nearCity: c.slug }).catch(() => null))),
    getRegionStoreCountsByCity().catch(() => ({}) as Record<string, number>),
  ]);
  const allNear = allNearFrom(byCity);
  return cities
    .map((c, i) => {
      const b = boards[i];
      // The store's own menu link is built here, on the server: lib/orderLink.ts reaches lib/menuPrices.ts, which browser code must not import.
      const refs = Object.fromEntries(
        REF_UNITS.map((r) => [r, townRef((b?.byRef[r] || []).map((it) => ({ ...it, order: orderHref(it) })))])
      ) as Record<RefUnit, GoodPriceRef>;
      return { slug: c.slug, name: c.name, refs, allStores: allNear(c.slug) };
    })
    .filter((t) => REF_UNITS.some((r) => t.refs[r].otds.length > 0));
}

/** Per town, each store within 15 miles with its cheapest per size today ("One stop"). */
export async function getOneStopTowns(): Promise<OneStopTown[]> {
  const cities = CENTRAL_IL_PUBLIC_CITIES.filter((c) => findCityRates(c.slug));
  const [boards, byCity] = await Promise.all([
    Promise.all(cities.map((c) => getCheapestBoard({ nearCity: c.slug }).catch(() => null))),
    getRegionStoreCountsByCity().catch(() => ({}) as Record<string, number>),
  ]);
  const allNear = allNearFrom(byCity);
  return cities
    .map((c, i) => ({ slug: c.slug, name: c.name, allStores: allNear(c.slug), stores: storesFromItems(REF_UNITS.flatMap((r) => boards[i]?.byRef[r] || []).map((it) => ({ ...it, product: cleanProduct(it.product, it.brand) || it.product }))) }))
    .filter((t) => t.stores.length > 0);
}
