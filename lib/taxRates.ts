// lib/taxRates.ts
// Illinois recreational cannabis tax rates for the 9 Central IL public
// cities. Drives /illinois-cannabis-tax-calculator and the
// /illinois-cannabis-tax explainer article.
//
// Source verification (2026-05-01):
//   1. State Cannabis Purchaser Excise Tax — 10 / 20 / 25% by THC tier.
//      Source: https://tax.illinois.gov/research/taxinformation/other/cannabis-taxes.html
//   2. State sales (Retailers' Occupation Tax) — 6.25% statewide, on the
//      shelf price (not on the excise; see the calculation order below).
//      Source: https://tax.illinois.gov/research/taxrates.html
//   3. Municipal Cannabis ROT — set per city, capped at 3%.
//      Source: IL Municipal League PDF "Municipal Cannabis Tax Rates"
//      (rates as of 2021-07-01; cross-checked against IL DOR bulletins
//      FY 2024-20, FY 2025-09, FY 2025-20, FY 2026-06, FY 2026-21 — none of the 9
//      CIL cities have changed since; FY 2026-21 (effective 2026-07-01) lists only
//      Mount Zion, re-checked 2026-10-04).
//   4. County Cannabis ROT — set per county, capped at 3% in
//      incorporated areas (3.75% unincorporated).
//      Source: IL Municipal League PDF "County Cannabis Tax Rates"
//      (rates as of 2021-07-01; same cross-check as muni).
//   5. Local general sales tax (the city + county + special-district
//      portion of the regular ROT, beyond the 6.25% state).
//      Source: salestaxhandbook.com/illinois/rates/<city>, retrieved
//      2026-05-01.
//
// Calculation order (corrected Dec 30, 2026; until then the sales and
// cannabis ROT lines were taken on shelf + excise, which overstated every
// total by 1.5% to 3% of the shelf price):
//   1. Cannabis excise applies to the shelf price (410 ILCS 705/65-10(a)).
//   2. State sales, local sales, county cannabis ROT and muni cannabis ROT
//      each apply to the shelf price only. None is charged on the excise or
//      on each other. Sources, read on ilga.gov Dec 30, 2026:
//      - 86 Ill. Adm. Code 424.105 (county) and 425.105 (municipal): their
//        "selling price" leaves out "any amounts added to a purchaser's bill
//        because of charges made under ... the Cannabis Purchaser Excise Tax Law".
//      - 410 ILCS 705/65-10(a): the excise is "imposed upon purchasers"; 65-15:
//        stated "separate and apart from the purchase price".
//      - 86 Ill. Adm. Code 130.435: a tax on the consumer (its example is the
//        motor fuel tax) is not part of the ROT "selling price".
//      - IDOR ST 26-0013-GIL (Apr 28, 2026; non-binding), page 1: "Cannabis
//        purchaser excise tax is not part of the seller's gross receipts subject
//        to tax." (tax.illinois.gov taxarchive letter-rulings/sales-tax/2026/
//        st26-0013-gil.pdf, read Dec 30.) A 2019 ICPAS article agrees. A real register
//      receipt is the final check: "The counter always has the final word."
//   See `calculateOutTheDoor` below for the deterministic implementation.

export type ThcTier = "flower" | "concentrate" | "edible";

export interface CityTaxRates {
  /** City name as it appears in master_listings.city */
  city: string;
  /** URL slug used by /city/[slug] and the calculator dropdown */
  slug: string;
  /** County the city sits in (used to label the county cannabis ROT line) */
  county: string;
  /** State sales tax — 6.25% statewide, never overridden */
  stateSalesTax: number;
  /** County cannabis-specific ROT (cap 3% in incorporated; set by county) */
  countyCannabisRot: number;
  /** Municipal cannabis-specific ROT (cap 3%; set by city ordinance) */
  municipalCannabisRot: number;
  /** Local general sales tax — the city + county + special-district
   *  portion of the regular ROT, applied on top of the 6.25% state rate. */
  localSalesTax: number;
  /** ISO date this row's rates were last verified against IL DOR sources */
  verifiedDate: string;
  /** Town whose taxes apply when it isn't the store's mailing city
   *  (set only by a store override, e.g. SHARE: Southern View). */
  taxTown?: string;
}

export const STATE_EXCISE_RATES: Record<ThcTier, number> = {
  flower: 0.10,        // ≤35% THC flower / pre-rolls
  concentrate: 0.25,   // >35% THC, vape carts, concentrates
  edible: 0.20,        // edibles, tinctures, drinks, topicals
};

export const STATE_SALES_TAX = 0.0625;

/** Single source of truth for which cities the calculator dropdown shows.
 *  Sorted by population for nicer default ordering — Peoria, Springfield,
 *  the metro pairs together. */
export const CITY_TAX_RATES: ReadonlyArray<CityTaxRates> = [
  {
    city: "Peoria",
    slug: "peoria",
    county: "Peoria",
    stateSalesTax: 0.0625,
    countyCannabisRot: 0.03,
    municipalCannabisRot: 0.03,
    localSalesTax: 0.0275,
    verifiedDate: "2026-12-29",
  },
  {
    city: "East Peoria",
    slug: "east-peoria",
    county: "Tazewell",
    stateSalesTax: 0.0625,
    countyCannabisRot: 0.03,
    municipalCannabisRot: 0.03,
    localSalesTax: 0.0325,
    verifiedDate: "2026-12-29",
  },
  {
    city: "Peoria Heights",
    slug: "peoria-heights",
    county: "Peoria",
    stateSalesTax: 0.0625,
    countyCannabisRot: 0.03,
    municipalCannabisRot: 0.03,
    localSalesTax: 0.035,
    verifiedDate: "2026-12-29",
  },
  {
    city: "Pekin",
    slug: "pekin",
    county: "Tazewell",
    stateSalesTax: 0.0625,
    countyCannabisRot: 0.03,
    municipalCannabisRot: 0.03,
    localSalesTax: 0.0325,
    verifiedDate: "2026-12-29",
  },
  {
    city: "Bloomington",
    slug: "bloomington",
    county: "McLean",
    stateSalesTax: 0.0625,
    countyCannabisRot: 0.03,
    municipalCannabisRot: 0.03,
    localSalesTax: 0.035,
    verifiedDate: "2026-12-29",
  },
  {
    city: "Normal",
    slug: "normal",
    county: "McLean",
    stateSalesTax: 0.0625,
    countyCannabisRot: 0.03,
    municipalCannabisRot: 0.03,
    localSalesTax: 0.035,
    verifiedDate: "2026-12-29",
  },
  {
    city: "Champaign",
    slug: "champaign",
    county: "Champaign",
    stateSalesTax: 0.0625,
    countyCannabisRot: 0.03,
    municipalCannabisRot: 0.03,
    localSalesTax: 0.03,
    verifiedDate: "2026-12-29",
  },
  {
    city: "Urbana",
    slug: "urbana",
    county: "Champaign",
    stateSalesTax: 0.0625,
    countyCannabisRot: 0.03,
    municipalCannabisRot: 0.03,
    localSalesTax: 0.0275,
    verifiedDate: "2026-12-29",
  },
  {
    city: "Springfield",
    slug: "springfield",
    county: "Sangamon",
    stateSalesTax: 0.0625,
    countyCannabisRot: 0.03,
    municipalCannabisRot: 0.03,
    // Sangamon County public safety tax +0.50% from July 1, 2026 (IL DOR
    // bulletin FY 2026-26-A): 3.5% → 4.0% local, 9.75% → 10.25% total.
    localSalesTax: 0.04,
    verifiedDate: "2026-12-29",
  },
];

/** Every store's street address, checked 2026-12-29 against IL DOR's own
 *  address files for Jan 1, 2027 and Aug 1, 2026 (mrfcannabisaddress-current,
 *  mrfcannabis-current, ordmacha-current/-prior, ordmache-current) and the US
 *  Census geocoder (which town's limits the address is inside). Results:
 *  - Business districts: Cloud 9 East Peoria (406 W Camp St, 9.50%), Cookies
 *    Peoria Heights (1209 E War Memorial Dr, 9.75%), nuEra Pekin (3249 Court
 *    St, 9.50%) are listed district addresses; the city rows above already
 *    carry those rates. Every other store pays its town's base rate.
 *  - Peoria: the Glen Hollow Business District (IDOR's bulletin spells it
 *    "Glen Hallow"), 10.00% from July 1, 2026, is the Glen Hollow Shopping
 *    Center, 5001 N Big Hollow Rd, bounded by N Big Hollow Rd, W Glen Ave and
 *    N Farrelly Ct (City of Peoria). Aroma Hill (1210 W Glen) and Trinity on
 *    Glen (2301 W Glen, east of Big Hollow Rd) are outside it: R00 at 9.00% in
 *    both the address addendum and the statewide address file. Beyond Hello,
 *    Ivy Hall and Trinity on University are Peoria R00 too.
 *  - SHARE (3600 S 6th St, "Springfield" mail) is in the Village of Southern
 *    View: 7.75% general, 13.75% on adult-use cannabis since July 1, 2026
 *    (IDOR location 084-0046-6). Census geocoder, SHARE's own location page,
 *    an IDOT project record ("3600 S 6th Street Rd, Southern View") and
 *    Springfield Business Journal / SJ-R opening coverage (Sept 2023) agree.
 *    One source disagrees: IDOR's statewide mailing-address file
 *    (AllAddressRatesJan2027) codes "3600 S 6TH ST RD" as Springfield
 *    (08400016), but along that stretch it flips address by address between
 *    Springfield, Southern View and unincorporated county, so we go with the
 *    store's physical location. What SHARE's register charges: UNVERIFIED.
 *  - No rate for any of our stores changes on Jan 1, 2027.
 *  - Bloomington, Normal, Champaign and Urbana have one rate town-wide (no
 *    address overrides), so stores there need no street check.
 *
 *  Stores whose street address sits outside their city row's sales tax, so
 *  the city row overstates their tax. Value replaces `localSalesTax` for that
 *  store only; `taxTown` names the town whose taxes apply when it isn't the
 *  mailing city.
 *  Source: IL DOR address rate file ordmacha-current.txt, read 2026-12-12.
 *  East Peoria's 9.50% rate covers a listed set of addresses, including
 *  406 W Camp St (Cloud 9). 300 S Main St (NOXX) and 504 Riverside Dr (nuEra)
 *  are not in that list, so they pay the city's base 8.50% (6.25% + 2.25%).
 *  The cannabis address file (mrfcannabisaddress-current.txt) agrees:
 *  14.50% base, 15.50% at Cloud 9. Re-check whenever the city table is. */
export const STORE_LOCAL_SALES_TAX: Readonly<Record<string, { city: string; localSalesTax: number; taxTown?: string; name?: string }>> = {
  "noxx-east-peoria": { city: "East Peoria", localSalesTax: 0.0225, name: "NOXX" },
  "nuera-east-peoria": { city: "East Peoria", localSalesTax: 0.0225, name: "nuEra" },
  // Southern View: 6.25% state + 1.50% local = 7.75%; cannabis ROT 3% + 3% = 13.75%.
  "share-springfield": { city: "Springfield", localSalesTax: 0.015, taxTown: "Southern View", name: "SHARE" },
};

/** City rates, corrected for a store that sits outside the city's district.
 *  Applies only when the store is in that city. */
export function storeRates(rates: CityTaxRates, storeSlug?: string | null): CityTaxRates {
  const o = storeSlug ? STORE_LOCAL_SALES_TAX[storeSlug] : undefined;
  if (!o || o.city !== rates.city) return rates;
  return o.taxTown ? { ...rates, localSalesTax: o.localSalesTax, taxTown: o.taxTown } : { ...rates, localSalesTax: o.localSalesTax };
}

/** Display copy: when this calculator was last verified, used by the
 *  "Tax rates current as of …" line under the breakdown. */
export const TAX_RATES_LAST_UPDATED = "2026-12-29";

/** Jan 1, 2027 check (done 2026-12-27): IL DOR bulletins FY 2027-06 (municipal
 *  and county cannabis ROT changes, N-11/26) and FY 2027-14 (sales tax rate
 *  changes, N-11/26) list no change for any city in this table or their
 *  counties. The only cannabis change statewide is Bourbonnais; the only
 *  nearby sales tax changes are Morton (7.50% -> 7.75%), "Washington Business
 *  District No. 1", Delavan and Princeville, none of which has a dispensary.
 *  https://tax.illinois.gov/research/publications/bulletins/fy-2027-06.html
 *  https://tax.illinois.gov/research/publications/bulletins/fy-2027-14.html */
export const TAX_RATES_JAN_2027_CHECK = "2026-12-27";

/** Next quarterly verification reminder (Jul 1 / Oct 1 / Jan 1 / Apr 1).
 *  Next: the IL DOR bulletins for changes effective Apr 1, 2027 (published ~February). */
export const TAX_RATES_NEXT_REVIEW = "2027-03-01";

export function findCityRates(slug: string): CityTaxRates | undefined {
  return CITY_TAX_RATES.find((c) => c.slug === slug);
}

/**
 * Calculate out-the-door price + breakdown.
 *
 * Each tax is figured on the shelf price (load-bearing; sources at the top):
 *   1. Cannabis excise: shelf x 10 / 20 / 25%.
 *   2. State sales, local sales, county cannabis ROT, muni cannabis ROT:
 *      each shelf x its rate. None is charged on the excise.
 *
 * Returns dollar amounts to 4 decimal precision; UI rounds for display.
 */
export interface CalculationResult {
  shelfPrice: number;
  cannabisExcise: number;
  stateSalesTax: number;
  countyCannabisTax: number;
  municipalCannabisTax: number;
  localSalesTax: number;
  totalTax: number;
  outTheDoor: number;
  effectiveRate: number;
}

export function calculateOutTheDoor(
  shelfPrice: number,
  tier: ThcTier,
  rates: CityTaxRates
): CalculationResult {
  const safePrice = Math.max(0, Number(shelfPrice) || 0);
  const exciseRate = STATE_EXCISE_RATES[tier];
  const cannabisExcise = safePrice * exciseRate;

  // Every line on the shelf price: none of these is charged on the excise.
  const stateSalesTax = safePrice * rates.stateSalesTax;
  const countyCannabisTax = safePrice * rates.countyCannabisRot;
  const municipalCannabisTax = safePrice * rates.municipalCannabisRot;
  const localSalesTax = safePrice * rates.localSalesTax;

  const totalTax =
    cannabisExcise +
    stateSalesTax +
    countyCannabisTax +
    municipalCannabisTax +
    localSalesTax;

  const outTheDoor = safePrice + totalTax;
  const effectiveRate = safePrice > 0 ? totalTax / safePrice : 0;

  return {
    shelfPrice: safePrice,
    cannabisExcise,
    stateSalesTax,
    countyCannabisTax,
    municipalCannabisTax,
    localSalesTax,
    totalTax,
    outTheDoor,
    effectiveRate,
  };
}

/** Helper to format a number as USD with 2 decimals. */
export function formatUsd(n: number): string {
  return `$${n.toFixed(2)}`;
}

/** Helper to format a fraction as a percent with N decimals. */
export function formatPercent(fraction: number, decimals = 1): string {
  return `${(fraction * 100).toFixed(decimals)}%`;
}
