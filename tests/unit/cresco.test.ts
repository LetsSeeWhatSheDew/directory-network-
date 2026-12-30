import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  parseCrescoBrowseRequest, crescoBrowseRecords, crescoCandidates, crescoSalePrice, splitCandidates, MENU_SOURCES,
  type CrescoRecord,
} from "../../lib/scraper/menuCapture";

// Shapes from the stores' own menus (Cloud9 East Peoria / Springfield, Sunnyside
// Champaign), 2026-12-29; names, prices and ids made up.
const fx = JSON.parse(readFileSync(new URL("../fixtures/cresco-browse.synthetic.json", import.meta.url), "utf8"));
const flower: CrescoRecord[] = fx.answer.data;
const carts: CrescoRecord[] = fx.carts;
const gummies: CrescoRecord[] = fx.gummies;
const NOW = Date.parse("2026-12-29T22:00:00Z");
const one = (r: CrescoRecord, ref: "eighth" | "cart_1g" | "gummies_100mg", store = 974) => crescoCandidates(r, ref, store, NOW);

test("the page's own browse request gives the store and only the app's own headers", () => {
  const h = parseCrescoBrowseRequest(fx.request.url, fx.request.headers)!;
  assert.equal(h.storeId, 974);
  assert.deepEqual(Object.keys(h.headers).sort(), ["accept", "ordering_app_id", "store_id", "x-api-key", "x-client-version"]);
  assert.equal(h.headers["x-api-key"], "test-public-key"); // read from the page, never from code
  // Not a browse call, not Cresco's host, or no store: nothing to replay.
  assert.equal(parseCrescoBrowseRequest("https://api.crescolabs.com/p/stores?ids=970", fx.request.headers), null);
  assert.equal(parseCrescoBrowseRequest("https://api.example.com/p/inventory/op/browse?category=flower", fx.request.headers), null);
  assert.equal(parseCrescoBrowseRequest(fx.request.url, { "x-api-key": "k" }), null);
});

test("a browse answer without data[] is a changed shape, not an empty menu", () => {
  assert.equal(crescoBrowseRecords(fx.answer).records.length, 3);
  assert.equal(crescoBrowseRecords(fx.answer).total, 3);
  assert.throws(() => crescoBrowseRecords({ rows: 0 }), /changed shape/);
});

test("an eighth with a plain percent-off special reads regular and sale", () => {
  const [c] = one(flower[0], "eighth");
  assert.equal(c.name, "Test Kush Flower"); // the name the menu card shows
  assert.equal(c.brand, "Rythm");
  assert.equal(c.regular, 55);
  assert.equal(c.sale, 13.75);
  assert.equal(c.thcPct, 27.4);
  assert.equal(c.weight, "3.5g");
});

test("a bundle special is not today's price: regular only", () => {
  const [c] = one(flower[2], "eighth");
  assert.equal(c.regular, 35);
  assert.equal(c.sale, null);
  const [g] = one(gummies[2], "gummies_100mg"); // "1 for $12, 3 for $30"
  assert.equal(g.regular, 18);
  assert.equal(g.sale, null);
});

test("only 3.5g flower is an eighth", () => {
  assert.equal(one(flower[1], "eighth").length, 0); // 14g
  assert.equal(one(carts[0], "eighth").length, 0);
});

test("carts are 1g cartridges; all-in-ones and half grams are skipped", () => {
  const [c] = one(carts[0], "cart_1g");
  assert.equal(c.sale, 42);
  assert.equal(c.thcPct, 72.9);
  assert.equal(one(carts[1], "cart_1g").length, 0);
  assert.equal(one(carts[2], "cart_1g").length, 0);
});

test("gummies need 100mg THC only, on a gummy or chew", () => {
  const [g] = one(gummies[0], "gummies_100mg");
  assert.equal(g.weight, "100mg");
  assert.equal(g.sale, 22.5);
  assert.equal(one(gummies[1], "gummies_100mg").length, 0); // CBN adds to usable_total
  assert.equal(one(gummies[3], "gummies_100mg").length, 0); // mints
  const tenTens = { ...gummies[0], name: "Test Gummies 10mg x 10 (100mg)" };
  assert.equal(one(tenTens, "gummies_100mg").length, 0);
});

test("another store's record, a medical-only one, a hidden one or a sold-out one is never read", () => {
  assert.equal(one(flower[0], "eighth", 970).length, 0);
  assert.equal(one({ ...flower[0], usage_type: "medical" }, "eighth").length, 0);
  assert.equal(one({ ...flower[0], hidden: true }, "eighth").length, 0);
  assert.equal(one({ ...flower[0], total_remaining_sellable_qty: 0 }, "eighth").length, 0);
});

test("a special with a condition, outside its dates, or whose math is off gives no sale price", () => {
  const r = flower[0];
  const s = r.applied_special!;
  const sale = (patch: object, rec: Partial<CrescoRecord> = {}) => crescoSalePrice({ ...r, ...rec, applied_special: { ...s, ...patch } }, 55, 974, NOW);
  assert.equal(sale({}), 13.75);
  assert.equal(sale({ minimum_cart_grand_total: 100 }), null);
  assert.equal(sale({ promo_codes: ["NEWYEAR"] }), null);
  assert.equal(sale({ tier_id: 3 }), null);
  assert.equal(sale({ uses_per_customer: 1 }), null);
  assert.equal(sale({ targets: [{ quantity: 3 }] }), null);
  assert.equal(sale({ discount_level: "cart" }), null);
  assert.equal(sale({ usage_type: "medical" }), null);
  assert.equal(sale({ store_ids: [970] }), null);
  assert.equal(sale({ end_date_utc: "2026-12-01T00:00:00Z" }), null);
  assert.equal(sale({ start_date_utc: "2027-01-05T00:00:00Z" }), null);
  assert.equal(sale({ discount_percent: 50 }), null); // 55 × 0.5 ≠ 13.75
  assert.equal(sale({ id: 1 }), null); // not the special the record says applies
  assert.equal(sale({}, { discounted_price: 60 }), null); // not below regular
  // set price on one item
  assert.equal(crescoSalePrice(flower[1], 85, 974, NOW), 55);
  assert.equal(crescoSalePrice({ ...flower[1], discounted_price: 54 }, 85, 974, NOW), null);
});

test("several batches of one product keep one row, the lowest price", () => {
  const batches = [flower[0], { ...flower[0], id: 1009, discounted_price: null, applied_special: null, applied_special_id: null }];
  const { kept } = splitCandidates(batches.flatMap((r) => one(r, "eighth")));
  assert.equal(kept.length, 1);
  assert.equal(kept[0].sale, 13.75);
});

test("the three Cresco stores are configured with the app's own store ids", () => {
  for (const [slug, id] of [["cloud-9-east-peoria", 974], ["shangri-la-springfield", 970], ["sunnyside-champaign", 86]] as const) {
    assert.equal(MENU_SOURCES[slug].platform, "cresco");
    assert.equal(MENU_SOURCES[slug].crescoStoreId, id);
    assert.match(MENU_SOURCES[slug].url, /^https:\/\/www\.(cloud9dispensaries|sunnyside)\.shop\/menu\//);
  }
});
