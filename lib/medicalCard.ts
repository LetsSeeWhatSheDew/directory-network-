// lib/medicalCard.ts
// =============================================================================
// Illinois medical cannabis card: what the card costs and what medical
// purchases are taxed, against adult-use tax from lib/taxRates. Drives
// /illinois-medical-card-calculator.
//
// Every figure here was read on the official page cited next to it on
// FACTS_CHECKED (pages opened, not search snippets). Re-check before
// changing a number, and move FACTS_CHECKED when you do.
//
// Pure (no fetch, no env): the client calculator imports it.
//
// Not advice: the page compares tax only. It never says who should apply or
// whether anyone qualifies, and makes no health claim (410 ILCS 705/55-20).
// =============================================================================

import { calculateOutTheDoor, STATE_EXCISE_RATES, type CityTaxRates, type ThcTier } from "./taxRates";

/** The day every source below was opened and read. */
export const FACTS_CHECKED = "2026-12-12";

export type Source = { href: string; label: string; checked: string; note?: string };

export const SOURCES = {
  idorCannabis: {
    href: "https://tax.illinois.gov/research/taxinformation/other/cannabis-taxes.html",
    label: "Illinois Department of Revenue — Cannabis Taxes",
    checked: FACTS_CHECKED,
    note: "Purchaser excise 10% / 20% / 25%; not imposed on medical cannabis, or (from Sept 10, 2026) on a registered patient's adequate supply bought from a medical-licensed dispensary; medical is taxed at the qualifying-drug sales tax rate; local cannabis taxes don't apply to it.",
  },
  idorFaq: {
    href: "https://tax.illinois.gov/research/taxinformation/other/cannabis-tax-frequently-asked-questions.html",
    label: "Illinois Department of Revenue — Cannabis Tax FAQ",
    checked: FACTS_CHECKED,
    note: "Medical cannabis pays sales tax at the qualifying-drug rate, i.e. the 1% State Retailers' Occupation Tax rate, and is generally exempt from locally imposed sales taxes (except RTA and Metro-East Transit, neither of which covers Central Illinois).",
  },
  idorRateFiles: {
    href: "https://tax.illinois.gov/research/taxrates/sales-tax-rate-machine-readable-files.html",
    label: "Illinois Department of Revenue — Sales tax rate machine-readable files (current)",
    checked: FACTS_CHECKED,
    note: "The qualifying-drug rate is 1.000% in every jurisdiction and address record for Peoria, East Peoria, Peoria Heights, Pekin, Bloomington, Normal, Champaign, Urbana and Springfield.",
  },
  idphProgram: {
    href: "https://dph.illinois.gov/topics-services/prevention-wellness/medical-cannabis.html",
    label: "Illinois Department of Public Health — Medical Cannabis Patient Program",
    checked: FACTS_CHECKED,
    note: "Registry cards go to Illinois residents who meet the program requirements, including one of the qualifying conditions.",
  },
  idphFees: {
    href: "https://dph.illinois.gov/topics-services/prevention-wellness/medical-cannabis/mcpp-registry-card-application-fees.html",
    label: "IDPH — MCPP Registry Card Fees",
    checked: FACTS_CHECKED,
    note: "Patient $50 / $100 / $125 for a 1, 2 or 3-year term; reduced fee $25 / $50 / $75.",
  },
  idphConditions: {
    href: "https://dph.illinois.gov/topics-services/prevention-wellness/medical-cannabis/debilitating-conditions.html",
    label: "IDPH — Debilitating Conditions",
    checked: FACTS_CHECKED,
    note: "The list of qualifying conditions (page last updated Aug 14, 2026).",
  },
  idphVeterans: {
    href: "https://dph.illinois.gov/topics-services/prevention-wellness/medical-cannabis/mcpp-veterans-requirements.html",
    label: "IDPH — MCPP Veterans Requirements",
    checked: FACTS_CHECKED,
    note: "Veterans with an honorable or general discharge who are eligible for VA services can pay the reduced fee; veterans in VA care can send 12 months of VA records instead of a health care professional's certification.",
  },
  idphMinors: {
    href: "https://dph.illinois.gov/topics-services/prevention-wellness/medical-cannabis/minor-qualifying-patients.html",
    label: "IDPH — Minor Qualifying Patient Application",
    checked: FACTS_CHECKED,
    note: "Patients under 18 need a designated caregiver and two health care professional certifications.",
  },
} satisfies Record<string, Source>;

/** Sales tax on a medical purchase in the 9 Central IL cities: the 1%
 *  qualifying-drug rate (SOURCES.idorFaq, SOURCES.idorRateFiles). No
 *  purchaser excise, no county or city cannabis tax (SOURCES.idorCannabis). */
export const MEDICAL_SALES_RATE = 0.01;

export type Term = 1 | 2 | 3;
export const TERMS: Term[] = [1, 2, 3];

/** IDPH patient registry fees (SOURCES.idphFees). */
export const CARD_FEES: Record<"regular" | "reduced", Record<Term, number>> = {
  regular: { 1: 50, 2: 100, 3: 125 },
  reduced: { 1: 25, 2: 50, 3: 75 },
};

export const TIER_LABEL: Record<ThcTier, string> = {
  flower: `Mostly flower (${Math.round(STATE_EXCISE_RATES.flower * 100)}% state excise)`,
  edible: `Mostly edibles (${Math.round(STATE_EXCISE_RATES.edible * 100)}% state excise)`,
  concentrate: `Mostly vapes or concentrates (${Math.round(STATE_EXCISE_RATES.concentrate * 100)}% state excise)`,
};

export type YearlyComparison = {
  yearlyShelf: number;        // what's spent on the shelf in a year, before tax
  adultUseTax: number;        // a year of tax at adult-use rates
  medicalTax: number;         // a year of tax at the medical rate
  taxDifference: number;      // adultUseTax − medicalTax
  cardPerYear: number;        // the registry fee spread over its term
  net: number;                // taxDifference − cardPerYear (can be negative)
  breakEvenMonthly: number;   // monthly shelf spend where net = 0
  adultUseRate: number;       // effective adult-use tax rate on the shelf price
};

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * A year of tax on `monthlyShelf` (pre-tax spend per month) at adult-use
 * rates in `rates`' city vs the medical rate, minus the card fee spread over
 * its term. The health care professional's visit is not included (it isn't
 * a state fee and varies), and the page says so.
 */
export function yearlyComparison(
  monthlyShelf: number,
  tier: ThcTier,
  rates: CityTaxRates,
  opts: { term?: Term; reduced?: boolean } = {}
): YearlyComparison {
  const m = Math.max(0, Number(monthlyShelf) || 0);
  const term = opts.term ?? 1;
  const fee = CARD_FEES[opts.reduced ? "reduced" : "regular"][term];
  const yearlyShelf = m * 12;
  const adultUseRate = calculateOutTheDoor(100, tier, rates).totalTax / 100;
  const adultUseTax = yearlyShelf * adultUseRate;
  const medicalTax = yearlyShelf * MEDICAL_SALES_RATE;
  const cardPerYear = fee / term;
  const gapRate = adultUseRate - MEDICAL_SALES_RATE;
  return {
    yearlyShelf: round2(yearlyShelf),
    adultUseTax: round2(adultUseTax),
    medicalTax: round2(medicalTax),
    taxDifference: round2(adultUseTax - medicalTax),
    cardPerYear: round2(cardPerYear),
    net: round2(adultUseTax - medicalTax - cardPerYear),
    breakEvenMonthly: gapRate > 0 ? round2(cardPerYear / (12 * gapRate)) : Infinity,
    adultUseRate,
  };
}

/** "Dec 12, 2026" */
export function fmtChecked(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`);
  return Number.isFinite(d.getTime()) ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : iso;
}
