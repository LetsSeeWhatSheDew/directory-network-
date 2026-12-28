import test from "node:test";
import assert from "node:assert/strict";
import { matchDeal, itemTotal, sizesIn, brandIn, type MenuItem } from "../../lib/menuDealTotals";

const it = (brand: string, name: string, weight: string, reg: number, opts: { pre?: number; onSale?: boolean; tax?: number } = {}): MenuItem => {
  const pre = opts.pre ?? reg;
  return { raw_brand: brand, raw_name: name, raw_weight: weight, raw_price: reg, price_pretax: pre, price_out_the_door: Math.round(pre * (opts.tax ?? 1.3) * 100) / 100, is_on_sale: opts.onSale ?? false, scraped_at: "2026-12-28T12:00:00Z" };
};
const noxx = [
  it("Cresco", "Liquid Live Resin Cart Blue Dream", "1g", 50),
  it("Cresco", "Liquid Live Resin Cartridge Sour Diesel", "0.5g", 30),
  it("Cresco", "Flower Pineapple Express", "3.5g", 45),
  it("Rythm", "Live Resin Cart Brownie Scout", "1g", 55),
];

test("menu totals: named brand + product + sizes = real total range", () => {
  const m = matchDeal("Cresco .5g and 1g Liquid Live Resin Cartridge", 50, noxx);
  assert.ok(m);
  assert.equal(m!.items, 2);
  assert.equal(m!.low, 19.5); // $30 half off = $15, tax ratio 1.3
  assert.equal(m!.high, 32.5);
});

test("menu totals: store-wide, brand-wide and 'up to' deals get nothing", () => {
  assert.equal(matchDeal("20% off all vapes", 20, noxx), null);
  assert.equal(matchDeal("50% off Cresco", 50, noxx), null);
  assert.equal(matchDeal("Up to 50% off Cresco Liquid Live Resin Cartridge", 50, noxx), null);
  assert.equal(matchDeal("Verano Live Resin Cart", 30, noxx), null, "brand not on this store's menu");
});

test("menu totals: a size in the title must match the item", () => {
  assert.equal(matchDeal("Cresco 2g Liquid Live Resin Cartridge", 50, noxx), null);
});

test("menu totals: a menu sale that isn't this deal means no total", () => {
  const onSale = [it("Cresco", "Liquid Live Resin Cart Blue Dream", "1g", 50, { pre: 40, onSale: true })];
  assert.equal(matchDeal("Cresco 1g Liquid Live Resin Cart", 50, onSale), null);
  const sameSale = [it("Cresco", "Liquid Live Resin Cart Blue Dream", "1g", 50, { pre: 25, onSale: true })];
  assert.equal(matchDeal("Cresco 1g Liquid Live Resin Cart", 50, sameSale)?.low, 32.5);
});

test("menu totals: helpers", () => {
  assert.deepEqual([...sizesIn("Cresco .5g and 1g, 100mg gummies, 1/8")].sort(), ["0.5g", "100mg", "1g", "3.5g"]);
  assert.equal(brandIn("Rythm Live Resin Cart", ["Cresco", "Rythm"]), "Rythm");
  assert.equal(itemTotal(it("X", "Y", "1g", 40, { tax: 2 }), 10), null, "silly tax ratio is refused");
});
