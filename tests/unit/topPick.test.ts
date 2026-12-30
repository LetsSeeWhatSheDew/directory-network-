// Unit tests: today's top pick, shared by the homepage ticket and the daily phone alert (lib/home/topPick.ts),
// and the alert's money words (lib/bigMoney.ts). Dec 30, 2026.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pickTopDeal, alertText } from "../../lib/home/topPick";
import { pickDealOfTheDay, type LiveDeal } from "../../lib/dealOfTheDay";
import type { GoldDeal } from "../../lib/home/goldData";

const NOW = Date.now();
const hoursAgo = (h: number) => new Date(NOW - h * 3600_000).toISOString();
let n = 0;
const deal = (o: Partial<GoldDeal> & Record<string, unknown>): GoldDeal =>
  ({
    deal_id: `00000000-0000-0000-0000-${String(++n).padStart(12, "0")}`,
    deal_title: "20% off flower",
    deal_description: null,
    category: "flower",
    discount_type: "percentage",
    discount_value: 20,
    discount_unit: "percent",
    expires_at: null,
    source_url: null,
    listing_slug: "store-a",
    slug: "store-a",
    verified_at: hoursAgo(1),
    name: "Store A",
    city: "Peoria",
    lat: 40.6936,
    lng: -89.589,
    ...o,
  }) as GoldDeal;

const data = (all: GoldDeal[], open: Record<string, boolean> = {}) => ({
  all,
  pool: all.filter((d) => d.money?.kind !== "sold_out"),
  open: Object.fromEntries(Object.entries(open).map(([k, v]) => [k, { isOpen: v, label: v ? "Open" : "Closed" }])) as never,
});

test("no location: the pick is exactly today's Deal of the Day", () => {
  const all = [
    deal({ slug: "store-a", listing_slug: "store-a", discount_value: 20 }),
    deal({ slug: "store-b", listing_slug: "store-b", name: "Store B", discount_value: 35, deal_title: "35% off vapes", category: "vapes" }),
  ];
  const pick = pickTopDeal(data(all), null, NOW);
  const dotd = pickDealOfTheDay(all as LiveDeal[], { now: NOW });
  assert.equal(dotd.status, "ok");
  assert.equal(pick?.scope, "region");
  assert.equal(pick?.deal.deal_id, dotd.status === "ok" ? dotd.pick.deal_id : "");
});

test("a special the store shows sold out is never the pick, with or without a town", () => {
  const soldOut = deal({ slug: "store-b", listing_slug: "store-b", name: "Store B", discount_value: 60, deal_title: "60% off flower", money: { kind: "sold_out", lines: [] } });
  const other = deal({ slug: "store-a", listing_slug: "store-a", discount_value: 20 });
  const d = data([soldOut, other]);
  assert.equal(pickTopDeal(d, null, NOW)?.deal.deal_id, other.deal_id);
  assert.equal(pickTopDeal(d, { city: "Peoria", lat: 40.6936, lng: -89.589 }, NOW)?.deal.deal_id, other.deal_id);
});

test("seen in the last two reads beats an older, bigger deal at the same reach", () => {
  const older = deal({ slug: "store-b", listing_slug: "store-b", name: "Store B", discount_value: 40, deal_title: "40% off flower", verified_at: hoursAgo(30) });
  const recent = deal({ slug: "store-a", listing_slug: "store-a", discount_value: 20, verified_at: hoursAgo(2) });
  const pick = pickTopDeal(data([older, recent]), { city: "Peoria", lat: 40.6936, lng: -89.589 }, NOW);
  assert.equal(pick?.deal.deal_id, recent.deal_id);
});

test("the homepage and the phone alert both call the shared pick and the shared data", () => {
  const home = readFileSync("app/components/gold/GoldHome.tsx", "utf8");
  const page = readFileSync("app/page.jsx", "utf8");
  const cron = readFileSync("app/api/cron/push-alerts/route.ts", "utf8");
  assert.match(home, /pickTopDeal\(data, origin\)/);
  assert.match(page, /getHomeDeals\(\)/);
  assert.match(cron, /pickTopDeal\(data,/);
  assert.match(cron, /getHomeDeals\(\)/);
  // The alert no longer prices from the deal's title on its own.
  assert.doesNotMatch(cron, /otdFor|pickOpenFirst\(/);
});

test("alert words: the ticket's own figure and label, never a dollar made from a percent", () => {
  const puff = alertText(
    deal({ deal_title: "25% off Pumpkin Bites", name: "Cookies Peoria Heights", money: { kind: "puff", lines: ["PUFF PRICE · $20.36 · TAX IN", "SHELF PRICE · $15 · BEFORE TAX"], puffPrice: 20.36, shelfPrice: 15 } }),
    "Peoria"
  );
  assert.equal(puff.title, "Today's top pick near Peoria");
  assert.equal(puff.money, "$20.36 Puff Price · tax in");
  assert.match(puff.body, /at Cookies Peoria Heights · \$20\.36 Puff Price · tax in$/);

  // A "$25 eighths" deal by product type (Matthew Dec 30): the alert carries the ticket's THC words too.
  const flower = alertText(
    deal({ deal_title: "$25 eighths", discount_type: "fixed_price", money: { kind: "puff", lines: ["PUFF PRICE · $31.25 · TAX IN · 35% THC or under", "SHELF PRICE · $25 · BEFORE TAX"], puffPrice: 31.25, shelfPrice: 25, thcNote: "35% THC or under" } }),
    "Peoria"
  );
  assert.equal(flower.money, "$31.25 Puff Price · tax in · 35% THC or under");

  // A deal with no product type: SHELF PRICE only, no Puff Price.
  const shelf = alertText(
    deal({ deal_title: "$25 eighths", discount_type: "fixed_price", discount_value: null, discount_unit: null, money: { kind: "shelf", lines: ["SHELF PRICE · $25 · BEFORE TAX"], puffPrice: null, shelfPrice: 25 } }),
    "Peoria"
  );
  assert.equal(shelf.money, "$25 Shelf price · before tax");
  assert.doesNotMatch(shelf.body, /Puff Price/i);

  // A percent deal with no item list: the percent, no dollar figure at all.
  const pct = alertText(deal({ deal_title: "30% off all vapes", discount_value: 30, money: { kind: "varies", lines: ["Item prices vary"] } }), null);
  assert.equal(pct.title, "Today's top pick across Central IL");
  assert.equal(pct.money, null);
  assert.doesNotMatch(pct.body, /\$/);

  // No money label loaded at all: still no dollar figure.
  assert.equal(alertText(deal({ deal_title: "$25 eighths", discount_type: "fixed_price" }), "Peoria").money, null);
});
