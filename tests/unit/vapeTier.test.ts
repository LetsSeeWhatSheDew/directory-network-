// Dec 29, 2026: vapes are taxed by the THC in the solution (IDOR). A cart the
// menu lists at 35% THC or under is taxed at 10%, so our 25% total would be
// wrong: it is left out at write time and at read time.
import test from "node:test";
import assert from "node:assert/strict";
import { rejectReason } from "../../lib/scraper/menuCapture";
import { itemTotal, type MenuItem } from "../../lib/menuDealTotals";

const cart = (thcPct: number | null) =>
  ({ ref: "cart_1g", name: "Live Resin Cart", brand: "X", category: "vape", weight: "1g", regular: 40, sale: null, thc: null, thcPct, productId: null }) as unknown as Parameters<typeof rejectReason>[0];

test("a cart listed at 35% THC or under is dropped", () => {
  assert.match(String(rejectReason(cart(30))), /10% tier/);
  assert.match(String(rejectReason(cart(35))), /10% tier/);
});
test("a cart over 35% THC, or with none listed, is kept", () => {
  assert.equal(rejectReason(cart(85)), null);
  assert.equal(rejectReason(cart(null)), null);
});
test("a deal total skips a low-THC vape", () => {
  const base: MenuItem = { raw_brand: "X", raw_name: "Cart", raw_weight: "1g", raw_price: 40, price_pretax: 40, price_out_the_door: 52, is_on_sale: false, scraped_at: "2026-12-29T12:00:00Z", canonical_category: "vape" };
  assert.equal(itemTotal({ ...base, thc_pct: 30 }, 20), null);
  assert.notEqual(itemTotal({ ...base, thc_pct: 88 }, 20), null);
});
