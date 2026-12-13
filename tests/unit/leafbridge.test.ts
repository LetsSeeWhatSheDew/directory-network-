import { test } from "node:test";
import assert from "node:assert/strict";
import { leafbridgeCandidates } from "../../lib/scraper/menuCapture";

// Shapes from SHARE Springfield's own admin-ajax products call, 2026-12-13.
const v = (option: string, priceRec: number, specialPriceRec: number | null, extra: object = {}) => ({ option, priceRec, specialPriceRec, specialConditionIds: [], specialRewardIds: [], ...extra });

test("an eighth with a plain special reads regular and sale", () => {
  const p = { id: "a", name: "Violet Fog", category: "FLOWER", subcategory: "WHOLE_FLOWER", menuTypes: ["MEDICAL", "RECREATIONAL"], brand: { name: "Wyvern" }, potencyThc: { unit: "%", range: [27.1] }, variants: [v("3.5g", 40, 20)] };
  const [c] = leafbridgeCandidates(p, "eighth");
  assert.equal(c.regular, 40);
  assert.equal(c.sale, 20);
  assert.equal(c.brand, "Wyvern");
  assert.equal(c.thcPct, 27.1);
  assert.equal(leafbridgeCandidates({ ...p, variants: [v("1g", 16, 13)] }, "eighth").length, 0);
});

test("a special tied to a reward or condition is not today's price", () => {
  const p = { name: "SFV Cartridge", category: "VAPORIZERS", subcategory: "CARTRIDGES", brand: { name: "X" }, potencyThc: { unit: "%", range: [85] }, variants: [v("1g", 35, 28, { specialRewardIds: ["r1"] })] };
  const [c] = leafbridgeCandidates(p, "cart_1g");
  assert.equal(c.regular, 35);
  assert.equal(c.sale, null);
});

test("carts must be 1g cartridges; disposables and half grams are skipped", () => {
  const base = { name: "x", category: "VAPORIZERS", brand: null, variants: [v("1g", 30, null)] };
  assert.equal(leafbridgeCandidates({ ...base, subcategory: "CARTRIDGES" }, "cart_1g").length, 1);
  assert.equal(leafbridgeCandidates({ ...base, subcategory: "LIVE_RESIN_DISPOSABLE" }, "cart_1g").length, 0);
  assert.equal(leafbridgeCandidates({ ...base, subcategory: "CARTRIDGES", variants: [v(".5g", 17, null)] }, "cart_1g").length, 0);
});

test("gummies need 100mg THC on a single-pack gummy or chew", () => {
  const g = { name: "Fruit Chews 10pk", category: "EDIBLES", subcategory: "GUMMIES", brand: { name: "B" }, potencyThc: { unit: "mg", range: [100] }, variants: [v("0.1g", 15, 12)] };
  const [c] = leafbridgeCandidates(g, "gummies_100mg");
  assert.equal(c.weight, "100mg");
  assert.equal(c.sale, 12);
  assert.equal(leafbridgeCandidates({ ...g, potencyThc: { unit: "mg", range: [10] } }, "gummies_100mg").length, 0);
  assert.equal(leafbridgeCandidates({ ...g, subcategory: "BAKED_GOODS", name: "Cookie" }, "gummies_100mg").length, 0);
});

test("medical-only products are skipped", () => {
  const p = { name: "x", category: "FLOWER", menuTypes: ["MEDICAL"], variants: [v("3.5g", 40, null)] };
  assert.equal(leafbridgeCandidates(p, "eighth").length, 0);
});
