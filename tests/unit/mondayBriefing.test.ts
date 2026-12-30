import { test } from "node:test";
import assert from "node:assert/strict";
import { briefPriceLines } from "../../lib/mondayBriefing";
import type { CheapestItem } from "../../lib/menuPrices";

const item = (slug: string, name: string, ref: CheapestItem["ref"], otd: number): CheapestItem => ({
  ref, listingSlug: slug, storeName: name, city: "Peoria", citySlug: "peoria", brand: null, product: "x",
  weight: null, regular: otd, pretax: otd, otd, onSale: false, checkedAt: "2026-12-29T12:00:00Z", sourceUrl: null,
});

const board = {
  byRef: {
    eighth: [item("me", "Mine", "eighth", 40), item("b", "Bee", "eighth", 35), item("c", "Cee", "eighth", 45)],
    cart_1g: [item("me", "Mine", "cart_1g", 30), item("b", "Bee", "cart_1g", 30), item("far", "Far", "cart_1g", 20)],
    gummies_100mg: [item("me", "Mine", "gummies_100mg", 20)],
  },
};
const near = (i: CheapestItem) => i.listingSlug !== "far";

test("Monday briefing: rank, cheapest store and gap; ties share #1; far stores and lone sizes left out", () => {
  const { lines, facts } = briefPriceLines(board, "me", near, (i) => i.storeName);
  assert.equal(lines.length, 2, "gummies has no nearby store to compare, so no line");
  assert.match(lines[0], /^Eighths? .*#2 of 3 stores at \$40\.00\. Cheapest is Bee at \$35\.00, \$5\.00 under you\.$/);
  assert.match(lines[1], /tied for cheapest of 2 stores at \$30\.00 out the door, with Bee\.$/, "the far $20 cart doesn't count");
  assert.deepEqual(facts.length, 2);
});

test("Monday briefing: the sample passes hidden names and they're used everywhere", () => {
  const alias = (i: CheapestItem) => (i.listingSlug === "me" ? "Your store" : `Store ${i.listingSlug.toUpperCase()}`);
  const { lines } = briefPriceLines(board, "me", near, alias);
  assert.ok(lines.every((l) => !/Bee|Cee/.test(l)), lines.join(" | "));
  assert.match(lines[0], /Store B/);
});
