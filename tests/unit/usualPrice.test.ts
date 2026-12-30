import { test } from "node:test";
import assert from "node:assert/strict";
import {
  chicagoDay,
  dailyFloors,
  usualPrice,
  compareToUsual,
  usualLine,
  usualShort,
  usualTag,
  saleHonesty,
  sameBand,
  USUAL_MIN_DAYS,
  type DayFloor,
} from "../../lib/usualPrice";

const days = (prices: number[], endDay = "2026-12-11"): DayFloor[] => {
  const end = Date.parse(`${endDay}T12:00:00Z`);
  return prices.map((p, i) => ({ day: new Date(end - (prices.length - 1 - i) * 86_400_000).toISOString().slice(0, 10), pretax: p }));
};

test("chicagoDay uses Central time, not UTC", () => {
  assert.equal(chicagoDay("2026-12-12T03:00:00Z"), "2026-12-11"); // 9 PM CST the day before
  assert.equal(chicagoDay("2026-12-12T18:00:00Z"), "2026-12-12");
  assert.equal(chicagoDay("not a date"), "");
});

test("dailyFloors keeps the lowest price per Central day", () => {
  const f = dailyFloors([
    { at: "2026-12-10T12:00:00Z", pretax: 30 },
    { at: "2026-12-10T18:00:00Z", pretax: 28 },
    { at: "2026-12-11T12:00:00Z", pretax: 32 },
    { at: "2026-12-11T12:00:00Z", pretax: 0 }, // junk ignored
  ]);
  assert.deepEqual(f, [{ day: "2026-12-10", pretax: 28 }, { day: "2026-12-11", pretax: 32 }]);
});

test("too few days of history: no usual price, so no comparison", () => {
  assert.equal(usualPrice(days(Array(USUAL_MIN_DAYS - 1).fill(30)), "2026-12-12"), null);
  assert.equal(compareToUsual({ pretax: 20, otd: 25, onSale: true }, null), null);
  assert.ok(usualPrice(days(Array(USUAL_MIN_DAYS).fill(30)), "2026-12-12"));
});

test("usual price is the median, leaves today out, ignores days outside the window", () => {
  const hist = [...days([32, 32, 30, 32, 34, 32, 32]), { day: "2026-12-12", pretax: 10 }, { day: "2026-10-01", pretax: 5 }];
  const u = usualPrice(hist, "2026-12-12");
  assert.ok(u);
  assert.equal(u.usual, 32);
  assert.equal(u.days, 7);
  assert.equal(u.low, 30);
  assert.equal(u.high, 34);
});

test("one odd day doesn't move the usual price", () => {
  const u = usualPrice(days([30, 30, 30, 12, 30, 30, 30, 30]), "2026-12-12");
  assert.equal(u?.usual, 30);
});

test("below / same / above, with OTD at the store's own tax ratio", () => {
  const u = { usual: 32, days: 20, low: 30, high: 34 };
  const below = compareToUsual({ pretax: 28, otd: 35, onSale: false }, u)!;
  assert.equal(below.verdict, "below");
  assert.equal(below.todayOtd, 35);
  assert.equal(below.usualOtd, 40); // 32 × 35/28
  assert.equal(usualLine(below), "$35.00 today, usually $40.00");
  assert.equal(usualShort(below), "down from $40.00 with\u00a0tax");

  const same = compareToUsual({ pretax: 32.4, otd: 40.5, onSale: false }, u)!; // within 3%
  assert.equal(same.verdict, "same");
  assert.equal(usualLine(same), "$40.50 today, its usual price");

  const above = compareToUsual({ pretax: 36, otd: 45, onSale: false }, u)!;
  assert.equal(above.verdict, "above");
  assert.equal(usualTag(above), "Higher than usual");
});

test("the same band is 50 cents or 3%, whichever is more", () => {
  assert.equal(sameBand(8), 0.5);
  assert.equal(sameBand(40), 1.2);
  const u = { usual: 8.25, days: 20, low: 8, high: 8.4 };
  assert.equal(compareToUsual({ pretax: 8.4, otd: 10.5, onSale: false }, u)?.verdict, "same");
  assert.equal(compareToUsual({ pretax: 7.2, otd: 9, onSale: false }, u)?.verdict, "below");
});

test("a 'sale' no lower than the usual price is flagged", () => {
  const u = { usual: 18, days: 22, low: 18, high: 21 };
  const fake = compareToUsual({ pretax: 18, otd: 22.5, onSale: true }, u)!;
  assert.equal(fake.saleNotLower, true);
  assert.equal(usualShort(fake), "“Sale” = usual price");
  assert.equal(usualTag(fake), "Their menu says sale; it's the usual price");

  const pricier = compareToUsual({ pretax: 21, otd: 26.25, onSale: true }, u)!;
  assert.equal(pricier.saleNotLower, true);
  assert.match(usualShort(pricier), /^up \$\d+\.\d\d from its usual \$22\.50 with\u00a0tax$/);
  assert.doesNotMatch(usualShort(pricier), /Sale/);
  assert.equal(usualTag(pricier), "Higher than usual");

  const real = compareToUsual({ pretax: 15, otd: 18.75, onSale: true }, u)!;
  assert.equal(real.saleNotLower, false);
  assert.equal(real.verdict, "below");

  assert.deepEqual(saleHonesty([fake, pricier, real, compareToUsual({ pretax: 18, otd: 22.5, onSale: false }, u)!]), { sales: 3, notLower: 2 });
});

test("bad inputs never produce a comparison", () => {
  const u = { usual: 30, days: 10, low: 30, high: 30 };
  assert.equal(compareToUsual({ pretax: 0, otd: 0, onSale: false }, u), null);
  assert.equal(compareToUsual({ pretax: 30, otd: 20, onSale: false }, u), null); // OTD below shelf
  assert.equal(usualPrice(days([30, 30, 30, 30, 30, 30, 30]), "garbage"), null);
});
