import { test } from "node:test";
import assert from "node:assert/strict";
import { yearlyComparison, CARD_FEES, MEDICAL_SALES_RATE, SOURCES, FACTS_CHECKED, fmtChecked } from "../../lib/medicalCard";
import { calculateOutTheDoor, findCityRates } from "../../lib/taxRates";

const peoria = findCityRates("peoria")!;

test("fees and rate match what the official pages said on the check date", () => {
  assert.deepEqual(CARD_FEES.regular, { 1: 50, 2: 100, 3: 125 });
  assert.deepEqual(CARD_FEES.reduced, { 1: 25, 2: 50, 3: 75 });
  assert.equal(MEDICAL_SALES_RATE, 0.01);
  assert.equal(fmtChecked(FACTS_CHECKED), "Dec 12, 2026");
});

test("every source is an official Illinois page, dated", () => {
  for (const s of Object.values(SOURCES)) {
    assert.match(s.href, /^https:\/\/(tax|dph)\.illinois\.gov\//);
    assert.match(s.checked, /^\d{4}-\d{2}-\d{2}$/);
  }
});

test("a year of tax, adult-use vs medical, minus the card", () => {
  const r = yearlyComparison(100, "flower", peoria);
  const adult = calculateOutTheDoor(1200, "flower", peoria).totalTax;
  assert.equal(r.yearlyShelf, 1200);
  assert.ok(Math.abs(r.adultUseTax - adult) < 0.01);
  assert.equal(r.medicalTax, 12);
  assert.equal(r.cardPerYear, 50);
  assert.ok(Math.abs(r.net - (adult - 12 - 50)) < 0.02);
});

test("multi-year and reduced fees spread over the term", () => {
  assert.equal(yearlyComparison(100, "flower", peoria, { term: 3 }).cardPerYear, 41.67);
  assert.equal(yearlyComparison(100, "flower", peoria, { term: 2, reduced: true }).cardPerYear, 25);
});

test("low spend can cost more than it saves, and break-even is where net is zero", () => {
  const low = yearlyComparison(5, "flower", peoria);
  assert.ok(low.net < 0);
  const even = yearlyComparison(low.breakEvenMonthly, "flower", peoria);
  assert.ok(Math.abs(even.net) < 0.05);
});

test("higher-excise products widen the gap; junk input is zero spend", () => {
  assert.ok(yearlyComparison(100, "concentrate", peoria).taxDifference > yearlyComparison(100, "flower", peoria).taxDifference);
  const z = yearlyComparison(Number.NaN, "edible", peoria);
  assert.equal(z.yearlyShelf, 0);
  assert.equal(z.net, -50);
});
