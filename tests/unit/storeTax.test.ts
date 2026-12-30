import { test } from "node:test";
import assert from "node:assert/strict";
import { findCityRates, calculateOutTheDoor, STORE_LOCAL_SALES_TAX } from "../../lib/taxRates";
import { ratesFor, otdFor, payShareFor } from "../../lib/otd";

// IL DOR address rate file, read 2026-12-12: East Peoria's 9.50% district
// includes Cloud 9 (406 W Camp St) but not NOXX or nuEra (8.50% base).
test("East Peoria stores outside the district get the base rate", () => {
  const city = findCityRates("east-peoria")!;
  assert.equal(city.stateSalesTax + city.localSalesTax, 0.095);
  for (const slug of ["noxx-east-peoria", "nuera-east-peoria"]) {
    const r = ratesFor("East Peoria", slug)!;
    assert.equal(Math.round((r.stateSalesTax + r.localSalesTax) * 10000) / 10000, 0.085);
  }
  const cloud9 = ratesFor("East Peoria", "cloud-9-east-peoria")!;
  assert.equal(cloud9.localSalesTax, city.localSalesTax);
});

test("override only touches local sales tax and only its own store", () => {
  assert.deepEqual(Object.keys(STORE_LOCAL_SALES_TAX).sort(), ["noxx-east-peoria", "nuera-east-peoria", "share-springfield"]);
  assert.equal(ratesFor("Peoria", "noxx-east-peoria")!.localSalesTax, findCityRates("peoria")!.localSalesTax);
  const noxx = ratesFor("East Peoria", "noxx-east-peoria")!;
  const city = findCityRates("east-peoria")!;
  assert.equal(noxx.countyCannabisRot, city.countyCannabisRot);
  assert.equal(noxx.municipalCannabisRot, city.municipalCannabisRot);
});

test("deal out-the-door uses the store's rate when the deal names its store", () => {
  const deal = { deal_title: "$25 eighth", category: "flower", city: "East Peoria" };
  const atCity = otdFor(deal)!;
  const atNoxx = otdFor({ ...deal, listing_slug: "noxx-east-peoria" })!;
  assert.ok(atNoxx.total < atCity.total);
  const expected = calculateOutTheDoor(25, "flower", ratesFor("East Peoria", "noxx-east-peoria")!).outTheDoor;
  assert.equal(atNoxx.total, Math.round(expected * 100) / 100);
});

// IL DOR location 084-0046-6 (Jan 1, 2027 files, read 2026-12-29) + Census
// geocoder: SHARE (3600 S 6th St, Springfield mail) is in the Village of
// Southern View, 7.75% general and 13.75% on adult-use cannabis.
test("SHARE is taxed at Southern View's rates, and says so", () => {
  const share = ratesFor("Springfield", "share-springfield")!;
  const springfield = findCityRates("springfield")!;
  const r4 = (n: number) => Math.round(n * 10000) / 10000;
  assert.equal(r4(share.stateSalesTax + share.localSalesTax), 0.0775);
  assert.equal(r4(share.stateSalesTax + share.localSalesTax + share.countyCannabisRot + share.municipalCannabisRot), 0.1375);
  assert.equal(share.taxTown, "Southern View");
  assert.equal(springfield.taxTown, undefined);
  assert.equal(ratesFor("Springfield", "maribis-springfield")!.localSalesTax, springfield.localSalesTax);
  const deal = { deal_title: "$40 eighth", category: "flower", city: "Springfield" };
  const atShare = otdFor({ ...deal, listing_slug: "share-springfield" })!;
  assert.equal(atShare.city, "Southern View");
  assert.ok(atShare.total < otdFor(deal)!.total);
});

test("a percent-off deal at SHARE names Southern View and uses its rate", () => {
  const d = { deal_title: "50% off Gasolina 14g flower", category: "flower", city: "Springfield", discount_value: 50, discount_unit: "percent", listing_slug: "share-springfield" };
  const ps = payShareFor(d)!;
  assert.equal(ps.city, "Southern View");
  // $10 tag, 50% off, 10% excise and 13.75%, each on the shelf price: 5 x (1 + 0.10 + 0.1375) = 6.1875
  assert.equal(ps.low, 6.19);
  assert.equal(payShareFor({ ...d, listing_slug: "maribis-springfield" })!.city, "Springfield");
});
