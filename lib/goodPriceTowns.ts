// lib/goodPriceTowns.ts — server side of "Is this a good price?" (Dec 29, 2026).
// Today's menu reads per town, shaped for the browser tool (lib/goodPrice.ts).
// Used by /good-price and the top of /puff-price.
import { getCheapestBoard, REF_UNITS } from "./menuPrices";
import { CENTRAL_IL_PUBLIC_CITIES } from "./constants/regions";
import { findCityRates } from "./taxRates";
import { townRef, type GoodPriceTown, type GoodPriceRef, type RefUnit } from "./goodPrice";

/** Towns with a tax rate and at least one menu read within 15 miles today. */
export async function getGoodPriceTowns(): Promise<GoodPriceTown[]> {
  const cities = CENTRAL_IL_PUBLIC_CITIES.filter((c) => findCityRates(c.slug));
  const boards = await Promise.all(cities.map((c) => getCheapestBoard({ nearCity: c.slug }).catch(() => null)));
  return cities
    .map((c, i) => {
      const b = boards[i];
      const refs = Object.fromEntries(REF_UNITS.map((r) => [r, townRef(b?.byRef[r] || [])])) as Record<RefUnit, GoodPriceRef>;
      return { slug: c.slug, name: c.name, refs };
    })
    .filter((t) => REF_UNITS.some((r) => t.refs[r].otds.length > 0));
}
