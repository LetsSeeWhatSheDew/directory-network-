import test from "node:test";
import assert from "node:assert/strict";
import { competitorMoves, moveLine, tallyEvents } from "../../lib/storeIntel";

const b = (slug: string, city: string, ref: "eighth" | "cart_1g", otd: number) => ({
  ref, listingSlug: slug, storeName: slug.toUpperCase(), city, citySlug: city.toLowerCase().replace(/ /g, "-"), otd, product: "Thing", brand: "Brand",
});

test("storeIntel: a nearby store that drops below you is an undercut, listed first", () => {
  const week = [b("me", "Peoria", "eighth", 30), b("rival", "East Peoria", "eighth", 32), b("far", "Springfield", "eighth", 40)];
  const now = [b("me", "Peoria", "eighth", 30), b("rival", "East Peoria", "eighth", 27), b("far", "Springfield", "eighth", 20)];
  const m = competitorMoves("me", "Peoria", now, week);
  assert.equal(m.length, 1, "Springfield is outside 15 miles");
  assert.equal(m[0].undercut, true);
  assert.equal(m[0].before, 32);
  assert.match(moveLine(m[0]), /lowest listed eighth went from \$32\.00 to \$27\.00 with tax.*\$3\.00 under your \$30\.00/);
});

test("storeIntel: small wiggles and unchanged prices are not news", () => {
  const week = [b("me", "Peoria", "eighth", 25), b("rival", "Peoria", "eighth", 30)];
  const now = [b("me", "Peoria", "eighth", 25), b("rival", "Peoria", "eighth", 29.5)];
  assert.deepEqual(competitorMoves("me", "Peoria", now, week), []);
});

test("storeIntel: a store already below you last week is a drop, not a new undercut", () => {
  const week = [b("me", "Peoria", "cart_1g", 40), b("rival", "Peoria", "cart_1g", 35)];
  const now = [b("me", "Peoria", "cart_1g", 40), b("rival", "Peoria", "cart_1g", 33)];
  const m = competitorMoves("me", "Peoria", now, week);
  assert.equal(m.length, 1);
  assert.equal(m[0].undercut, false);
});

test("storeIntel: activity counts views, taps and distinct browsers", () => {
  const w = tallyEvents([
    { event_type: "store_view", metadata: { vid: "a" } },
    { event_type: "deal_view", metadata: { vid: "a" } },
    { event_type: "directions_tap", metadata: { vid: "b" } },
    { event_type: "website_tap", metadata: null },
    { event_type: "order_tap", metadata: { vid: "b" } },
    { event_type: "order_tap", metadata: { vid: "c" } },
  ]);
  assert.deepEqual(w, { storeViews: 1, dealViews: 1, taps: 4, directions: 1, calls: 0, website: 1, orders: 2, browsers: 3 });
});
