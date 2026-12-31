// Unit tests: one dollar pick on every surface (Dec 31, 2026; Matthew: "Match every surface / Deal of the Day,
// share images and social posts name the same dollar pick"). Deal of the Day (lib/dealOfTheDay), the homepage with
// no location (lib/home/topPick), the daily post and the town post (lib/social/build) and the town ticket
// (lib/cheapestDeal townCheapestDeal) all name the same deal, and say "cheapest" only for a priced eighth deal.
import { test } from "node:test";
import assert from "node:assert/strict";
import { pickDealOfTheDay, dotdCopy, dollarOf, regionPickAtSize, type LiveDeal } from "../../lib/dealOfTheDay";
import { pickAtSize, pickTopDeal, pickLabel } from "../../lib/home/topPick";
import { townCheapestDeal, countLine } from "../../lib/cheapestDeal";
import { buildSaving, buildCity } from "../../lib/social/build";
import { savingCaption, cityCaption } from "../../lib/social/captions";
import type { GoldDeal } from "../../lib/home/goldData";

const NOW = Date.parse("2026-12-31T16:00:00Z");
const hoursAgo = (h: number) => new Date(NOW - h * 3600_000).toISOString();
let n = 0;
type Opt = Partial<LiveDeal> & Record<string, unknown>;
const priced = (puff: number, shelf: number, readAt: string | null = null) =>
  ({
    kind: "puff",
    lines: [`PUFF PRICE · $${puff} · TAX IN`, `SHELF PRICE · $${shelf} · BEFORE TAX`],
    puffPrice: puff,
    shelfPrice: shelf,
    thcNote: "35% THC or under",
    size: { grams: 3.5, mg: null },
    readAt,
  }) as LiveDeal["money"];
/** A priced eighth deal: Puff Price `puff`, shelf `shelf`, 3.5g. */
const eighth = (store: string, puff: number, shelf: number, o: Opt = {}): LiveDeal =>
  ({
    deal_id: `00000000-0000-0000-0000-${String(++n).padStart(12, "0")}`,
    deal_title: `House 3.5g Flower $${shelf}`,
    category: "flower",
    discount_type: "fixed_price",
    discount_value: shelf,
    discount_unit: "dollars",
    listing_slug: store,
    slug: store,
    name: store.replace(/-/g, " "),
    city: "Peoria",
    lat: 40.7,
    lng: -89.6,
    verified_at: hoursAgo(1),
    expires_at: null,
    money: priced(puff, shelf),
    ...o,
  }) as LiveDeal;
/** A percent deal with no price we can check. */
const pct = (store: string, value: number, o: Opt = {}): LiveDeal =>
  ({
    deal_id: `00000000-0000-0000-0000-${String(++n).padStart(12, "0")}`,
    deal_title: `${value}% off all flower`,
    category: "flower",
    discount_type: "percentage",
    discount_value: value,
    discount_unit: "percent",
    listing_slug: store,
    slug: store,
    name: store.replace(/-/g, " "),
    city: "Peoria",
    lat: 40.7,
    lng: -89.6,
    verified_at: hoursAgo(1),
    expires_at: null,
    money: { kind: "varies", lines: ["Item prices vary"], puffPrice: null, shelfPrice: null, size: null, readAt: null } as LiveDeal["money"],
    ...o,
  }) as LiveDeal;

test("Deal of the Day: the cheapest eighth deal beats a bigger percent, and says what it is", () => {
  const big = pct("noxx", 50);
  const mid = eighth("trinity", 43.75, 35);
  const low = eighth("aroma-hill", 30.5, 24.5);
  const r = pickDealOfTheDay([big, mid, low], { now: NOW });
  assert.equal(r.status, "ok");
  if (r.status !== "ok") return;
  assert.equal(r.pick, low);
  assert.deepEqual(r.cheapest, { size: "eighth", count: 2, stores: 2, older: 0 });
  assert.deepEqual(r.runnersUp, [mid]);
  const c = dotdCopy(r.pick, true);
  assert.equal(c.label, "Cheapest eighth deal");
  assert.equal(c.headline, "$30.50 tax in");
  assert.deepEqual(c.dollar, { num: "$30.50", label: "Puff Price · tax in", thc: "35% THC or under", shelf: "Shelf price · $24.50 · before tax" });
});

test("Deal of the Day: pre-rolls, sold out, stale, conditional and expired eighths never lead", () => {
  const r = pickDealOfTheDay(
    [
      eighth("a", 10, 8, { deal_title: "Pre-roll 3.5g pack $8" }),
      eighth("b", 11, 9, { money: { kind: "sold_out", lines: ["Sold out"], puffPrice: null } as LiveDeal["money"] }),
      eighth("c", 12, 10, { verified_at: hoursAgo(24 * 8) }),
      eighth("d", 13, 11, { deal_title: "First-time customers: 3.5g Flower $11" }),
      eighth("e", 14, 12, { expires_at: hoursAgo(1) }),
      eighth("f", 40, 32),
    ],
    { now: NOW }
  );
  assert.equal(r.status === "ok" && r.pick.slug, "f");
  assert.equal(r.status === "ok" && r.cheapest?.count, 1);
});

test("Deal of the Day: no priced eighth deal -> the biggest advertised discount, never called cheapest", () => {
  const r = pickDealOfTheDay([pct("noxx", 50), pct("cloud-9", 25)], { now: NOW });
  assert.equal(r.status === "ok" && r.pick.slug, "noxx");
  assert.equal(r.status === "ok" && r.cheapest, null);
  if (r.status === "ok") {
    const c = dotdCopy(r.pick, !!r.cheapest);
    assert.equal(c.label, "Biggest advertised discount");
    assert.equal(c.headline, "50% off");
    assert.equal(dollarOf(r.pick), null); // a percent never becomes a dollar
  }
});

test("Deal of the Day: a deal seen in the last two reads goes ahead of a cheaper older one; a tie goes to the newer read", () => {
  const older = eighth("old", 20, 16, { verified_at: hoursAgo(30) });
  const recent = eighth("new", 25, 20, { verified_at: hoursAgo(1) });
  const r = pickDealOfTheDay([older, recent], { now: NOW });
  assert.equal(r.status === "ok" && r.pick, recent);
  const a = eighth("tie-a", 30, 24, { money: priced(30, 24, "2026-12-31T10:00:00Z") });
  const b = eighth("tie-b", 30, 24, { money: priced(30, 24, "2026-12-31T14:00:00Z") });
  const t = pickDealOfTheDay([a, b], { now: NOW });
  assert.equal(t.status === "ok" && t.pick, b);
});

test("Homepage with no location names exactly the Deal of the Day (dollar pick), labeled cheapest", () => {
  const all = [pct("noxx", 50), eighth("trinity", 43.75, 35), eighth("aroma-hill", 30.5, 24.5)] as unknown as GoldDeal[];
  const dotd = pickDealOfTheDay(all as unknown as LiveDeal[], { now: NOW });
  const top = pickTopDeal({ all, pool: all, open: {} as never }, null, NOW)!;
  assert.equal(dotd.status, "ok");
  assert.equal(top.deal, dotd.status === "ok" ? (dotd.pick as unknown as GoldDeal) : null);
  assert.equal(top.dotd, true);
  assert.equal(pickLabel(top, "near you"), "Cheapest eighth deal · Central IL");
});

test("Homepage with a location still picks near the visitor", () => {
  const far = eighth("springfield", 20, 16, { city: "Springfield", lat: 39.8, lng: -89.65 });
  const near = eighth("peoria", 40, 32);
  const all = [far, near] as unknown as GoldDeal[];
  const top = pickTopDeal({ all, pool: all, open: {} as never }, { city: "Peoria", lat: 40.69, lng: -89.59 }, NOW)!;
  assert.equal(top.deal, near as unknown as GoldDeal);
  assert.equal(pickLabel(top, "near Peoria"), "Cheapest eighth deal near Peoria");
});

test("Town pick: the town's cheapest eighth deal; distance never breaks a tie, the newer read does", () => {
  const withPoint = eighth("a", 30, 24, { lat: 40.69, lng: -89.59, money: priced(30, 24, "2026-12-31T09:00:00Z") });
  const noPoint = eighth("b", 30, 24, { lat: null, lng: null, money: priced(30, 24, "2026-12-31T12:00:00Z") });
  const other = eighth("c", 10, 8, { city: "Normal" });
  const p = townCheapestDeal([withPoint, noPoint, other], "Peoria")!;
  assert.equal(p.deal, noPoint);
  assert.equal(p.count, 2);
  assert.equal(p.stores, 2);
  assert.equal(townCheapestDeal([pct("noxx", 50)], "Peoria"), null);
});

test("Daily post = Deal of the Day: same deal, dollar first, caption never says 'off' for it", () => {
  const deals = [pct("noxx", 50), eighth("trinity", 43.75, 35), eighth("aroma-hill", 30.5, 24.5)];
  const s = buildSaving(deals, NOW);
  const dotd = pickDealOfTheDay(deals, { now: NOW });
  assert.equal(s.status, "ok");
  if (s.status !== "ok" || dotd.status !== "ok") return;
  assert.equal(s.deal.store, "aroma hill");
  assert.equal(dotd.pick.slug, "aroma-hill");
  assert.equal(s.deal.dollar?.value, "$30.50");
  assert.deepEqual(s.cheapest, { count: 2, stores: 2, older: 0 });
  const cap = savingCaption(s)!;
  assert.match(cap, /^Today's cheapest eighth deal in Central Illinois: House 3\.5g Flower \$24\.5, at aroma hill in Peoria\. \$30\.50 tax in \(35% THC or under\), from a \$24\.50 shelf price\./);
  assert.match(cap, /lowest of 2 eighth deals with a price we can check, at 2 stores/);
  assert.doesNotMatch(cap, /\boff\b/);
});

test("Daily post with no priced eighth: biggest advertised discount, said so", () => {
  const s = buildSaving([pct("noxx", 50), pct("cloud-9", 25)], NOW);
  assert.equal(s.status === "ok" && s.cheapest, null);
  const cap = savingCaption(s)!;
  assert.match(cap, /^Today's biggest advertised discount in Central Illinois: 50% off all flower/);
  assert.match(cap, /No eighth deal had a price we could check this morning/);
  assert.doesNotMatch(cap, /cheapest/i);
});

test("Town post leads with the town page's pick, then the biggest savings at other stores", () => {
  const deals = [pct("noxx", 50), pct("cloud-9", 25), eighth("trinity", 43.75, 35), eighth("aroma-hill", 30.5, 24.5), pct("aroma-hill", 40)];
  const c = buildCity(deals, "Peoria", NOW);
  const lead = townCheapestDeal(deals, "Peoria")!;
  assert.equal(lead.deal.slug, "aroma-hill");
  assert.deepEqual(c.cheapest, { count: 2, stores: 2 });
  assert.equal(c.deals[0].store, "aroma hill");
  assert.equal(c.deals[0].dollar?.value, "$30.50");
  assert.deepEqual(c.deals.slice(1).map((x) => x.saving), ["50%", "25%"]); // aroma hill's 40% isn't repeated: one per store
  const cap = cityCaption(c)!;
  assert.match(cap, /^Peoria, today\. The cheapest eighth deal we found, then the 2 biggest everyday savings at other stores, one per store:/);
  assert.match(cap, /1\. Cheapest eighth deal: House 3\.5g Flower \$24\.5, aroma hill, \$30\.50 tax in/);
});

// The 1g cart and 100mg edible rows under mixed pages' tickets (Dec 31, 2026; Matthew: "Cart + gummy cards / Add
// cheapest 1g cart and 100mg gummy deal cards on mixed pages"): same rule and reach as the eighth, never a percent.
const sized = (store: string, title: string, category: string, puff: number, shelf: number, size: { grams: number | null; mg: number | null }, o: Opt = {}): LiveDeal =>
  eighth(store, puff, shelf, { deal_title: title, category, money: { ...priced(puff, shelf), thcNote: null, size } as LiveDeal["money"], ...o });
const cart = (store: string, puff: number, shelf: number, o: Opt = {}) => sized(store, `Rove 1g Cart $${shelf}`, "vapes", puff, shelf, { grams: 1, mg: null }, o);
const gummy = (store: string, puff: number, shelf: number, o: Opt = {}) => sized(store, `Wana 100mg Gummies $${shelf}`, "edibles", puff, shelf, { grams: null, mg: 100 }, o);

test("Size rows, Central IL: the cheapest 1g cart and 100mg edible deals, each on its own; a percent never counts", () => {
  const deals = [eighth("trinity", 43.75, 35), cart("nuera", 44.64, 32), cart("noxx", 41.85, 30), gummy("beyond-hello", 24.3, 18), pct("noxx", 50, { category: "vapes", deal_title: "50% off all vapes" })];
  const c = regionPickAtSize(deals, "cart_1g", NOW);
  assert.equal(c?.deal.listing_slug, "noxx");
  assert.deepEqual([c?.count, c?.stores], [2, 2]);
  const e = regionPickAtSize(deals, "edible_100mg", NOW);
  assert.equal(e?.deal.listing_slug, "beyond-hello");
  assert.deepEqual([e?.count, e?.stores], [1, 1]);
  // A disposable or a half gram is not a 1g cart; a 10mg piece is not a 100mg edible: no row.
  const none = [sized("a", "Rove 1g Disposable $30", "vapes", 41.85, 30, { grams: 1, mg: null }), sized("b", "Wana 10mg Gummy $4", "edibles", 5.4, 4, { grams: null, mg: 10 })];
  assert.equal(regionPickAtSize(none, "cart_1g", NOW), null);
  assert.equal(regionPickAtSize(none, "edible_100mg", NOW), null);
  // Stale (over 7 days), sold out and expired deals stay out, as for Deal of the Day.
  const old = [cart("x", 30, 21, { verified_at: hoursAgo(24 * 8) }), cart("y", 31, 22, { money: { kind: "sold_out", lines: [], puffPrice: null, shelfPrice: null, size: null, readAt: null } as LiveDeal["money"] }), cart("z", 32, 23, { expires_at: hoursAgo(1) })];
  assert.equal(regionPickAtSize(old, "cart_1g", NOW), null);
});

test("Size rows, homepage: near the visitor first, Central IL when nothing is near, labeled with the size", () => {
  const near = cart("nuera", 44.64, 32);
  const far = cart("sunnyside", 40.1, 29, { city: "Champaign", lat: 40.11, lng: -88.24 });
  const all = [eighth("trinity", 43.75, 35), near, far] as unknown as GoldDeal[];
  const d = { all, pool: all };
  const peoria = { lat: 40.69, lng: -89.59, city: "Peoria" };
  const p = pickAtSize(d, "cart_1g", peoria, NOW);
  assert.equal(p?.deal, near);
  assert.equal(p?.scope, "near");
  assert.equal(pickLabel(p, "near Peoria"), "Cheapest 1g cart deal near Peoria");
  // No location: the Central IL order (the cheaper Champaign cart), labeled Central IL.
  const r = pickAtSize(d, "cart_1g", null, NOW);
  assert.equal(r?.deal, far);
  assert.equal(pickLabel(r, "near you"), "Cheapest 1g cart deal · Central IL");
  // Nothing priced at the size: no row at all (never the biggest-discount fallback).
  assert.equal(pickAtSize(d, "edible_100mg", peoria, NOW), null);
  assert.equal(pickAtSize(d, "edible_100mg", null, NOW), null);
});

// Claude 2's review (Dec 31, 2026): the homepage's `pool` keeps 3 deals per store, biggest discount first, so a
// store's cheapest priced deal could be cut before the dollar race. The race now runs over every deal.
test("Homepage dollar pick and rows rank every deal, not the per-store highlight pool", () => {
  const peoria = { lat: 40.69, lng: -89.59, city: "Peoria" };
  const big = [pct("noxx", 50), pct("noxx", 45), pct("noxx", 40)];
  const cheapEighth = eighth("noxx", 30.5, 24.5);
  const cheapCart = cart("noxx", 35, 25);
  const aroma = eighth("aroma-hill", 40, 32);
  const all = [...big, cheapEighth, cheapCart, aroma, cart("nuera", 44.64, 32)] as unknown as GoldDeal[];
  // What capPerStore leaves: NOXX's three biggest percents, the others' deals.
  const pool = [...big, aroma, all[all.length - 1]] as unknown as GoldDeal[];
  const d = { all, pool, open: {} as never };
  assert.equal(pickTopDeal(d, peoria, NOW)?.deal, cheapEighth);
  assert.equal(pickAtSize(d, "cart_1g", peoria, NOW)?.deal, cheapCart);
  // A sold-out special never enters the race.
  const gone = cart("noxx", 20, 15, { money: { kind: "sold_out", lines: [], puffPrice: 26.9, shelfPrice: 15, size: { grams: 1, mg: null }, readAt: null } as LiveDeal["money"] });
  assert.equal(pickAtSize({ all: [...all, gone as unknown as GoldDeal] }, "cart_1g", peoria, NOW)?.deal, cheapCart);
});

// Same review: "widened" covers the 40, 60 and 90 mile circles, so a fresher deal must be in the SAME circle to win.
test("A deal from the last two reads wins only inside the same circle, never by sending someone farther", () => {
  const peoria = { lat: 40.69, lng: -89.59, city: "Peoria" };
  // Bloomington ~35 miles (the 40-mile circle), read 30 hours ago; Champaign ~80 miles (the 90-mile circle), read now.
  const closer = eighth("beyond-hello-bloomington", 38, 30, { city: "Bloomington", lat: 40.48, lng: -88.99, verified_at: hoursAgo(30) });
  const farther = eighth("sunnyside-champaign", 36, 29, { city: "Champaign", lat: 40.11, lng: -88.24, verified_at: hoursAgo(2) });
  const all = [closer, farther] as unknown as GoldDeal[];
  const p = pickTopDeal({ all, pool: all, open: {} as never }, peoria, NOW);
  assert.equal(p?.deal, closer);
  assert.equal(p?.scope, "widened");
  const cc = cart("beyond-hello-bloomington", 44, 31, { city: "Bloomington", lat: 40.48, lng: -88.99, verified_at: hoursAgo(30) });
  const cf = cart("sunnyside-champaign", 42, 30, { city: "Champaign", lat: 40.11, lng: -88.24, verified_at: hoursAgo(2) });
  assert.equal(pickAtSize({ all: [cc, cf] as unknown as GoldDeal[] }, "cart_1g", peoria, NOW)?.deal, cc);
});

test("Size rows, town and store: the town's own cheapest at that size; nothing at the size, no pick", () => {
  const deals = [cart("nuera", 44.64, 32, { city: "East Peoria" }), cart("noxx", 41.85, 30, { city: "East Peoria" }), cart("trinity", 40, 28), gummy("beyond-hello", 24.3, 18)];
  assert.equal(townCheapestDeal(deals, "East Peoria", "cart_1g")?.deal.listing_slug, "noxx");
  assert.equal(townCheapestDeal(deals, "East Peoria", "edible_100mg"), null);
  assert.equal(townCheapestDeal(deals, "Peoria", "edible_100mg")?.deal.listing_slug, "beyond-hello");
  // The size argument defaults to the eighth (the town ticket and title still call it that way).
  assert.equal(townCheapestDeal(deals, "Peoria"), null);
});

// Matthew, Dec 31, 2026 ("Say what it counts"): the live cart row read "The one 1g cart deal in Central IL with a price
// we can check" ($64.27, read today) while four NOXX carts at $44.64 were from yesterday's read. The freshness rule
// stays; the count line now says what it counted and how many priced deals are from older reads.
test("Count lines say how many priced deals are from older reads; the freshness rule stays", () => {
  const fresh = cart("ascend", 64.27, 45.5, { city: "Springfield", lat: 39.8, lng: -89.65, verified_at: hoursAgo(2) });
  const old = [1, 2, 3, 4].map(() => cart("noxx", 44.64, 32, { city: "East Peoria", lat: 40.67, lng: -89.58, verified_at: hoursAgo(20) }));
  const r = regionPickAtSize([fresh, ...old], "cart_1g", NOW);
  assert.equal(r?.deal, fresh);
  assert.deepEqual([r?.count, r?.older], [1, 4]);
  assert.equal(countLine(r!, "cart_1g", "in Central IL"), "The one 1g cart deal in Central IL from our last two reads with a price we can check; 4 more from older reads.");
  // Nothing from the last two reads: every priced deal counts, no extra words.
  const r2 = regionPickAtSize(old, "cart_1g", NOW);
  assert.deepEqual([r2?.count, r2?.older], [4, 0]);
  assert.equal(countLine(r2!, "cart_1g", "in Central IL"), "Lowest of 4 priced 1g cart deals at 1 store in Central IL.");
  // Several fresh ones: "Lowest of N ... from our last two reads; M more from older reads."
  const fresh2 = cart("cloud9", 70, 50, { city: "Springfield", lat: 39.8, lng: -89.65, verified_at: hoursAgo(3) });
  assert.equal(countLine(regionPickAtSize([fresh, fresh2, ...old], "cart_1g", NOW)!, "cart_1g", "in Central IL"), "Lowest of 2 priced 1g cart deals at 2 stores in Central IL from our last two reads; 4 more from older reads.");
  // Deal of the Day (the ticket, its page, the daily post) carries the same count.
  const eighths = [eighth("share", 24.75, 20, { verified_at: hoursAgo(1) }), eighth("noxx", 23, 18, { verified_at: hoursAgo(20) })];
  const dotd = pickDealOfTheDay(eighths, { now: NOW });
  assert.equal(dotd.status, "ok");
  if (dotd.status === "ok") {
    assert.deepEqual([dotd.cheapest?.count, dotd.cheapest?.older], [1, 1]);
    const post = buildSaving(eighths, NOW);
    assert.equal(post.status, "ok");
    if (post.status === "ok") assert.match(savingCaption(post)!, /The one eighth deal in Central IL from our last two reads with a price we can check; 1 more from older reads\./);
  }
  // The homepage near the visitor: the fresher pick in the same circle says how many older ones it passed over.
  const peoria = { lat: 40.69, lng: -89.59, city: "Peoria" };
  const near = [cart("aroma-hill", 50, 36, { verified_at: hoursAgo(2) }), cart("trinity", 40, 28, { verified_at: hoursAgo(20) })] as unknown as GoldDeal[];
  const p = pickAtSize({ all: near }, "cart_1g", peoria, NOW);
  assert.equal(p?.scope, "near");
  assert.equal(countLine(p!.cheapest!, "cart_1g", "near Peoria"), "The one 1g cart deal near Peoria from our last two reads with a price we can check; 1 more from older reads.");
  // Store and town pages don't use the freshness rule: no older count, the line is unchanged.
  assert.equal(townCheapestDeal(old, "East Peoria", "cart_1g")?.older, undefined);
});
