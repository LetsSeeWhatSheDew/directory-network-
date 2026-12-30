// What money a deal card can honestly show (lib/scraper/dealMoney.ts).
// Shapes come from the Dec 30, 2026 deal audit and full-menu reads (NOXX East
// Peoria's special page, Cookies Peoria Heights, Cloud 9).
import { test } from "node:test";
import assert from "node:assert/strict";
import { dealMoney, money } from "../../lib/scraper/dealMoney";
import { calculateOutTheDoor } from "../../lib/taxRates";
import { ratesFor } from "../../lib/otd";
import type { StoreProduct } from "../../lib/scraper/storeProducts";

const prod = (over: Partial<StoreProduct>): StoreProduct => ({
  product_key: "k", store_product_id: "1", name: "LFG", brand: "Dr. Greenthumb's", category: "Flower", subcategory: null, strain_type: null,
  size_text: "3.5g", grams: 3.5, mg_total: null, pack_count: null, thc_text: "27%", cbd_text: null, price_regular: 49, price_sale: null,
  price_medical: null, sale_note: null, in_stock: true, qty: 4, product_url: null, image_url: null, description: null, raw: null, ...over,
});
const noxx = { city: "East Peoria", storeSlug: "noxx-east-peoria" };
const otd = (pretax: number, tier: "flower" | "concentrate" | "edible", city = "East Peoria", slug = "noxx-east-peoria") =>
  Math.round(calculateOutTheDoor(pretax, tier, ratesFor(city, slug)!).outTheDoor * 100) / 100;

test("money: whole dollars stay whole, cents keep two places", () => {
  assert.equal(money(30), "$30");
  assert.equal(money(24.5), "$24.50");
  assert.equal(money(17.499999), "$17.50");
  assert.equal(money(100), "$100");
});

test("one exact item under the store's special, tax type known: PUFF PRICE and SHELF PRICE", () => {
  const special = "50% Off Dr. Greenthumb 3.5g Flower";
  const lfg = prod({ product_key: "lfg|1/8oz", name: "Dr. Greenthumb's Pre-pack - LFG", size_text: "1/8oz", thc_text: "24.14%", price_sale: 24.5, sale_note: special });
  const m = dealMoney({ dealName: "50% off Dr. Greenthumb 3.5g Flower", storeText: special, products: [lfg, prod({ product_key: "other", sale_note: "Something else", price_sale: 10 })], ...noxx });
  assert.equal(m.kind, "puff");
  assert.equal(m.shelfPrice, 24.5);
  assert.equal(m.puffPrice, otd(24.5, "flower"));
  assert.deepEqual(m.lines, [`PUFF PRICE · ${money(otd(24.5, "flower"))} · TAX IN`, "SHELF PRICE · $24.50 · BEFORE TAX"]);
  assert.equal(m.source, "menu_special");
  assert.equal(m.itemCount, 1);
});

test("two items at one price (today's top pick): 'Two listed eighths: $30 each', Puff Price each when both taxes are known", () => {
  const special = "50% Off Cookies 3.5g Flower";
  const badu = prod({ product_key: "badu|1/8oz", name: "That Badu", brand: "Cookies", size_text: "1/8oz", thc_text: "28%", price_regular: 60, price_sale: 30, sale_note: special });
  const bananas = prod({ product_key: "bananas|1/8oz", name: "Fried Bananas", brand: "Cookies", size_text: "1/8oz", thc_text: "26.5%", price_regular: 60, price_sale: 30, sale_note: special });
  const m = dealMoney({ dealName: "50% off Cookies 3.5g Flower", storeText: special, products: [badu, bananas], ...noxx });
  assert.equal(m.kind, "same_price");
  assert.deepEqual(m.lines, [`PUFF PRICE · ${money(otd(30, "flower"))} each · TAX IN`, "Two listed eighths: $30 each · before tax"]);
  assert.equal(m.itemCount, 2);
  assert.equal(m.shelfPrice, 30);
  assert.equal(m.thcNote, null);
  // One item's THC not listed (Matthew Dec 30, "By product type"): both figured at 35% THC or under, and the line says so.
  const m2 = dealMoney({ dealName: "50% off Cookies 3.5g Flower", storeText: special, products: [badu, { ...bananas, thc_text: null }], ...noxx });
  assert.equal(m2.kind, "same_price");
  assert.deepEqual(m2.lines, [`PUFF PRICE · ${money(otd(30, "flower"))} each · TAX IN · 35% THC or under`, "Two listed eighths: $30 each · before tax"]);
  assert.deepEqual([m2.puffPrice, m2.thcNote], [otd(30, "flower"), "35% THC or under"]);
  // One listed over 35%: the two come to different totals, so no single Puff Price.
  const m3 = dealMoney({ dealName: "50% off Cookies 3.5g Flower", storeText: special, products: [badu, { ...bananas, thc_text: "36.2%" }], ...noxx });
  assert.deepEqual([m3.kind, m3.lines, m3.puffPrice], ["same_price", ["Two listed eighths: $30 each · before tax"], null]);
});

test("several items at different prices, all listed: the store's own range, never the cheapest as if it applied to all", () => {
  const special = "50% off Cresco .5g and 1g Liquid Live Resin Cartridge";
  const a = prod({ product_key: "wc|.5g", name: "Wedding Cake LLR Cart", brand: "Cresco", category: "Vaporizers", size_text: ".5g", grams: 0.5, price_sale: 17.5, sale_note: special });
  const b = prod({ product_key: "bh|1g", name: "Bob Hope LLR Cart", brand: "Cresco", category: "Vaporizers", size_text: "1g", grams: 1, price_sale: 42, sale_note: special });
  const m = dealMoney({ dealName: special, storeText: special, products: [a, b], ...noxx });
  assert.equal(m.kind, "range");
  assert.deepEqual(m.lines, ["Store-listed sale prices from $17.50 to $42 · before tax"]);
  assert.deepEqual([m.shelfPrice, m.shelfHigh, m.puffPrice], [17.5, 42, null]);
});

test("a storewide special across kinds of product: 'Item prices vary', not a $2-to-$300 range", () => {
  const special = "20% off storewide";
  const a = prod({ product_key: "a", name: "Gummies", category: "Edibles", price_sale: 12, sale_note: special });
  const b = prod({ product_key: "b", name: "Big Ounce", category: "Flower", price_sale: 240, sale_note: special });
  const m = dealMoney({ dealName: special, storeText: special, products: [a, b], ...noxx });
  assert.deepEqual([m.kind, m.lines, m.itemCount, m.shelfPrice], ["varies", ["Item prices vary"], 2, null]);
});

test("several items, not all with a sale price: 'Item prices vary'", () => {
  const special = "30% off Smokiez products";
  const a = prod({ product_key: "a", name: "Smokiez Watermelon", category: "Edibles", price_sale: 14, sale_note: special });
  const b = prod({ product_key: "b", name: "Smokiez Peach", category: "Edibles", price_sale: null, sale_note: special });
  const m = dealMoney({ dealName: special, storeText: special, products: [a, b], ...noxx });
  assert.deepEqual([m.kind, m.lines, m.itemCount], ["varies", ["Item prices vary"], 2]);
});

test("by product type (Matthew Dec 30): infused flower with no THC listed is taxed as over 35%, and says so", () => {
  const special = "25% off Kaviar Flower";
  const k = prod({ product_key: "kav", name: "Kaviar Cone", brand: "Kaviar", thc_text: null, price_sale: 21, sale_note: special });
  const m = dealMoney({ dealName: special, storeText: special, products: [k], ...noxx });
  assert.deepEqual([m.kind, m.lines, m.puffPrice, m.thcNote], ["puff", [`PUFF PRICE · ${money(otd(21, "concentrate"))} · TAX IN · over 35% THC`, "SHELF PRICE · $21 · BEFORE TAX"], otd(21, "concentrate"), "over 35% THC"]);
});

test("one item whose product type isn't known: SHELF PRICE only", () => {
  const special = "25% off the Mystery Box";
  const k = prod({ product_key: "box", name: "Mystery Box", brand: null, category: "Specials", thc_text: null, price_sale: 21, sale_note: special });
  const m = dealMoney({ dealName: special, storeText: special, products: [k], ...noxx });
  assert.deepEqual([m.kind, m.lines, m.puffPrice], ["shelf", ["SHELF PRICE · $21 · BEFORE TAX"], null]);
});

test("multi-buy: the store's own offer, no per-item total made up", () => {
  const t = "2/$100 or $60ea Ozone, Good Green, Select, VapinApe, Cookies, and Daze Off";
  const m = dealMoney({ dealName: t, storeText: t, products: [], ...noxx });
  assert.deepEqual([m.kind, m.lines, m.puffPrice, m.shelfPrice], ["offer", ["2 for $100 · before tax"], null, null]);
  const bogo = dealMoney({ dealName: "BOGO Wyld Gummies", storeText: "BOGO Wyld Gummies", products: [], ...noxx });
  assert.deepEqual([bogo.kind, bogo.lines], ["varies", ["Item prices vary"]]);
});

test("a percent with nothing listed under it never becomes a dollar figure", () => {
  const m = dealMoney({ dealName: "40% off entire store", storeText: "40% off entire store", products: [prod({ price_sale: 20 })], city: "East Peoria", storeSlug: "cloud-9-east-peoria" });
  assert.deepEqual([m.kind, m.lines, m.puffPrice, m.shelfPrice], ["varies", ["Item prices vary"], null, null]);
});

test("a price in the store's own words, item not on the menu: Puff Price by product type (Matthew Dec 30)", () => {
  // Flower: figured at 35% THC or under, marked. Peoria $25 = $31.25 (25 x 1.25).
  const t = "$25 Select 3.5g Flower - Rooted & Yeti";
  const m = dealMoney({ dealName: t, storeText: t, products: [], city: "Peoria", storeSlug: "aroma-hill-peoria" });
  assert.deepEqual([m.kind, m.lines, m.shelfPrice, m.source, m.puffPrice, m.thcNote],
    ["puff", ["PUFF PRICE · $31.25 · TAX IN · 35% THC or under", "SHELF PRICE · $25 · BEFORE TAX"], 25, "deal_words", 31.25, "35% THC or under"]);
  // Edibles: one tax, no mark ($33.75). Carts: taxed as over 35%, no mark ($35).
  const g = dealMoney({ dealName: "$25 Wyld Gummies", storeText: "$25 Wyld Gummies", products: [], city: "Peoria", storeSlug: "aroma-hill-peoria" });
  assert.deepEqual([g.kind, g.lines[0], g.thcNote], ["puff", "PUFF PRICE · $33.75 · TAX IN", null]);
  const c = dealMoney({ dealName: "$25 Select carts", storeText: "$25 Select carts", products: [], city: "Peoria", storeSlug: "aroma-hill-peoria" });
  assert.deepEqual([c.kind, c.lines[0], c.thcNote], ["puff", "PUFF PRICE · $35 · TAX IN", null]);
  // The type from the deal's category when its words don't say.
  const byCat = dealMoney({ dealName: "$25 Wyld", storeText: "$25 Wyld", category: "Edibles", products: [], city: "Peoria", storeSlug: "aroma-hill-peoria" });
  assert.equal(byCat.puffPrice, 33.75);
  // No product type anywhere: SHELF PRICE only.
  const none = dealMoney({ dealName: "$25 Doorbuster", storeText: "$25 Doorbuster", products: [], ...noxx });
  assert.deepEqual([none.kind, none.lines, none.puffPrice], ["shelf", ["SHELF PRICE · $25 · BEFORE TAX"], null]);
});

test("the deal's words name one menu item with a known tax type: PUFF PRICE", () => {
  const t = "$24.50 Dr. Greenthumbs LFG 3.5g";
  const m = dealMoney({ dealName: t, storeText: t, products: [prod({ product_key: "lfg-3.5", price_sale: 24.5 })], city: "Peoria" });
  assert.equal(m.kind, "puff");
  assert.equal(m.shelfPrice, 24.5);
  assert.equal(m.puffPrice, otd(24.5, "flower", "Peoria", ""));
});

test("sold out on the store's page: no money line, never the featured offer", () => {
  const m = dealMoney({ dealName: "Botanist BOLD 40% Off", storeText: "Botanist BOLD 40% Off", soldOut: true, products: [], city: "Springfield" });
  assert.deepEqual([m.kind, m.lines], ["sold_out", []]);
});

test("nothing usable: 'No single item price posted'", () => {
  const m = dealMoney({ dealName: "Free pre-roll with any purchase", storeText: "Free pre-roll with any purchase", products: [], ...noxx });
  assert.deepEqual([m.kind, m.lines], ["none", ["No single item price posted"]]);
});

test("an item the menu shows out of stock is not counted under the special", () => {
  const special = "50% Off Dr. Greenthumb 3.5g Flower";
  const lfg = prod({ product_key: "lfg|1/8oz", name: "Dr. Greenthumb's Pre-pack - LFG", price_sale: 24.5, sale_note: special, in_stock: false });
  const m = dealMoney({ dealName: special, storeText: special, products: [lfg], ...noxx });
  assert.equal(m.kind, "varies");
});
