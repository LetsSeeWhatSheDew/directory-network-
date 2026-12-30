import { test } from "node:test";
import assert from "node:assert/strict";
import { orderHref, orderFrom } from "../../lib/orderLink";

const NOXX = "https://noxx.com/stores/noxx-peoria/products/flower?sortby=pricelowtohigh&weight=1-8oz";

test("Dutchie store menus open at the right size, cheapest first", () => {
  assert.equal(orderHref({ ref: "eighth", sourceUrl: NOXX, platform: "dutchie" }), "https://noxx.com/stores/noxx-peoria/products/flower?sortby=pricelowtohigh&weight=1-8oz");
  assert.equal(orderHref({ ref: "cart_1g", sourceUrl: NOXX, platform: "dutchie" }), "https://noxx.com/stores/noxx-peoria/products/vaporizers?sortby=pricelowtohigh&weight=1g");
  assert.equal(orderHref({ ref: "gummies_100mg", sourceUrl: NOXX, platform: "dutchie" }), "https://noxx.com/stores/noxx-peoria/products/edibles?subcategory=gummies&sortby=pricelowtohigh");
});

test("other menus open at the page we read", () => {
  assert.equal(orderHref({ ref: "cart_1g", sourceUrl: "https://shop.aromahillcannabis.com/peoria/menu", platform: "sweed" }), "https://shop.aromahillcannabis.com/peoria/menu");
  // A Dutchie-looking path on another platform is left alone.
  assert.equal(orderHref({ ref: "cart_1g", sourceUrl: NOXX, platform: "jane" }), NOXX);
});

test("never a marketplace, never a bad link", () => {
  for (const u of ["https://leafly.com/dispensary-info/x", "https://weedmaps.com/dispensaries/x", "https://dutchie.com/dispensary/x", "https://www.iheartjane.com/stores/1", "javascript:alert(1)", "not a url", ""]) {
    assert.equal(orderHref({ ref: "eighth", sourceUrl: u, platform: "dutchie" }), null, u);
  }
  assert.equal(orderHref({ ref: "eighth", sourceUrl: null }), null);
});

test("tap source label is a plain token", () => {
  assert.match(orderFrom("compare", "cart_1g"), /^[A-Za-z0-9._-]{1,60}$/);
});
