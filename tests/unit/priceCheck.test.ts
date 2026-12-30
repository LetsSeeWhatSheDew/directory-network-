import { test } from "node:test";
import assert from "node:assert/strict";
import { townTable, median } from "../../lib/priceCheck";

const it = (ref: string, city: string, otd: number) => ({ ref, city, otd, listingSlug: `${city}-${otd}` });

test("median", () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 2, 3]), 2.5);
});

test("town rows use each store's cheapest; region row covers all; cheapest eighth town first", () => {
  const board = {
    byRef: {
      eighth: [it("eighth", "Normal", 22.92), it("eighth", "Peoria", 25.3), it("eighth", "Peoria", 30)],
      cart_1g: [it("cart_1g", "Peoria", 36.23)],
      gummies_100mg: [],
    },
    stores: 3, newest: null, oldest: null,
  } as never;
  const t = townTable(board);
  assert.equal(t.region.cells.eighth?.typical, 25.3);
  assert.equal(t.region.cells.eighth?.stores, 3);
  assert.deepEqual(t.towns.map((r) => r.city), ["Normal", "Peoria"]);
  assert.equal(t.towns[1].cells.eighth?.typical, 27.65);
  assert.equal(t.towns[0].cells.cart_1g, null);
  assert.equal(t.region.cells.gummies_100mg, null);
});

import { buildPriceCheck, monthLabel, priceCheckLead, readWindow, townSpread } from "../../lib/priceCheck";
import { PRICE_CHECKS, latestPriceCheck, priceCheckByMonth } from "../../lib/priceCheckArchive";

const full = (ref: string, city: string, otd: number, store: string) => ({
  ref, city, otd, listingSlug: store.toLowerCase().replace(/\s+/g, "-"), storeName: store, brand: "ACME", product: "ACME | 3.5G | Blue Dream", checkedAt: "2026-12-12T12:00:00Z",
});

test("monthLabel", () => {
  assert.equal(monthLabel("2026-12"), "December 2026");
  assert.equal(monthLabel("2027-01"), "January 2027");
  assert.equal(monthLabel("2026-13"), null);
  assert.equal(monthLabel("Dec 2026"), null);
});

test("buildPriceCheck: typical = townTable median, low = cheapest store in scope, nothing invented", () => {
  const board = {
    byRef: {
      eighth: [full("eighth", "Normal", 22.92, "Store A"), full("eighth", "Peoria", 25.3, "Store B"), full("eighth", "Peoria", 30, "Store C")],
      cart_1g: [full("cart_1g", "Peoria", 36.23, "Store B")],
      gummies_100mg: [],
    },
    stores: 3, newest: "2026-12-12T18:16:00Z", oldest: "2026-12-12T11:09:00Z",
  } as never;
  const m = buildPriceCheck(board, { month: "2026-12", storesListed: 26 })!;
  assert.equal(m.label, "December 2026");
  assert.equal(m.storesRead, 3);
  assert.equal(m.region.cells.eighth?.typical, 25.3);
  assert.equal(m.region.cells.eighth?.low.otd, 22.92);
  assert.equal(m.region.cells.eighth?.low.store, "Store A");
  assert.equal(m.region.cells.eighth?.low.product, "Blue Dream");
  const peoria = m.towns.find((t) => t.city === "Peoria")!;
  assert.equal(peoria.cells.eighth?.typical, 27.65);
  assert.equal(peoria.cells.eighth?.low.otd, 25.3);
  assert.equal(m.region.cells.gummies_100mg, null);
  assert.equal(m.towns.find((t) => t.city === "Normal")!.cells.cart_1g, null);
  assert.equal(
    priceCheckLead(m),
    "In December 2026, the typical price with tax in Central Illinois was an eighth of flower $25.30 and a 1g vape cart $36.23, at the 3 dispensaries whose menus we read."
  );
  const sp = townSpread(m, "eighth")!;
  assert.equal(sp.gap, 4.73);
  assert.deepEqual([sp.lo.map((t) => t.city), sp.hi.map((t) => t.city)], [["Normal"], ["Peoria"]]);
  assert.equal(townSpread(m, "cart_1g"), null);
  assert.equal(readWindow(m), "Saturday, December 12, 2026, 5:09 AM to 12:16 PM Central");
});

test("buildPriceCheck: every store's price is kept, cheapest first, and its median is the typical", () => {
  const item = (city: string, otd: number, store: string, pretax: number) => ({ ...full("eighth", city, otd, store), pretax });
  const board = {
    byRef: {
      eighth: [item("Peoria", 30, "Store C", 24), item("Normal", 22.92, "Store A", 18.25), item("Peoria", 25.3, "Store B", 20.24)],
      cart_1g: [],
      gummies_100mg: [],
    },
    stores: 3, newest: "2027-01-08T18:16:00Z", oldest: "2027-01-08T11:09:00Z",
  } as never;
  const m = buildPriceCheck(board, { month: "2027-01", storesListed: 26 })!;
  const rows = m.prices!.eighth;
  assert.deepEqual(rows.map((r) => r.store), ["Store A", "Store B", "Store C"]);
  assert.deepEqual(rows.map((r) => [r.shelf, r.otd]), [[18.25, 22.92], [20.24, 25.3], [24, 30]]);
  assert.equal(rows[0].product, "Blue Dream");
  assert.equal(rows[0].brand, "Acme");
  const mid = rows.map((r) => r.otd).sort((a, b) => a - b)[1];
  assert.equal(mid, m.region.cells.eighth?.typical);
  assert.deepEqual(m.prices!.cart_1g, []);
});

test("buildPriceCheck: an empty read is no Price Check", () => {
  const empty = { byRef: { eighth: [], cart_1g: [], gummies_100mg: [] }, stores: 0, newest: null, oldest: null } as never;
  assert.equal(buildPriceCheck(empty, { month: "2026-12", storesListed: 26 }), null);
});

test("archive: newest first, each month consistent with itself", () => {
  assert.equal(latestPriceCheck().month, PRICE_CHECKS[0].month);
  assert.equal(priceCheckByMonth("2026-12")?.label, "December 2026");
  assert.equal(priceCheckByMonth("1999-01"), null);
  for (let i = 1; i < PRICE_CHECKS.length; i++) assert.ok(PRICE_CHECKS[i - 1].month > PRICE_CHECKS[i].month);
  for (const m of PRICE_CHECKS) {
    assert.equal(m.stores.length, m.storesRead, m.month);
    assert.ok(m.storesRead <= m.storesListed);
    for (const row of [m.region, ...m.towns]) {
      for (const c of Object.values(row.cells)) {
        if (!c) continue;
        assert.ok(c.low.otd <= c.typical, `${m.month} ${row.city}`);
        assert.ok(c.stores >= 1 && c.stores <= m.storesRead);
        assert.ok(m.stores.some((s) => s.slug === c.low.slug), c.low.slug);
      }
    }
  }
});

test("townSpread: towns tied to the cent are both named", () => {
  const m = latestPriceCheck();
  const sp = townSpread(m, "eighth");
  if (!sp) return;
  for (const t of [...sp.lo, ...sp.hi]) assert.ok(t.cells.eighth);
  assert.ok(sp.hi.every((t) => Math.round(t.cells.eighth!.typical * 100) === Math.round(sp.hiPrice * 100)));
});
