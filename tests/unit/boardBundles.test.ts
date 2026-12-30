// Unit tests for lib/boardBundles.ts (a store's bundle under its single-pack price on /cheapest, Dec 30, 2026).
// Titles are the stores' own, from the live deals of Dec 30, 2026. Run with `npm run test:unit`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { namesSize, asBundle, bundleFor, boardBundles } from "../../lib/boardBundles";
import type { CheapestBoard, CheapestItem } from "../../lib/menuPrices";

const noxx = { city: "East Peoria", listingSlug: "noxx-east-peoria" };
const deal = (id: string, title: string, category: string | null = null, slug = "noxx-east-peoria") => ({ id, listing_slug: slug, title, category });

test("gummies: NOXX's 5/$49 is 5 for $49, $13.18 each tax in (the same figure as NOXX's store page)", () => {
  const b = asBundle("gummies_100mg", deal("g5", "5/$49 or $12ea 100mg Gummies - Super Funny, Goody Bag, In-House…", "edibles"), noxx);
  assert.ok(b);
  assert.equal(b.qty, 5);
  assert.equal(b.shelf, 49);
  assert.equal(b.total, 65.91);
  assert.equal(b.each, 13.18);
  assert.equal(b.offer, "5 for $49");
  assert.equal(b.thcNote, null);
});

test("carts: 4/$80 1g carts = $27.90 each tax in at NOXX (25% excise, over 35% THC like the board)", () => {
  const b = asBundle("cart_1g", deal("c4", "4/$80 or $30 Under The Lights & Hustler's Ambition 1g Cart", "vapes"), noxx);
  assert.ok(b);
  assert.equal(b.each, 27.9);
  assert.equal(b.offer, "4 for $80");
});

test("eighths: a 3.5g two-pack counts and carries the THC words; Springfield's Ozone 2 for $40 is $20 each before tax", () => {
  const b = asBundle("eighth", deal("e2", "2/$50 Rythm & SolCanna 3.5g Prepack"), noxx);
  assert.ok(b);
  assert.equal(b.offer, "2 for $50");
  assert.equal(b.thcNote, "35% THC or under");
  const a = asBundle("eighth", deal("e3", "2 for $40 - Ozone 3.5g Flower", "flower", "ascend-cannabis-downtown-springfield"), {
    city: "Springfield",
    listingSlug: "ascend-cannabis-downtown-springfield",
  });
  assert.ok(a);
  assert.equal(a.shelf, 40);
  assert.equal(a.qty, 2);
});

test("only the size the board compares, named and nothing else", () => {
  const no: Array<[Parameters<typeof namesSize>[0], string]> = [
    ["gummies_100mg", "5/$35 or $10ea 50mg Edibles - Ozone, OGeez! Bigs, Super Funny, Legacy…"],
    ["gummies_100mg", "5 for $60 Kanha NANO 100mg 10pk"], // no "gummies" in the store's words
    ["gummies_100mg", "Otherside Cosmic Chews 2 for $20!"],
    ["gummies_100mg", "Good News High Dose Gummies: 1 for $12, 3 for $30"],
    ["cart_1g", "2/$95 or $60ea Vapin Ape, Fernway & High Wired 1g Full Spectrum AIO…"],
    ["cart_1g", "2/$80 or $50ea VapinApe, Cheech & Chong 1g All-In-One Vape"],
    ["cart_1g", "3/$60 or $25ea &Shine & High Supply 0.5g Carts"],
    ["cart_1g", "2/$100 or $60 Joos & Good Vibes 2g Carts"],
    ["cart_1g", "2 for $50 1g Vapes!"], // could be disposables: the words don't say cart
    ["cart_1g", "2 for $100 - Briq 2g Disposable Vapes"],
    ["eighth", "2/$60 or $35ea Blaze 3.5g, Triple Crown 5g, Simply Herb 5g Multipack…"],
    ["eighth", "2/$40 or $25ea Triple Crown 2.5g, Dogwalkers 1.75g, High Supply 2.5g…"],
    ["eighth", "5 for $40 - Ozone 1g Pre Rolls"],
    ["eighth", "2 for $75 - Ozone 7g Popcorn"],
    ["eighth", "Mix & Match Any 2 for $100"],
  ];
  for (const [ref, t] of no) assert.equal(namesSize(ref, t), false, `${ref}: ${t}`);
  assert.equal(namesSize("eighth", "Flora Arbor (Select) 3.5g Two for $60"), true);
  assert.equal(namesSize("cart_1g", "2/$48 Nature's Heritage 1g Live Resin Cartridges"), true);
  assert.equal(namesSize("gummies_100mg", "3/$45 or $22ea Rythm & FloraCal 100mg Live Rosin Gummies"), true);
});

test("a single price or a percent is not a bundle", () => {
  assert.equal(asBundle("gummies_100mg", deal("x", "Enliven 100mg Gummy Worms $15", "edibles"), noxx), null);
  assert.equal(asBundle("gummies_100mg", deal("y", "30% Eunoia 100mg Gummies", "edibles"), noxx), null);
});

test("shown only when cheaper each than the row's one pack; the cheapest-each bundle wins", () => {
  const deals = [
    deal("a", "2/$25 or $14ea 100mg Gummies - Ozone, Cosmic Chews, & Good News", "edibles"),
    deal("b", "5/$49 or $12ea 100mg Gummies - Super Funny, Goody Bag, In-House…", "edibles"),
    deal("c", "2/$30 or $16ea 100mg Gummies - Triple Crown & Enliven", "edibles"),
    deal("d", "5/$49 or $12ea 100mg Gummies", "edibles", "some-other-store"),
  ];
  assert.equal(bundleFor("gummies_100mg", deals, { ...noxx, otd: 13.45 })?.dealId, "b");
  assert.equal(bundleFor("gummies_100mg", deals, { ...noxx, otd: 13.18 }), null, "same each = nothing to add");
  // NOXX's cheapest eighth is $24.90 tax in; its 2/$50 prepack is $31.13 each: no line.
  assert.equal(bundleFor("eighth", [deal("e", "2/$50 Rythm & SolCanna 3.5g Prepack")], { ...noxx, otd: 24.9 }), null);
});

test("boardBundles keys rows like the usual-price map", () => {
  const row = (ref: CheapestItem["ref"], slug: string, city: string, otd: number): CheapestItem => ({
    ref, listingSlug: slug, storeName: slug, city, citySlug: city.toLowerCase().replace(/ /g, "-"), brand: null, product: "x", weight: null,
    regular: otd, pretax: otd, otd, onSale: false, checkedAt: "2026-12-30T19:09:00Z", sourceUrl: null,
  });
  const board: CheapestBoard = {
    byRef: {
      eighth: [row("eighth", "noxx-east-peoria", "East Peoria", 24.9)],
      cart_1g: [row("cart_1g", "aroma-hill-peoria", "Peoria", 35.28), row("cart_1g", "noxx-east-peoria", "East Peoria", 41.85)],
      gummies_100mg: [row("gummies_100mg", "noxx-east-peoria", "East Peoria", 13.45)],
    },
    stores: 2, newest: null, oldest: null,
  };
  const out = boardBundles(board, [
    deal("g", "5/$49 or $12ea 100mg Gummies - Super Funny, Goody Bag, In-House…", "edibles"),
    deal("c", "4/$80 or $30 Under The Lights & Hustler's Ambition 1g Cart", "vapes"),
    deal("e", "2/$50 Rythm & SolCanna 3.5g Prepack"),
  ]);
  assert.deepEqual(Object.keys(out).sort(), ["cart_1g|noxx-east-peoria", "gummies_100mg|noxx-east-peoria"]);
  assert.equal(out["cart_1g|noxx-east-peoria"].each, 27.9);
});
