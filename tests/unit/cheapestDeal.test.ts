// Unit tests: the top pick in dollars (lib/cheapestDeal.ts) and a deal's size from its own words
// (sizeOfWords in lib/scraper/dealMoney.ts). Dec 30, 2026: the four-way team's rule A, lowest Puff Price
// for one everyday size, deals only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cheapestDealPick, countLine, fitsSize, sizeForCategory, type PickDeal } from "../../lib/cheapestDeal";
import { dealMoney, sizeOfWords } from "../../lib/scraper/dealMoney";
import type { StoreProduct } from "../../lib/scraper/storeProducts";

const PEORIA = { city: "Peoria", lat: 40.6936, lng: -89.589 };
let n = 0;
const deal = (title: string, puff: number | null, size: { grams?: number; mg?: number } | null, o: Partial<PickDeal> = {}): PickDeal => ({
  deal_id: `d${++n}`,
  deal_title: title,
  category: "flower",
  listing_slug: `store-${n}`,
  name: `Store ${n}`,
  city: "Peoria",
  lat: 40.7,
  lng: -89.6,
  verified_at: "2026-12-30T18:00:00Z",
  money: puff == null
    ? ({ kind: "varies", lines: ["Item prices vary"], puffPrice: null } as PickDeal["money"])
    : ({ kind: "puff", lines: [`PUFF PRICE · $${puff} · TAX IN`], puffPrice: puff, size: size ? { grams: size.grams ?? null, mg: size.mg ?? null } : null } as PickDeal["money"]),
  ...o,
});

test("category slugs map to their everyday size; 'all' leads with the eighth", () => {
  assert.equal(sizeForCategory("flower"), "eighth");
  assert.equal(sizeForCategory("all"), "eighth");
  assert.equal(sizeForCategory("vapes"), "cart_1g");
  assert.equal(sizeForCategory("edibles"), "edible_100mg");
  assert.equal(sizeForCategory("concentrates"), null);
});

test("the lowest Puff Price for an eighth wins over a bigger percent", () => {
  const big = deal("Dr. Greenthumb 3.5g Flower 50% off", 30.5, { grams: 3.5 }, { discount_value: 50, discount_unit: "percent" });
  const cheap = deal("Store Brand 3.5g Flower 20% off", 22.5, { grams: 3.5 }, { discount_value: 20, discount_unit: "percent" });
  const p = cheapestDealPick([big, cheap], "eighth", PEORIA)!;
  assert.equal(p.deal, cheap);
  assert.equal(p.scope, "near");
  assert.equal(p.count, 2);
  assert.equal(p.stores, 2);
});

test("other sizes, pre-rolls, ground flower, multi-buys, first-timer deals and unpriced deals don't compete", () => {
  const eighth = deal("Cookies 3.5g Flower 50% off", 35, { grams: 3.5 });
  const pool = [
    eighth,
    deal("Ounce $95", 118.75, { grams: 28 }),
    deal("Pre-Rolls 3.5g pack $20", 25, { grams: 3.5 }),
    deal("40% Good Green 3.5g Ground Flower", 15, { grams: 3.5 }),
    deal("Buy 2 3.5g eighths $25", 20, { grams: 3.5 }),
    deal("First-time customers: 3.5g $10", 12.5, { grams: 3.5 }),
    deal("50% off all Rythm 3.5g", null, null),
    deal("Mystery 3.5g Flower", 9, null), // no size known on its money: never guessed
  ];
  const p = cheapestDealPick(pool, "eighth", PEORIA)!;
  assert.equal(p.deal, eighth);
  assert.equal(p.count, 1);
  assert.match(countLine(p, "eighth", "near you"), /^The one eighth deal near you with a price we can check\.$/);
});

test("nearest circle first: a cheaper eighth 50 miles away doesn't beat one in town", () => {
  const here = deal("Local 3.5g Flower $30", 37.5, { grams: 3.5 });
  const far = deal("Springfield 3.5g Flower $15", 18.75, { grams: 3.5 }, { city: "Springfield", lat: 39.7817, lng: -89.6501 });
  const p = cheapestDealPick([here, far], "eighth", PEORIA)!;
  assert.equal(p.deal, here);
  assert.equal(p.radius, 25);
});

test("ties go to the closer store", () => {
  const nearer = deal("A 3.5g Flower", 25, { grams: 3.5 }, { lat: 40.694, lng: -89.59 });
  const farther = deal("B 3.5g Flower", 25, { grams: 3.5 }, { lat: 40.8, lng: -89.7 });
  assert.equal(cheapestDealPick([farther, nearer], "eighth", PEORIA)!.deal, nearer);
});

test("no location: the region's lowest, labeled region", () => {
  const a = deal("A 3.5g Flower", 25, { grams: 3.5 });
  const b = deal("B 3.5g Flower", 21, { grams: 3.5 });
  const p = cheapestDealPick([a, b], "eighth", null)!;
  assert.equal(p.deal, b);
  assert.equal(p.scope, "region");
  assert.match(countLine(p, "eighth", "in Central IL"), /^Lowest of 2 priced eighth deals at 2 stores in Central IL\.$/);
});

test("nothing priced at the size: null, so the page keeps its old pick under a label that never says cheapest", () => {
  assert.equal(cheapestDealPick([deal("50% off all flower", null, null)], "eighth", PEORIA), null);
});

test("carts and edibles: 1g carts (not disposables), 100mg edibles", () => {
  const cart = deal("Rove 1g Cart $30", 42, { grams: 1 }, { category: "vapes" });
  const aio = deal("Ozone 1g All-in-One $25", 35, { grams: 1 }, { category: "vapes" });
  assert.equal(fitsSize(cart, "cart_1g"), true);
  assert.equal(fitsSize(aio, "cart_1g"), false);
  // Claude 2's review (Dec 31, 2026): ready-to-use pens are disposables too.
  assert.equal(fitsSize(deal("Rove 1g Ready-to-Use $40", 56, { grams: 1 }, { category: "vapes" }), "cart_1g"), false);
  assert.equal(fitsSize(deal("Select 1g Pens $35", 49, { grams: 1 }, { category: "vapes" }), "cart_1g"), false);
  assert.equal(fitsSize(deal("Pen and Cart 1g Cart $30", 42, { grams: 1 }, { category: "vapes" }), "cart_1g"), false);
  const gummy = deal("Wana 100mg Gummies $15", 20.25, { mg: 100 }, { category: "edibles" });
  const big = deal("Wana 200mg Gummies $25", 33.75, { mg: 200 }, { category: "edibles" });
  assert.equal(fitsSize(gummy, "edible_100mg"), true);
  assert.equal(fitsSize(big, "edible_100mg"), false);
});

test("sizeOfWords: numbers and size words, one size only", () => {
  assert.deepEqual(sizeOfWords("Dr. Greenthumb 3.5g Flower"), { grams: 3.5, mg: null, packs: null, from: "deal_words" });
  assert.equal(sizeOfWords("Eighths $25")?.grams, 3.5);
  assert.equal(sizeOfWords("Ounces (select strains) $90")?.grams, 28);
  assert.equal(sizeOfWords("Half Ounce $60")?.grams, 14);
  assert.equal(sizeOfWords("1/8oz Blue Dream $30")?.grams, 3.5);
  assert.equal(sizeOfWords("Wana 100mg 10pk")?.mg, 100);
  assert.equal(sizeOfWords("Eighths $25, Quarters $45"), null);
  assert.equal(sizeOfWords("3.5g $25 / 7g $45"), null);
  assert.equal(sizeOfWords("LFG Pre-Rolls"), null); // a name, not grams
  assert.equal(sizeOfWords("Pre-Rolls $6", "Pre-Rolls $6"), null);
  assert.equal(sizeOfWords("Store special", "Eighths $25 all day")?.grams, 3.5);
});

test("dealMoney carries the menu item's own size for a menu-matched deal", () => {
  const item: StoreProduct = {
    product_key: "lfg|1/8oz", store_product_id: "1", name: "Dr. Greenthumb LFG 1/8oz", brand: "Dr. Greenthumb", category: "Flower", subcategory: null,
    strain_type: null, size_text: "1/8oz", grams: 3.5, mg_total: null, pack_count: null, thc_text: null, cbd_text: null,
    price_regular: 49, price_sale: 24.5, price_medical: null, sale_note: "50% Off Dr. Greenthumb 3.5g Flower", in_stock: true, qty: null,
    product_url: null, image_url: null, description: null, raw: null,
  };
  const m = dealMoney({ dealName: "50% Off Dr. Greenthumb 3.5g Flower", storeText: "50% Off Dr. Greenthumb 3.5g Flower", category: "flower", products: [item], city: "East Peoria", storeSlug: "noxx-east-peoria" });
  assert.equal(m.kind, "puff");
  assert.equal(m.shelfPrice, 24.5);
  assert.deepEqual(m.size, { grams: 3.5, mg: null, packs: null, from: "menu" });
});

test("pickTopDeal: an eighth deal with a Puff Price leads the homepage and the alert, labeled as the cheapest eighth deal", async () => {
  const { pickTopDeal, pickLabel, alertText } = await import("../../lib/home/topPick");
  const pct = deal("60% off all Rythm vapes", null, null, { category: "vapes", discount_value: 60, discount_unit: "percent" });
  const eighth = deal("Dr. Greenthumb 3.5g Flower 50% off", 30.5, { grams: 3.5 }, { discount_value: 50, discount_unit: "percent" });
  const data = { all: [pct, eighth], pool: [pct, eighth], open: {} } as never;
  const p = pickTopDeal(data, PEORIA)!;
  assert.equal(p.deal, eighth);
  assert.equal(pickLabel(p, "near Peoria"), "Cheapest eighth deal near Peoria");
  assert.equal(alertText(p.deal as never, "Peoria", p).title, "Cheapest eighth deal near Peoria");
  // No priced eighth: the older pick, named for what it is.
  const q = pickTopDeal({ all: [pct], pool: [pct], open: {} } as never, PEORIA)!;
  assert.equal(q.deal, pct);
  assert.equal(pickLabel(q, "near Peoria"), "Biggest advertised discount near Peoria");
});

test("countLine on a store page doesn't say 'at 1 store here'", () => {
  assert.equal(countLine({ count: 3, stores: 1 }, "eighth", "here"), "Lowest of 3 priced eighth deals here.");
  // Store pages say "at this store" (Dec 31, 2026) and count no stores.
  assert.equal(countLine({ count: 3, stores: 1 }, "cart_1g", "at this store"), "Lowest of 3 priced 1g cart deals at this store.");
  assert.equal(countLine({ count: 1, stores: 1 }, "edible_100mg", "at this store"), "The one 100mg edible deal at this store with a price we can check.");
});
