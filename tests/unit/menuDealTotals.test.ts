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

test("brand-wide deals: the cheapest item of that brand, named (Dec 29)", () => {
  const m = matchDeal("50% off Cresco", 50, noxx);
  assert.ok(m?.cheapest);
  assert.equal(m!.low, 19.5); // the $30 cart, half off, tax ratio 1.3
  assert.equal(m!.cheapest!.name, "Liquid Live Resin Cartridge Sour Diesel");
  assert.equal(m!.items, 3);
  assert.equal(matchDeal("30% off all Cresco brands", 30, noxx)?.cheapest?.brand, "Cresco");
});

test("brand-wide deals: a type word narrows to that type; types we don't read get nothing", () => {
  const typed = noxx.map((x) => ({ ...x, canonical_category: /cart/i.test(x.raw_name || "") ? "vape" : "flower" }));
  assert.equal(matchDeal("35% off ALL Cresco flower", 35, typed)?.cheapest?.name, "Flower Pineapple Express");
  assert.equal(matchDeal("35% off Cresco edibles", 35, typed), null, "no Cresco edibles read");
  assert.equal(matchDeal("35% off Cresco pre-rolls", 35, typed), null);
  assert.equal(matchDeal("Up to 40% off Cresco", 40, typed), null);
  assert.equal(matchDeal("25% off entire store", 25, typed), null, "no brand named");
});

test("brand-wide deals: an item whose menu shows a different sale is skipped, not guessed", () => {
  const menu = [it("Cresco", "Cart A", "1g", 30, { pre: 20, onSale: true }), it("Cresco", "Cart B", "1g", 40)];
  const m = matchDeal("50% off Cresco", 50, menu);
  assert.equal(m?.cheapest?.name, "Cart B");
  assert.equal(m?.low, 26);
});
