import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  sizeFrom, compactRaw, dutchieProducts, sweedProducts, jointProducts, leafbridgeProducts, crescoProducts, janeProducts,
  htmlCardProducts, StoreProductSet, mapSafely, saveStoreProducts, productChanged, type StoreProduct,
} from "../../lib/scraper/storeProducts";
import { fullMenuAllowance } from "../../lib/scraper/menuClock";
import { dealRealCost, taxTierOf, itemsUnderSpecial, dealCostFromMenu } from "../../lib/scraper/dealCost";
import { statedPrices } from "../../lib/scraper/dealDetail";

const load = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
function find(o: unknown, ok: (x: Record<string, unknown>) => boolean): Record<string, unknown> | null {
  if (Array.isArray(o)) { for (const v of o) { const r = find(v, ok); if (r) return r; } return null; }
  if (o && typeof o === "object") {
    if (ok(o as Record<string, unknown>)) return o as Record<string, unknown>;
    for (const v of Object.values(o)) { const r = find(v, ok); if (r) return r; }
  }
  return null;
}

test("sizes come only from the menu's own words", () => {
  assert.deepEqual(sizeFrom("3.5g"), { grams: 3.5, mg: null, pack: null });
  assert.deepEqual(sizeFrom("1/8oz"), { grams: 3.5, mg: null, pack: null });
  assert.deepEqual(sizeFrom("1/4 oz"), { grams: 7, mg: null, pack: null });
  assert.deepEqual(sizeFrom(".5g"), { grams: 0.5, mg: null, pack: null });
  assert.deepEqual(sizeFrom("Wyld Gummies 100mg 10pk"), { grams: null, mg: 100, pack: 10 });
  assert.deepEqual(sizeFrom("each"), { grams: null, mg: null, pack: null });
  assert.deepEqual(sizeFrom("Glass Pipe"), { grams: null, mg: null, pack: null });
  assert.deepEqual(sizeFrom("Dr. Greenthumbs LFG 3.5g"), { grams: 3.5, mg: null, pack: null }); // "LFG" is not grams
});

test("Sweed (real Ivy Hall capture): one row per size, with stock, promo price, strain and image", () => {
  const p = find(load("../../reference-data/captures-jul09/sweed-169-flower.json"), (x) => Array.isArray(x.variants) && !!x.brand)!;
  const rows = sweedProducts(p);
  assert.equal(rows.length, (p.variants as unknown[]).length);
  const r = rows[0];
  assert.equal(r.name, "Lemon Voltage");
  assert.equal(r.size_text, "3.5g");
  assert.equal(r.grams, 3.5);
  assert.equal(r.price_regular, 30);
  assert.equal(r.price_sale, 25);
  assert.equal(r.qty, 68);
  assert.equal(r.in_stock, true);
  assert.equal(r.strain_type, "Sativa Dominant");
  assert.match(r.image_url!, /^https:\/\/media\.sweedpos\.com\//);
  assert.match(r.thc_text!, /^28\.538%$/);
  assert.ok(r.raw && JSON.stringify(r.raw).length < 4000);
});

test("Jane (real nuEra capture): each listed weight is its own row at its own price", () => {
  const rec = find(load("../../reference-data/captures-jul09/jane-1517-flower.json"), (x) => x.name === "Pineapple Express" && Array.isArray(x.available_weights))!;
  const rows = janeProducts(rec);
  assert.deepEqual(rows.map((r) => r.size_text), ["quarter ounce", "half ounce", "ounce"].filter((w) => rec[`price_${w.replace(" ", "_")}`] != null));
  for (const r of rows) {
    const key = r.product_key.split("|")[1];
    assert.equal(r.price_regular, Number(rec[`price_${key}`]));
    assert.equal(r.grams, { quarter_ounce: 7, half_ounce: 14, ounce: 28 }[key]);
    assert.equal(r.brand, "High Supply");
    assert.equal(r.strain_type, "hybrid");
    if (r.price_sale != null) assert.equal(r.sale_note, "ENTIRE-STORE-25%-OFF");
    else assert.equal(r.sale_note, null);
    assert.equal(r.in_stock, null); // Jane's cart limit is not stock
  }
});

test("Dutchie: every option with its own price; medical-only skipped; stock from the POS rows", () => {
  const p = {
    id: "abc", Name: "Daze Off Prepacks - Boarding Pass", brandName: "Daze Off", type: "Flower", subcategory: "prepacks", strainType: "Hybrid",
    Options: ["1/8oz", "1/4oz"], recPrices: [30, 55], recSpecialPrices: [20, null], special: true, medicalPrices: [28, 50],
    THCContent: { unit: "PERCENTAGE", range: [28.8] }, Image: "https://images.dutchie.com/x.jpg",
    POSMetaData: { children: [{ option: "1/8oz", quantityAvailable: 4 }, { option: "1/4oz", quantityAvailable: 0 }] },
    specialData: { saleSpecials: [{ specialName: "$20ea Select 3.5g Flower" }] },
  };
  const [a, b] = dutchieProducts(p);
  assert.deepEqual([a.size_text, a.grams, a.price_regular, a.price_sale, a.price_medical, a.qty, a.in_stock], ["1/8oz", 3.5, 30, 20, 28, 4, true]);
  assert.deepEqual([b.size_text, b.grams, b.price_regular, b.price_sale, b.qty, b.in_stock], ["1/4oz", 7, 55, null, 0, false]);
  assert.equal(a.sale_note, "$20ea Select 3.5g Flower");
  assert.equal(a.thc_text, "28.8%");
  assert.deepEqual(dutchieProducts({ ...p, medicalOnly: true }), []);
});

test("Joint: the menu's own THC text; rec variants only", () => {
  const s = {
    jointId: "c146", name: "OFF GAS", brandName: "FLORA", category: "FLOWER", strainType: "HYBRID", potencyThcRangeHigh: "28.1",
    potencyThcDisplayValue: "28.1%", primaryImage: "https://images.example/x.png", descriptionHtml: "<p>Off Gas is a cross</p>",
    variants: [{ option: "3.5 g", price: "45", menuType: "RECREATIONAL" }, { option: "3.5 g", price: "40", menuType: "MEDICAL" }],
  };
  const rows = jointProducts(s);
  assert.equal(rows.length, 1);
  assert.deepEqual([rows[0].thc_text, rows[0].grams, rows[0].price_regular, rows[0].image_url, rows[0].description], ["28.1%", 3.5, 45, "https://images.example/x.png", "Off Gas is a cross"]);
});

test("LeafBridge: every variant with rec, sale and medical price", () => {
  const rows = leafbridgeProducts({
    id: "1", name: "Banana Belts", brand: { name: "Grassroots" }, category: "FLOWER", menuTypes: ["RECREATIONAL"],
    potencyThc: { unit: "PERCENTAGE", range: [21.29] },
    variants: [{ option: "1g", priceRec: 13, specialPriceRec: 9, priceMed: 12, quantity: 5 }, { option: "3.5g", priceRec: 40 }],
  });
  assert.deepEqual(rows.map((r) => [r.size_text, r.price_regular, r.price_sale, r.price_medical, r.qty]), [["1g", 13, 9, 12, 5], ["3.5g", 40, null, null, null]]);
  assert.deepEqual(leafbridgeProducts({ id: "2", name: "Med", menuTypes: ["MEDICAL"], variants: [{ option: "1g", priceRec: 1 }] }), []);
});

test("Cresco (fixture shaped from the stores' answers): batch price, special's own title, stock", () => {
  const fx = load("../fixtures/cresco-browse.synthetic.json");
  const r0 = fx.answer.data[0];
  const [p] = crescoProducts(r0);
  assert.equal(p.price_regular, 55);
  assert.equal(p.price_sale, 13.75);
  assert.equal(p.sale_note, "Almost Gone - 75% Off");
  assert.equal(p.qty, 3);
  assert.equal(p.thc_text, "27.4%");
  assert.deepEqual(crescoProducts({ ...r0, hidden: true }), []);
});

test("Treez cards: every size on a card is a row; the card's link is the product page", () => {
  const fx = load("../fixtures/trinity-cards.synthetic.json");
  const mayday = fx.flower.find((c: { name: string }) => c.name === "Mayday");
  const rows = htmlCardProducts(mayday, "flower", "https://trinity.example/shop/flower");
  assert.deepEqual(rows.map((r) => [r.size_text, r.price_regular]), [["3.5g", 45], ["7g", 80]]);
  assert.equal(rows[0].product_url, "https://trinity.example/product/mayday");
  assert.equal(rows[0].thc_text, "28%");
  const sale = htmlCardProducts(fx.flower.find((c: { name: string }) => c.name === "Jokerz 31"), "flower", "https://trinity.example/");
  assert.deepEqual([sale[0].price_regular, sale[0].price_sale, sale[0].sale_note], [50, 35, "Sale"]);
  const bundle = htmlCardProducts(fx.flower.find((c: { name: string }) => c.name === "Flan"), "flower", "https://trinity.example/");
  assert.equal(bundle[0].sale_note, "2 for $70");
  // One price and no size pair (an accessory): one row at that price.
  const pipe = htmlCardProducts({ href: "/product/glass-pipe", name: "Glass Pipe", lines: ["Glass Pipe", "$15"] }, "accessories", "https://trinity.example/");
  assert.deepEqual(pipe.map((r) => [r.size_text, r.price_regular, r.product_url]), [[null, 15, "https://trinity.example/product/glass-pipe"]]);
  // Two prices and no pair: can't tell which is which, so nothing.
  assert.deepEqual(htmlCardProducts({ href: "/product/x", name: "X", lines: ["X", "$15", "$20"] }, "accessories", "https://trinity.example/"), []);
});

test("raw keeps the small fields only; the rest is in the page copy", () => {
  const raw = compactRaw({ a: 1, b: "x".repeat(400), c: Array.from({ length: 200 }, (_, i) => i), d: null, name: "kept out" }, ["name"])!;
  assert.equal(raw.a, 1);
  assert.equal(raw.b, undefined);
  assert.equal(raw.name, undefined);
  assert.equal(raw._left_to_page_copy, 2);
});

test("one bad record never stops the rest; duplicates keep the first", () => {
  const set = new StoreProductSet();
  set.add(mapSafely([{ id: "1", Name: "A", Options: ["1g"], recPrices: [10] }, { id: "1", Name: "A", Options: ["1g"], recPrices: [99] }, { Options: {} } as never], dutchieProducts));
  assert.equal(set.size, 1);
  assert.equal(set.list()[0].price_regular, 10);
});

test("rest-of-menu time: only what the run can spare, shared evenly", () => {
  const now = 1_000_000;
  // 10 stores left at ~40 s each need 400 s; 500 s to the last start leaves 100 s, shared by 11 stores.
  assert.equal(fullMenuAllowance({ now, stopAt: now + 500_000, storesAfter: 10, refMsSoFar: [40_000] }), 9090);
  // Nothing to spare: none.
  assert.equal(fullMenuAllowance({ now, stopAt: now + 300_000, storesAfter: 10, refMsSoFar: [40_000] }), 0);
  // A share under 5 s isn't worth starting.
  assert.equal(fullMenuAllowance({ now, stopAt: now + 440_000, storesAfter: 10, refMsSoFar: [40_000] }), 0);
  // The last store gets the lot, up to 60 s.
  assert.equal(fullMenuAllowance({ now, stopAt: now + 600_000, storesAfter: 0, refMsSoFar: [] }), 60_000);
  // Before any store is timed, 40 s each is assumed.
  assert.equal(fullMenuAllowance({ now, stopAt: now + 100_000, storesAfter: 2, refMsSoFar: [] }), 6666);
});

const prod = (over: Partial<StoreProduct>): StoreProduct => ({
  product_key: "k", store_product_id: "1", name: "LFG", brand: "Dr. Greenthumb's", category: "Flower", subcategory: null, strain_type: null,
  size_text: "3.5g", grams: 3.5, mg_total: null, pack_count: null, thc_text: "27%", cbd_text: null, price_regular: 49, price_sale: null,
  price_medical: null, sale_note: null, in_stock: true, qty: 4, product_url: null, image_url: null, description: null, raw: null, ...over,
});

test("price/stock change detection", () => {
  const old = { id: 1, product_key: "k", price_regular: 49, price_sale: null, price_medical: null, in_stock: true, qty: 4, last_changed_at: "x" };
  assert.equal(productChanged(old, prod({})), false);
  assert.equal(productChanged(old, prod({ price_sale: 24.5 })), true);
  assert.equal(productChanged(old, prod({ qty: 3 })), true);
});

test("saveStoreProducts: upserts by store + platform + product; a history row only for new or changed", async () => {
  const orig = globalThis.fetch;
  const calls: Array<{ method: string; url: URL; body: unknown }> = [];
  let missing = false;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const method = (init?.method || "GET").toUpperCase();
    const body = init?.body ? JSON.parse(String(init.body)) : null;
    calls.push({ method, url, body });
    if (missing) return new Response('{"code":"PGRST205"}', { status: 404 });
    if (url.pathname === "/rest/v1/store_products" && method === "GET") {
      return Response.json([
        { id: 1, product_key: "same", price_regular: 49, price_sale: null, price_medical: null, in_stock: true, qty: 4, last_changed_at: "2026-12-29T00:00:00Z" },
        { id: 2, product_key: "moved", price_regular: 49, price_sale: null, price_medical: null, in_stock: true, qty: 4, last_changed_at: "2026-12-29T00:00:00Z" },
      ]);
    }
    if (url.pathname === "/rest/v1/store_products") return Response.json((body as Array<{ product_key: string }>).map((r, i) => ({ id: 10 + i, product_key: r.product_key })));
    return new Response("", { status: 201 });
  }) as typeof fetch;
  try {
    const now = new Date("2026-12-30T16:00:00Z");
    const r = await saveStoreProducts({ supabaseUrl: "https://sb.example", serviceKey: "k" }, "noxx-east-peoria", "dutchie",
      [prod({ product_key: "same" }), prod({ product_key: "moved", price_sale: 24.5 }), prod({ product_key: "new" })], now);
    assert.deepEqual(r, { saved: 3, added: 1, changed: 1 });
    const get = calls.find((c) => c.method === "GET")!;
    assert.equal(get.url.searchParams.get("project_tag"), "eq.green");
    const up = calls.find((c) => c.method === "POST" && c.url.pathname === "/rest/v1/store_products")!;
    assert.equal(up.url.searchParams.get("on_conflict"), "listing_slug,platform,product_key");
    const rows = up.body as Array<Record<string, unknown>>;
    assert.equal(rows.find((x) => x.product_key === "same")!.last_changed_at, "2026-12-29T00:00:00Z");
    assert.equal(rows.find((x) => x.product_key === "moved")!.last_changed_at, now.toISOString());
    assert.ok(rows.every((x) => x.project_tag === "green" && !("first_seen_at" in x)));
    const hist = calls.find((c) => c.url.pathname === "/rest/v1/store_product_changes")!.body as Array<Record<string, unknown>>;
    assert.deepEqual(hist.map((h) => h.price_sale), [24.5, null]);
    missing = true;
    const r2 = await saveStoreProducts({ supabaseUrl: "https://sb.example", serviceKey: "k" }, "noxx-east-peoria", "dutchie", [prod({})], now);
    assert.match(r2.skipped!, /store_products not found .*not applied yet/);
  } finally {
    globalThis.fetch = orig;
  }
});

test("tax tier: certain from the product's type and THC, or none", () => {
  assert.equal(taxTierOf(prod({})), "flower");
  assert.equal(taxTierOf(prod({ thc_text: "51.22%" })), "concentrate");
  assert.equal(taxTierOf(prod({ thc_text: null })), null);
  assert.equal(taxTierOf(prod({ category: "Vaporizers", thc_text: null })), "concentrate");
  assert.equal(taxTierOf(prod({ category: "Edible", thc_text: null })), "edible");
  assert.equal(taxTierOf(prod({ category: "Accessories" })), null);
});

test("real cost: one exact menu item, the store's own price, tax in — otherwise no number", () => {
  const menu = [prod({ product_key: "lfg-3.5" }), prod({ product_key: "lfg-7", size_text: "7g", grams: 7, price_regular: 90 }), prod({ product_key: "other", name: "Kush Mints", brand: "Bedford Grow" })];
  const words = "50% off Dr. Greenthumbs LFG 1/8 oz now $24.50 (was $49)";
  const ok = dealRealCost({ storeText: words, statedPrices: statedPrices(words), products: menu, city: "Peoria" });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.pretax, 24.5);
    assert.equal(ok.source, "deal_words");
    assert.equal(ok.tier, "flower");
    assert.equal(ok.product.product_key, "lfg-3.5");
    assert.ok(ok.outTheDoor > 24.5);
  }
  // No size in the deal: it fits two sizes, so no number.
  const two = dealRealCost({ storeText: "Dr. Greenthumbs LFG 50% off", products: menu, city: "Peoria" });
  assert.deepEqual([two.ok, !two.ok && two.reason], [false, "the deal fits 2 menu items (sizes or products), not one"]);
  // A percent the menu doesn't show taken off: no number.
  const pct = dealRealCost({ storeText: "Dr. Greenthumbs LFG 3.5g 50% off", products: menu, city: "Peoria" });
  assert.deepEqual([pct.ok, !pct.ok && pct.reason], [false, "the store doesn't show the deal price for that item"]);
  // The menu's own sale price counts.
  const menuSale = dealRealCost({ storeText: "Dr. Greenthumbs LFG 3.5g 50% off", products: [prod({ product_key: "lfg-3.5", price_sale: 24.5 })], city: "Peoria" });
  assert.equal(menuSale.ok && menuSale.source, "menu_sale");
  // Deal words and menu disagree: no number.
  const clash = dealRealCost({ storeText: words, statedPrices: statedPrices(words), products: [prod({ product_key: "lfg-3.5", price_sale: 22 })], city: "Peoria" });
  assert.equal(!clash.ok && clash.reason, "the deal says $24.50 but the menu shows $22.00");
  // Bundles: no number.
  assert.equal(dealRealCost({ storeText: "Any 2 for $80 Dr. Greenthumbs LFG 3.5g", products: menu, city: "Peoria" }).ok, false);
  // Flower, THC not listed (Matthew Dec 30, "By product type"): taxed at 35% THC or under, and it says so.
  const noThc = dealRealCost({ storeText: words, statedPrices: statedPrices(words), products: [prod({ product_key: "lfg-3.5", thc_text: null })], city: "Peoria" });
  assert.deepEqual([noThc.ok, noThc.ok && noThc.tier, noThc.ok && noThc.thcNote, noThc.ok && noThc.outTheDoor], [true, "flower", "35% THC or under", 30.63]);
  assert.equal(ok.ok && ok.thcNote, null, "THC listed: no note");
  // A product type the menu doesn't give: no number.
  const noType = dealRealCost({ storeText: words, statedPrices: statedPrices(words), products: [prod({ product_key: "lfg-3.5", category: "Specials", thc_text: null })], city: "Peoria" });
  assert.equal(noType.ok, false);
  // Out of stock on the menu: no number.
  assert.equal(dealRealCost({ storeText: words, statedPrices: statedPrices(words), products: [prod({ product_key: "lfg-3.5", in_stock: false })], city: "Peoria" }).ok, false);
});

test("the store's own special name links a deal to its items (shapes from the Dec 30 NOXX and Cookies reads)", () => {
  const lfg = prod({ product_key: "lfg|1/8oz", name: "Dr. Greenthumb's Pre-pack - LFG", size_text: "1/8oz", thc_text: "24.14%", price_sale: 24.5, sale_note: "50% Off Dr. Greenthumb 3.5g Flower" });
  const bites = prod({ product_key: "bites|100 mg", name: "PUMPKIN BREAD BITES (5PK)", brand: "BUBBY'S BAKED", category: "EDIBLES", size_text: "100 mg", grams: null, mg_total: 100, thc_text: "100", price_regular: 25, price_sale: 15, sale_note: "40% OFF PUMPKIN BITES" });
  const other = prod({ product_key: "x|1g", name: "Other", price_sale: 10, sale_note: "$10ea Good Green 1g Infused Multipacks" });
  const one = dealCostFromMenu({ dealName: "50% off Dr. Greenthumb 3.5g Flower", storeText: "50% off Dr. Greenthumb 3.5g Flower", products: [lfg, other], city: "East Peoria" });
  assert.equal(one.ok && one.source, "menu_special");
  assert.equal(one.ok && one.pretax, 24.5);
  assert.equal(one.ok && one.product.name, "Dr. Greenthumb's Pre-pack - LFG");
  const edible = dealCostFromMenu({ dealName: "40% off Pumpkin Bites", storeText: "40% off Pumpkin Bites", products: [bites], city: "Peoria Heights" });
  assert.equal(edible.ok && edible.tier, "edible");
  // Several items under one special: no single number, but each item's own price.
  const two = itemsUnderSpecial({ dealName: "50% Off Dr. Greenthumb 3.5g Flower", products: [lfg, { ...lfg, product_key: "lfg2|1/8oz", price_sale: 22 }], city: "East Peoria" });
  assert.equal(two.count, 2);
  assert.equal(two.cheapest!.pretax, 22);
  const many = dealCostFromMenu({ dealName: "50% Off Dr. Greenthumb 3.5g Flower", storeText: "x", products: [lfg, { ...lfg, product_key: "lfg2|1/8oz" }], city: "East Peoria" });
  assert.equal(!many.ok && many.reason, "the store lists 2 items on this special");
  // Sold out under the special: not counted.
  assert.equal(itemsUnderSpecial({ dealName: "50% Off Dr. Greenthumb 3.5g Flower", products: [{ ...lfg, in_stock: false }], city: "East Peoria" }).count, 0);
});
