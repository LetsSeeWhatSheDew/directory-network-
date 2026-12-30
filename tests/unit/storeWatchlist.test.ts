import test from "node:test";
import assert from "node:assert/strict";
import {
  watchlistFor,
  watchPriceLine,
  watchMoveLine,
  dealChanges,
  watchDealLine,
  watchBlock,
  watchBlockLines,
  NOT_READ_LINE,
  WATCH_MAX,
  titlesFrom,
  type StoreWatchlist,
  type DealObs,
} from "../../lib/storeWatchlist";

test("watchlist: newest entry wins, customer's order kept, no repeats, never itself, at most 5", () => {
  const list: StoreWatchlist[] = [
    { slug: "me", watch: ["old"], since: "2026-12-01" },
    { slug: "me", watch: ["b", "a", "b", "me", " c ", "", "d", "e", "f", "g"], since: "2027-01-05" },
    { slug: "other", watch: ["x"], since: "2027-01-06" },
    { slug: "me", watch: ["bad-date"], since: "Jan 9" },
  ];
  const w = watchlistFor("me", list);
  assert.deepEqual(w, ["b", "a", "c", "d", "e"]);
  assert.equal(w.length, WATCH_MAX);
  assert.deepEqual(watchlistFor("nobody", list), []);
  assert.deepEqual(watchlistFor("me"), [], "no store has picked yet");
});

const it = (slug: string, ref: "eighth" | "cart_1g" | "gummies_100mg", pretax: number, product = "Black Velvet", brand: string | null = "Graffiti") => ({
  ref, listingSlug: slug, brand, product, pretax, otd: Math.round(pretax * 125) / 100, checkedAt: "2026-12-30T02:01:00Z",
});

test("watch price line: lowest listed per size with tax, or null when the menu wasn't read", () => {
  const line = watchPriceLine([it("a", "eighth", 18), it("a", "gummies_100mg", 7.2, "Sour Blue", "The Funnies"), it("b", "eighth", 20)], "a");
  assert.ok(line);
  assert.match(line!, /^Menu read /);
  assert.match(line!, /eighth \$18\.00 on the shelf, \$22\.50 with tax \(Graffiti Black Velvet\)/);
  assert.match(line!, /The Funnies Sour Blue/);
  assert.doesNotMatch(line!, /\$20\.00/, "another store's price never shows in this store's line");
  assert.equal(watchPriceLine([it("b", "eighth", 20)], "a"), null);
});

test("watch moves: only the same product both weeks; a different cheapest product is not a move", () => {
  const now = [it("a", "eighth", 18), it("a", "cart_1g", 25, "Blue Burst", "&Shine")];
  const week = [it("a", "eighth", 20), it("a", "cart_1g", 30, "Other Cart", "&Shine")];
  const line = watchMoveLine("a", now, week);
  assert.match(line!, /same product/);
  assert.match(line!, /eighth, Graffiti Black Velvet: \$20\.00 to \$18\.00 on the shelf/);
  assert.doesNotMatch(line!, /cart/);
  assert.equal(watchMoveLine("a", [it("a", "eighth", 18)], [it("a", "eighth", 18)]), "No shelf-price changes on the same products we could match between the two reads.");
  assert.equal(watchMoveLine("a", now, []), null, "no week-ago read: say nothing");
});

const o = (deal_id: string, observed_day: string, discount_pct: number | null = null): DealObs => ({ deal_id, observed_day, discount_pct });

test("deal changes: new this week, changed percent, not seen this week", () => {
  const obs = [
    o("keep", "2026-12-20", 20), o("keep", "2026-12-28", 20),
    o("pct", "2026-12-19", 20), o("pct", "2026-12-29", 25),
    o("new", "2026-12-29"),
    o("gone", "2026-12-18", 10),
    o("ancient", "2026-12-01"),
    o("future", "2027-01-02"),
  ];
  const c = dealChanges(obs, "2026-12-30");
  assert.deepEqual(c.added.sort(), ["new"]);
  assert.deepEqual(c.gone, ["gone"]);
  assert.deepEqual(c.changed, [{ id: "pct", before: 20, now: 25 }]);
  assert.equal(c.seenThisWeek, 3);
  assert.equal(c.seenLastWeek, 3);
});

test("deal line: the store's own wording, capped, and honest when nothing was seen", () => {
  const titles: Record<string, string> = { new: "20% off   Graffiti eighths", pct: "Wax Wednesday", gone: "BOGO carts" };
  const obs = [o("pct", "2026-12-19", 20), o("pct", "2026-12-29", 25), o("new", "2026-12-29"), o("gone", "2026-12-18")];
  const line = watchDealLine(obs, (id) => titles[id], "2026-12-30");
  assert.equal(line, "Deals: first seen this week \u201c20% off Graffiti eighths\u201d; offer changed \u201cWax Wednesday\u201d (seen at 20% off last week, 25% this week); not seen this week \u201cBOGO carts\u201d.");
  const many = ["a", "b", "c", "d", "e"].map((id) => o(id, "2026-12-29"));
  assert.match(watchDealLine(many, (id) => `Deal ${id}`, "2026-12-30"), /and 2 more\.$/);
  assert.equal(watchDealLine([o("x", "2026-12-20")], () => "X", "2026-12-30"), "Deals: not seen this week \u201cX\u201d.");
  assert.equal(watchDealLine([], () => undefined, "2026-12-30"), "Deals: none listed on PuffPrice in the last two weeks.");
  assert.equal(watchDealLine([o("k", "2026-12-20"), o("k", "2026-12-29")], () => "K", "2026-12-30"), "Deals: 1 listed on PuffPrice this week, the same ones as last week.");
  assert.equal(watchDealLine([o("q", "2026-12-20")], () => undefined, "2026-12-30"), "Deals: none listed on PuffPrice this week; 1 was listed the week before. We can't confirm it ended.");
});

test("watch block: an unread menu says so and shows no moves; email lines keep the order", () => {
  const b = watchBlock({ slug: "a", name: "Alpha (Peoria)", items: [], weekItems: [it("a", "eighth", 20)], obs: [], today: "2026-12-30" });
  assert.equal(b.price, null);
  assert.equal(b.moves, null);
  assert.deepEqual(watchBlockLines(b), ["**Alpha (Peoria)**", NOT_READ_LINE, "- Deals: none listed on PuffPrice in the last two weeks."]);
  const failed = watchBlock({ slug: "a", name: "Alpha", items: [it("a", "eighth", 18)], weekItems: [], obs: null, today: "2026-12-30" });
  assert.match(failed.deals, /couldn't load/, "a failed read is never \"none seen\"");
  assert.equal(failed.moves, null);
});

test("deal sightings: our own retirement isn't a sighting; titles come from the newest observation", () => {
  const obs: DealObs[] = [
    { deal_id: "a", observed_day: "2026-12-20", discount_pct: null, event: "seen", title: "Old words" },
    { deal_id: "a", observed_day: "2026-12-29", discount_pct: null, event: "deactivated", title: "New words" },
    { deal_id: "b", observed_day: "2026-12-29", discount_pct: null, event: "created", title: "  " },
  ];
  const c = dealChanges(obs, "2026-12-30");
  assert.deepEqual(c.gone, ["a"], "a deactivated row this week doesn't count as seen");
  assert.deepEqual(c.added, ["b"]);
  const t = titlesFrom(obs);
  assert.equal(t("a"), "New words");
  assert.equal(t("b"), undefined, "blank wording is no wording");
});

test("sample report: deal wording hidden (it can name the store), counts shown", () => {
  const obs = [o("pct", "2026-12-19", 20), o("pct", "2026-12-29", 25), o("new", "2026-12-29"), o("gone", "2026-12-18")];
  const line = watchDealLine(obs, () => "Aroma Hill anniversary", "2026-12-30", true);
  assert.equal(line, "Deals: 1 first seen this week, 1 with a changed offer, 1 not seen this week (sample: the store's own wording is hidden).");
  assert.doesNotMatch(line, /Aroma/);
});

test("watch price line: the brand shows once when the menu name already starts with it", () => {
  const line = watchPriceLine([it("a", "cart_1g", 55, "Cookies Cereal Milk Cart 1g", "Cookies")], "a");
  assert.doesNotMatch(line!, /Cookies Cookies/);
  assert.match(line!, /\(Cookies Cereal Milk Cart 1g\)/);
});

test("watch email lines: read time, then one size per line (phone-friendly)", () => {
  const b = watchBlock({ slug: "a", name: "Alpha (Peoria)", items: [it("a", "eighth", 18), it("a", "gummies_100mg", 7.2, "Sour Blue", "The Funnies")], weekItems: [], obs: [], today: "2026-12-30" });
  const lines = watchBlockLines(b);
  assert.equal(lines[0], "**Alpha (Peoria)**");
  assert.match(lines[1], /^Menu read /);
  assert.equal(lines[2], "- Eighth: Graffiti Black Velvet, $18.00 on the shelf, $22.50 with tax");
  assert.equal(lines[3], "- Gummies: The Funnies Sour Blue, $7.20 on the shelf, $9.00 with tax");
});

test("deal changes: a 'changed' event without two different percents is changed wording or terms, never 'the same ones' (GPT-2, Dec 30)", () => {
  const ev = (deal_id: string, observed_day: string, discount_pct: number | null, event: string): DealObs => ({ deal_id, observed_day, discount_pct, event });
  const obs = [
    ev("rw", "2026-12-20", 20, "seen"), ev("rw", "2026-12-28", 20, "changed"), ev("rw", "2026-12-28", 20, "seen"),
    ev("same", "2026-12-20", 15, "seen"), ev("same", "2026-12-28", 15, "seen"),
  ];
  const c = dealChanges(obs, "2026-12-30");
  assert.deepEqual(c.reworded, ["rw"]);
  assert.deepEqual(c.changed, []);
  const titles: Record<string, string> = { rw: "Wax Wednesday", same: "Flower Friday" };
  assert.equal(watchDealLine(obs, (id) => titles[id], "2026-12-30"), "Deals: wording or terms changed \u201cWax Wednesday\u201d.");
  assert.equal(watchDealLine(obs, () => undefined, "2026-12-30"), "Deals: 2 listed on PuffPrice this week: 1 with changed wording or terms.", "no title on file: a count, not 'the same ones'");
  assert.match(watchDealLine(obs, (id) => titles[id], "2026-12-30", true), /1 with changed wording or terms/);
});

test("deal changes: on the same day the 'seen' row (that day's latest values) decides the percent", () => {
  const ev = (deal_id: string, observed_day: string, discount_pct: number | null, event: string): DealObs => ({ deal_id, observed_day, discount_pct, event });
  const obs = [
    ev("d", "2026-12-20", 20, "seen"),
    ev("d", "2026-12-29", 30, "changed"), ev("d", "2026-12-29", 25, "changed"), ev("d", "2026-12-29", 25, "seen"),
  ];
  assert.deepEqual(dealChanges(obs, "2026-12-30").changed, [{ id: "d", before: 20, now: 25 }]);
  const flipped = [obs[0], obs[3], obs[2], obs[1]];
  assert.deepEqual(dealChanges(flipped, "2026-12-30").changed, [{ id: "d", before: 20, now: 25 }], "row order doesn't matter");
});
