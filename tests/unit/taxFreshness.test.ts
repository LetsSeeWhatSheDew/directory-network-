import { test } from "node:test";
import assert from "node:assert/strict";
import { TAX_RATES_NEXT_REVIEW, TAX_RATES_LAST_UPDATED, CITY_TAX_RATES } from "../../lib/taxRates";
import { CENTRAL_IL_CITIES } from "../../lib/constants/regions";

// Out-the-door prices are only as good as the tax table. Illinois local rates
// change Jan 1 / Apr 1 / Jul 1 / Oct 1 (IL DOR bulletins come out ~6 weeks
// before). The Dec 15, 2026 review slipped by 12 days; this makes the next one
// loud. Grace: 30 days past TAX_RATES_NEXT_REVIEW, then CI fails until someone
// reads the new bulletins and moves the dates (lib/taxRates.ts).
test("tax table review is not overdue", () => {
  const due = new Date(`${TAX_RATES_NEXT_REVIEW}T12:00:00-06:00`).getTime();
  const grace = 30 * 24 * 60 * 60 * 1000;
  assert.ok(
    Date.now() < due + grace,
    `lib/taxRates.ts: the tax review was due ${TAX_RATES_NEXT_REVIEW} (last checked ${TAX_RATES_LAST_UPDATED}). ` +
      "Read the IL DOR rate-change bulletins (tax.illinois.gov → Publications → Bulletins), update CITY_TAX_RATES, then move both dates."
  );
  assert.ok(TAX_RATES_NEXT_REVIEW > TAX_RATES_LAST_UPDATED, "next review must come after the last check");
});

test("every city with a store has tax rates (else its deals get no out-the-door price)", () => {
  // Bartonville, Morton and Washington have no dispensary (CLAUDE.md scope note).
  const noStore = new Set(["bartonville", "morton", "washington"]);
  const have = new Set(CITY_TAX_RATES.map((r) => r.slug));
  const missing = CENTRAL_IL_CITIES.map((c) => c.slug).filter((s) => !noStore.has(s) && !have.has(s));
  assert.deepEqual(missing, []);
});

test("rates stay inside Illinois law", () => {
  for (const r of CITY_TAX_RATES) {
    assert.equal(r.stateSalesTax, 0.0625, r.city);
    assert.ok(r.countyCannabisRot <= 0.0375, `${r.city} county cannabis ROT over the 3.75% cap`);
    assert.ok(r.municipalCannabisRot <= 0.03, `${r.city} municipal cannabis ROT over the 3% cap`);
    assert.ok(r.localSalesTax >= 0 && r.localSalesTax < 0.06, `${r.city} local sales tax looks wrong`);
  }
});
