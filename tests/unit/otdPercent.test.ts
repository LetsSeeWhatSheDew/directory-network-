import { test } from "node:test";
import assert from "node:assert/strict";
import { payShareFor, payShareText, otdShort, kindOf } from "../../lib/otd";
import { ratesFor } from "../../lib/otd";
import { calculateOutTheDoor } from "../../lib/taxRates";

// Out the door for percent deals (Dec 27, 2026). Illinois taxes what you pay,
// so a 50%-off item rings up at 0.5 x (1 + tax) of the tag.
// NOXX East Peoria: 6.25% state + 2.25% local + 3% county + 3% city cannabis
// = 14.5% on the shelf price, beside the excise (lib/taxRates STORE_LOCAL_SALES_TAX).

const noxx = { city: "East Peoria", listing_slug: "noxx-east-peoria", discount_unit: "percent", discount_type: "percentage" };

test("50% off a vape at NOXX: $10 tag rings up $6.98", () => {
  const ps = payShareFor({ ...noxx, deal_title: "Cresco .5g and 1g Liquid Live Resin Cartridge", discount_value: 50 })!;
  assert.equal(ps.tier, "concentrate");
  // Dec 30, 2026: each tax on the shelf price, none on the excise: 5 x (1 + 0.25 + 0.145) = 6.975.
  assert.equal(ps.low, 6.98);
  assert.equal(ps.high, 6.98);
  assert.equal(payShareText(ps), "$10 tag → $6.98 out the door");
});

test("flower and edibles use their own excise", () => {
  assert.equal(payShareFor({ ...noxx, deal_title: "Cookies 3.5g Flower", discount_value: 50 })!.low, 6.23); // 5 x (1 + 0.10 + 0.145) = 6.225
  assert.equal(payShareFor({ ...noxx, deal_title: "100mg Gummies", discount_value: 50 })!.low, 6.73); // 5 x (1 + 0.20 + 0.145) = 6.725
});

test("storewide deal (type unknown) is a range over the three tiers", () => {
  const ps = payShareFor({ ...noxx, deal_title: "Get it GONE 70% Off", discount_value: 70 })!;
  assert.equal(ps.tier, null);
  assert.equal(ps.low, 3.74); // 3 x (1 + 0.10 + 0.145) = 3.735
  assert.equal(ps.high, 4.19); // 3 x (1 + 0.25 + 0.145) = 4.185
  assert.equal(payShareText(ps), "$10 tag → $3.74–$4.19 out the door");
});

test("the line matches the full calculator for a known shelf price", () => {
  const r = ratesFor("Springfield")!;
  const ps = payShareFor({ city: "Springfield", deal_title: "40% off vape carts", discount_unit: "percent", discount_value: 40 })!;
  const exact = calculateOutTheDoor(6, "concentrate", r).outTheDoor; // a $10 tag at 40% off = $6 on the shelf
  assert.equal(ps.low, Math.round(exact * 100) / 100);
});

test("no number when we'd have to guess", () => {
  assert.equal(payShareFor({ ...noxx, deal_title: "Up to 50% off everything", discount_value: 50 }), null, "up to");
  assert.equal(payShareFor({ ...noxx, deal_title: "$10 off carts", discount_unit: "dollars", discount_type: "fixed_amount", discount_value: 10 }), null, "dollars off");
  assert.equal(payShareFor({ ...noxx, city: "Chicago", listing_slug: null, deal_title: "20% off flower", discount_value: 20 }), null, "city we have no rates for");
  assert.equal(payShareFor({ ...noxx, deal_title: "100% off", discount_value: 100 }), null, "100%");
  assert.equal(payShareFor({ ...noxx, deal_title: "Free", discount_value: 0 }), null, "0%");
});

test("otdShort: real total for a priced deal, nothing for percent (real totals only)", () => {
  assert.equal(otdShort({ city: "East Peoria", listing_slug: "noxx-east-peoria", deal_title: "$12ea Rythm and High Supply 1g Infused Preroll Single", discount_unit: null, discount_type: "fixed_price" }), "Puff Price $16.74, tax in, over 35% THC");
  assert.equal(otdShort({ ...noxx, deal_title: "Cookies 3.5g Flower", discount_value: 50 }), null);
  assert.equal(otdShort({ ...noxx, deal_title: "BOGO pre-rolls", discount_unit: null, discount_type: "other" }), null);
});

test("kindOf reads the words before the category", () => {
  assert.equal(kindOf("Live Resin Cartridge", "flower"), "vape");
  assert.equal(kindOf("Something nice", "edibles"), "edible");
  assert.equal(kindOf("Storewide sale", null), null);
});

test("buy-X-get-one penny deals are not a price (live /out-the-door bug, Dec 27)", async () => {
  const { parsePrice, otdFor } = await import("../../lib/otd");
  assert.equal(parsePrice("Buy 3, Get 1 for $0.05 - Simply Herb 3.5g Flower"), null);
  assert.equal(parsePrice("5 for $30 - Simply Herb 1g Pre Rolls")?.each, 6);
  assert.equal(otdFor({ deal_title: "Buy 2 get 1 for $0.01 vape", city: "Springfield" }), null);
  assert.equal(parsePrice("$0.50 pre-roll add-on"), null);
});

// The Out-the-Door Price as a feature (Dec 27, 2026): one name, one tag, the
// same numbers on the site, in email and in the open feed / AI data server.
test("otdParts: the tag's number and note", async () => {
  const { otdParts } = await import("../../lib/otd");
  // Percent deals post no price, so no tag (Matthew Dec 27: "Real Totals please").
  assert.equal(otdParts({ ...noxx, deal_title: "Cresco Live Resin Cartridge", discount_value: 50 }), null);
  assert.equal(otdParts({ ...noxx, deal_title: "Get it GONE 70% Off", discount_value: 70 }), null);
  assert.deepEqual(otdParts({ city: "East Peoria", listing_slug: "noxx-east-peoria", deal_title: "$12ea Infused Preroll Single", discount_type: "fixed_price" }), { value: "$16.74", note: "tax in · over 35% THC", kind: "total", city: "East Peoria" });
  assert.equal(otdParts({ ...noxx, deal_title: "Up to 50% off", discount_value: 50 }), null);
});

test("otdJson: feed and AI server get the same numbers, plus where they come from", async () => {
  const { otdJson } = await import("../../lib/otd");
  const { TAX_RATES_LAST_UPDATED } = await import("../../lib/taxRates");
  // A percent deal posts no price, so the feed gives no total either (Dec 30, 2026: it used to say
  // "Each $10 on the tag rings up about $X", a dollar figure made from a percent).
  assert.equal(otdJson({ ...noxx, deal_title: "Cresco Live Resin Cartridge", discount_value: 50 }, "https://www.puffprice.com"), null);
  assert.equal(otdJson({ ...noxx, deal_title: "Get it GONE 70% Off", discount_value: 70 }, "https://www.puffprice.com"), null);
  const priced = otdJson({ city: "East Peoria", listing_slug: "noxx-east-peoria", deal_title: "$12ea Infused Preroll Single", discount_type: "fixed_price" }, "https://x")!;
  assert.equal(priced.kind, "total");
  assert.equal(priced.tax_rates_checked, TAX_RATES_LAST_UPDATED);
  assert.equal(priced.how_it_works, "https://x/out-the-door");
  assert.ok(!/\$10 on the tag|per_10/.test(JSON.stringify(priced)));
  // Original keys kept for anyone already reading the AI server.
  for (const k of ["line", "shelf_price", "quantity", "total", "each", "tax"]) assert.ok(k in priced, k);
  assert.equal(priced.total, 16.74); // 12 x (1 + 0.25 + 0.145)
});

test("the feature has one name, set in lib/brand.ts and used by the tag", async () => {
  const { brand } = await import("../../lib/brand");
  const { readFileSync } = await import("node:fs");
  assert.equal(brand.otd.name, "Puff Price"); // renamed Dec 29, 2026 (Matthew)
  assert.equal(brand.otd.href, "/out-the-door");
  // Dec 29, 2026: the tag moved to PuffTag.tsx so client tools (budget, calculator) use the same one; Kit re-exports it.
  const tag = readFileSync(new URL("../../app/components/gold/PuffTag.tsx", import.meta.url), "utf8");
  assert.match(tag, /brand\.otd\.tag/, "the tag must read its label from lib/brand.ts");
  const kit = readFileSync(new URL("../../app/components/gold/Kit.tsx", import.meta.url), "utf8");
  assert.match(kit, /from "\.\/PuffTag"/, "Kit must use the one tag in PuffTag.tsx");
  const line = readFileSync(new URL("../../app/components/OtdLine.tsx", import.meta.url), "utf8");
  assert.match(line, /OtdTag/, "OtdLine must use the same tag");
});

// Dec 30, 2026 (GPT-2 QA + 86 Ill. Adm. Code 424.105 / 425.105 / 130.435): no tax is charged on the
// cannabis excise. Peoria, $18 shelf price: flower 18 + 1.80 + 9% (1.62) + 3% + 3% (1.08) = 22.50.
test("each tax is figured on the shelf price, never on the excise", async () => {
  const { menuOtd, tierOfCategory } = await import("../../lib/otd");
  const r = ratesFor("Peoria")!;
  assert.equal(Math.round(calculateOutTheDoor(18, "flower", r).outTheDoor * 100) / 100, 22.5);
  assert.equal(Math.round(calculateOutTheDoor(18, "concentrate", r).outTheDoor * 100) / 100, 25.2);
  assert.equal(Math.round(calculateOutTheDoor(18, "edible", r).outTheDoor * 100) / 100, 24.3);
  const c = calculateOutTheDoor(18, "flower", r);
  assert.equal(Math.round(c.stateSalesTax * 10000) / 10000, 1.125); // 6.25% of 18, not of 19.80
  assert.equal(Math.round(c.countyCannabisTax * 10000) / 10000, 0.54);
  // Saved menu totals from older reads are refigured from the shelf price.
  assert.equal(menuOtd(18, tierOfCategory("flower"), "Peoria", "aroma-hill-peoria", 22.77), 22.5);
  assert.equal(menuOtd(18, tierOfCategory("vape"), "Chicago", null, 25.88), 25.88, "no rates: the saved total stays");
  assert.equal(menuOtd(18, tierOfCategory("pre-roll"), "Peoria", null, 22.77), 22.77, "unknown type: the saved total stays");
});

// Dec 30, 2026 (Claude 2's find): "1g Full Spectrum Oil" fell to the gram rule and was taxed as flower (10%).
test("oils, syringes and other extracts are concentrates; the form wins for edibles", () => {
  assert.equal(kindOf("$25ea Good Green 1g Full Spectrum Oil", null), "concentrate");
  assert.equal(kindOf("Mozey 1g Concentrate", null), "concentrate");
  assert.equal(kindOf("FSO Syringe 1g", null), "concentrate");
  assert.equal(kindOf("RSO Applicator 1g", null), "concentrate");
  assert.equal(kindOf("1g Distillate", null), "concentrate");
  assert.equal(kindOf("2g Hash", null), "concentrate");
  assert.equal(kindOf("1g Live Resin Crumble", null), "concentrate");
  assert.equal(kindOf("Kief 1g", null), "concentrate");
  assert.equal(kindOf("Distillate Cartridge 1g", null), "vape");
  assert.equal(kindOf("Live Rosin Gummies 100mg", null), "edible");
  assert.equal(kindOf("THC Tincture Oil 30ml", null), "edible");
  assert.equal(kindOf("Capsules 10mg 10ct", null), "edible");
  assert.equal(kindOf("Kush Mints Live Resin 1g", null), "concentrate");
  assert.equal(kindOf("Cookies 3.5g Flower", null), "flower");
  // At NOXX: a $25 oil gets the 25% excise, as a 1g concentrate does.
  assert.equal(payShareFor({ ...noxx, deal_title: "Good Green 1g Full Spectrum Oil", discount_value: 50 })!.tier, "concentrate");
});

// Matthew, Dec 30, 2026 ("By product type"): edibles and carts always get a Puff Price; flower gets
// one marked "35% THC or under", since a deal's words don't give its THC. $25 in Peoria, hand math
// at Peoria's rates: flower 25 x 1.25 = $31.25, edible 25 x 1.35 = $33.75, cart 25 x 1.40 = $35.00.
test("posted price by product type: flower marked 35% THC or under, edibles and carts unmarked", async () => {
  const { otdFor, otdParts, THC_UNDER } = await import("../../lib/otd");
  const at = { city: "Peoria", listing_slug: "aroma-hill-peoria", discount_type: "fixed_price" };
  const flower = otdFor({ ...at, deal_title: "$25 eighths" })!;
  assert.deepEqual([flower.total, flower.tier, flower.thcNote], [31.25, "flower", THC_UNDER]);
  assert.deepEqual(otdParts({ ...at, deal_title: "$25 eighths" }), { value: "$31.25", note: "tax in · 35% THC or under", kind: "total", city: "Peoria" });
  const preroll = otdFor({ ...at, deal_title: "$5 pre-rolls" })!;
  assert.equal(preroll.thcNote, THC_UNDER);
  const gummies = otdFor({ ...at, deal_title: "$25 Wyld gummies" })!;
  assert.deepEqual([gummies.total, gummies.tier, gummies.thcNote], [33.75, "edible", null]);
  const cart = otdFor({ ...at, deal_title: "$25 1g carts" })!;
  assert.deepEqual([cart.total, cart.tier, cart.thcNote], [35, "concentrate", null]);
  // Kaviar (a K) is an infused pre-roll brand: taxed as over 35%, marked.
  const kav = otdFor({ ...at, deal_title: "$21 Kaviar Pre-roll" })!;
  assert.deepEqual([kav.tier, kav.thcNote], ["concentrate", "over 35% THC"]);
});

// Found live Dec 30, 2026 on /deals/vapes once the THC words showed: "1g Full Spectrum AIO" was read as
// flower from its size. AIO is an all-in-one vape, and a bare size never outranks the deal's category.
test("product type: AIO is a vape; a bare size yields to the deal's category", async () => {
  const { otdFor, kindOf } = await import("../../lib/otd");
  const at = { city: "Peoria", listing_slug: "aroma-hill-peoria", discount_type: "fixed_price" };
  const aio = otdFor({ ...at, deal_title: "2 for $95 Vapin Ape 1g Full Spectrum AIO", category: "vape" })!;
  assert.deepEqual([aio.kind, aio.tier, aio.thcNote], ["vape", "concentrate", null]);
  assert.equal(kindOf("$40 Select 1g Live", "Vapes"), "vape");
  assert.equal(kindOf("$40 Select 1g Live", "Edibles"), "edible");
  // No category: a bare size still reads as flower; flower words still win over a category.
  assert.equal(kindOf("$10 1g Kush", null), "flower");
  assert.equal(otdFor({ ...at, deal_title: "$10 1g Kush" })!.thcNote, "35% THC or under");
  assert.equal(kindOf("$25 eighths", "Vapes"), "flower");
});

// The Dec 30, 2026 live check of all 159 priced deals: 7 read as the wrong product type. Names as the
// stores post them (NOXX East Peoria, SHARE); NOXX's own page shows the Ozone offer is 2g vapes.
test("live misreads: infused multipacks and moon rocks, Rove Reload, rosin belts, Ozone isn't ounces", async () => {
  const { kindOf, tierByKind } = await import("../../lib/otd");
  const read = (t: string) => { const k = kindOf(t, null); return [k, tierByKind(k, t)?.thcNote ?? null]; };
  assert.deepEqual(read("$10ea Good Green 1g Infused Multipacks"), ["concentrate", "over 35% THC"]);
  assert.deepEqual(read("$30ea Dogwalkers 2.25g Infused Multipack"), ["concentrate", "over 35% THC"]);
  assert.deepEqual(read("$35ea Kaviar 1g Moonrock"), ["concentrate", "over 35% THC"]);
  assert.deepEqual(read("$56 Rove 1g Reload"), ["vape", null]);
  assert.deepEqual(read("2 for $35 Nomad x Kanha Rosin Belts"), ["edible", null]);
  assert.deepEqual(read("2/$100 or $60ea Ozone, Good Green, Select, VapinApe, Cookies, and Daze Off"), [null, null]);
  // What must not change: plain multipacks are pre-rolls, Ozone flower is flower, "Pre Rolls" with a space,
  // a strain called "Black Belt" stays flower, "Kush Mints Live Resin" stays a concentrate, OZ still means ounces.
  assert.deepEqual(read("$32 Honor Roll 3.5g Multipack *NEW"), ["preroll", "35% THC or under"]);
  assert.deepEqual(read("2 for $40 - Ozone 3.5g Flower"), ["flower", "35% THC or under"]);
  assert.deepEqual(read("5 for $40 - Ozone 1g Pre Rolls"), ["preroll", "35% THC or under"]);
  assert.deepEqual(read("$40 Black Belt OG 3.5g"), ["flower", "35% THC or under"]);
  assert.equal(kindOf("Kush Mints Live Resin 1g", null), "concentrate");
  assert.equal(kindOf("$120 Botanist OZ", null), "flower");
  assert.equal(kindOf("2/$25 or $14ea 100mg Gummies - Ozone, Cosmic Chews, & Good News", null), "edible");
});

// Dec 30, 2026 (the /cheapest bundle line): the brand "Under The Lights" read as a price ceiling ("under $X"),
// so NOXX's 4-for-$80 carts showed no Puff Price. "under" is a ceiling only before a price.
test("live misread: Under The Lights is a brand, not 'under $X'", async () => {
  const { parsePrice, otdFor } = await import("../../lib/otd");
  const p = parsePrice("4/$80 or $30 Under The Lights & Hustler's Ambition 1g Cart", "vapes");
  assert.equal(p?.qty, 4);
  assert.equal(p?.price, 80);
  assert.equal(p?.kind, "vape");
  // 80 x (1 + 25% excise + 14.5% at NOXX's address) = $111.60, $27.90 each.
  const o = otdFor({ title: "4/$80 or $30 Under The Lights & Hustler's Ambition 1g Cart", category: "vapes", listing_slug: "noxx-east-peoria" }, "East Peoria");
  assert.equal(o?.total, 111.6);
  assert.equal(o?.each, 27.9);
  // Still ceilings: "under $30", "$25 or less", "starting at $20", "from $15".
  assert.equal(parsePrice("Eighths under $30", "flower"), null);
  assert.equal(parsePrice("Eighths under$30", "flower"), null);
  assert.equal(parsePrice("Carts $25 or less", "vapes"), null);
  assert.equal(parsePrice("Gummies starting at $20", "edibles"), null);
});

test("category words follow the same rules (lib/inferCategory)", async () => {
  const { inferCategory } = await import("../../lib/inferCategory");
  assert.equal(inferCategory("Nomad x Kanha Rosin Belts"), "edibles");
  assert.equal(inferCategory("Live Rosin Gummies"), "edibles");
  assert.equal(inferCategory("Kush Mints Live Resin"), null);
  assert.equal(inferCategory("Rove 1g Reload"), "vapes");
  assert.equal(inferCategory("Kaviar 1g Moonrock"), "flower");
  assert.equal(inferCategory("Good Green 1g Infused Multipacks"), "flower");
  // A bare gram size with no type word is flower, as the tax rule reads it (Dec 31, 2026: SHARE's "3.5g For $20!"
  // was Deal of the Day but missing from /deals/flower).
  assert.equal(inferCategory("3.5g For $20!"), "flower");
  assert.equal(inferCategory("28g For $120"), "flower");
  assert.equal(inferCategory("1g Full Spectrum AIO"), "vapes");
  assert.equal(inferCategory("Wana 100mg Gummies $18"), "edibles");
  assert.equal(inferCategory("20% off storewide"), null);
  const { effectiveCategory } = await import("../../lib/inferCategory");
  assert.equal(effectiveCategory({ category: null, deal_title: "3.5g For $20!" }), "flower");
  assert.equal(effectiveCategory({ category: "other", deal_title: "3.5g For $20!" }), "flower");
  assert.equal(effectiveCategory({ category: "vapes", deal_title: "1g Full Spectrum AIO" }), "vapes");
  assert.equal(effectiveCategory({ category: "flower", deal_title: "20% off" }), "flower");
  // A saved label that names no type and words that say nothing keep the saved label.
  assert.equal(effectiveCategory({ category: "other", deal_title: "Daily special" }), "other");
});
