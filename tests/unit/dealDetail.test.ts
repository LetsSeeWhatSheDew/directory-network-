import { test } from "node:test";
import assert from "node:assert/strict";
import {
  storeLineAt, statedPrices, endsFrom, weekdaysIn, limitsIn, soldOutIn, dealLinkNear, buildDetail,
} from "../../lib/scraper/dealDetail";
import { extractDealsFromHtml, collapseVariantDeals, saveDealDetails } from "../../lib/scraper/cil-deal-scraper";

// Wed Dec 30, 2026, 10:00 AM Central.
const NOW = new Date(Date.UTC(2026, 11, 30, 16, 0, 0));

// Page text below is SYNTHETIC, written in the shape of the store lines the Dec 30 audit quoted.

test("stated prices: amounts with the store's own role words; bundles and $-off kept as written", () => {
  assert.deepEqual(statedPrices("LFG 1/8 oz now $24.50 (was $49)"), [
    { amount: 24.5, text: "$24.50", role: "sale" },
    { amount: 49, text: "$49", role: "regular" },
  ]);
  assert.deepEqual(statedPrices("One Gram Joints – 3 for $27"), [{ amount: 27, text: "3 for $27", role: "unknown" }]);
  assert.deepEqual(statedPrices("$5 off any vape"), [{ amount: 5, text: "$5 off", role: "unknown" }]);
  assert.deepEqual(statedPrices("$5ea Keef 25mg Beverages"), [{ amount: 5, text: "$5", role: "unknown" }]);
  assert.deepEqual(statedPrices("40% off Kanha gummies"), []);
});

test("end dates: only what the store writes, read exactly (Central time, year rolls past New Year)", () => {
  assert.deepEqual(endsFrom("30% off Storewide until Jan 3", NOW), { text: "until Jan 3", on: "2027-01-03" });
  assert.deepEqual(endsFrom("Valid through December 31, 2026", NOW), { text: "Valid through December 31, 2026", on: "2026-12-31" });
  assert.deepEqual(endsFrom("ends 1/3", NOW), { text: "ends 1/3", on: "2027-01-03" });
  assert.deepEqual(endsFrom("Sale ends 12/31/26", NOW), { text: "ends 12/31/26", on: "2026-12-31" });
  assert.deepEqual(endsFrom("1 day left", NOW), { text: "1 day left", on: "2026-12-30" });
  assert.deepEqual(endsFrom("3 days left", NOW), { text: "3 days left", on: "2027-01-01" });
  assert.deepEqual(endsFrom("Today only: 20% off", NOW), { text: "Today only", on: "2026-12-30" });
  // No end written, or one we can't read exactly: no date.
  assert.equal(endsFrom("40% off Kanha gummies", NOW), null);
  assert.equal(endsFrom("ends soon", NOW), null);
  assert.equal(endsFrom("until 2/30", NOW), null);
  // A date that's only a little past is this year's, not next year's.
  assert.deepEqual(endsFrom("through Dec 28", NOW), { text: "through Dec 28", on: "2026-12-28" });
});

test("days, conditions and sold out come from the store's words", () => {
  assert.deepEqual(weekdaysIn("Wax Wednesday — 20% off concentrates"), ["Wednesday"]);
  assert.deepEqual(weekdaysIn("Mondays & Fridays: 15% off"), ["Monday", "Friday"]);
  assert.deepEqual(limitsIn("20% off carts. Limit 2 per customer. While supplies last. Excludes sale items."), [
    "Limit 2 per customer", "While supplies last", "Excludes sale items",
  ]);
  assert.deepEqual(limitsIn("First-time customers only, in-store only"), ["in-store only", "First-time customers only"]);
  assert.equal(soldOutIn("IC Collective Live Resin Vapes 55% — Sorry, we are currently sold out."), true);
  assert.equal(soldOutIn("55% off IC Collective Live Resin Vapes"), false);
});

test("store line: the store's own line around a match, fine print under it, stopping at the next deal", () => {
  const hay = "Daily Deals\n50% off Dr. Greenthumb 3.5g Flower now $24.50 (was $49)\nLFG 1/8 oz only\nLimit 2 per customer\n40% off Cresco carts";
  const at = hay.indexOf("50% off");
  const r = storeLineAt(hay, at + 4);
  assert.equal(r.line, "50% off Dr. Greenthumb 3.5g Flower now $24.50 (was $49)");
  assert.equal(r.finePrint, "LFG 1/8 oz only · Limit 2 per customer");
  // The next line is another deal: not fine print.
  const r2 = storeLineAt("20% off gummies\n40% off Cresco carts", 2);
  assert.equal(r2.finePrint, null);
});

test("deal link: only an <a> whose own text is the deal, made absolute", () => {
  const html = `<div><a href="/shop">Shop</a><a class="card" href="/deals/kanha-40"><h3>40% OFF KANHA</h3> Order Now</a><a href="https://other.example/x">Something else</a></div>`;
  assert.equal(dealLinkNear(html, "40% OFF KANHA", "https://cookiespeoria.com/deals/"), "https://cookiespeoria.com/deals/kanha-40");
  assert.equal(dealLinkNear(html, "25% off Journeyman drinks", "https://cookiespeoria.com/deals/"), null);
  assert.equal(dealLinkNear(`<a href="javascript:void(0)">40% OFF KANHA</a>`, "40% OFF KANHA", "https://a.com/"), null);
});

test("buildDetail: prices from the store's line only, never from fine print", () => {
  const d = buildDetail({
    storeText: "Pumpkin Bites 40% off", finePrint: "Bubby's Baked 5pk 100mg · was $25", method: "pattern", pageUrl: "https://x.com/deals", now: NOW,
  });
  assert.equal(d.store_text, "Pumpkin Bites 40% off");
  assert.deepEqual(d.stated_prices, []);
  assert.equal(d.fine_print, "Bubby's Baked 5pk 100mg · was $25");
});

test("extractor: each deal carries the store's own line, fine print, prices, end date and link", () => {
  const html = `<html><body>
    <h2>Deals</h2>
    <p>30% off the entire store until Jan 3</p>
    <p>Excludes accessories</p>
    <div><a href="/specials/kanha">40% off Kanha gummies</a></div>
    <p>LFG 1/8 oz now $24.50 (was $49)</p>
  </body></html>`;
  // extractDealsFromHtml has no clock parameter; this check keeps to facts that don't depend on today.
  const deals = extractDealsFromHtml(html, "https://aromahill.example/deals", "aroma-hill-peoria");
  const store = deals.find((d) => d.title === "30% off entire store")!;
  assert.ok(store, JSON.stringify(deals.map((d) => d.title)));
  assert.equal(store.detail!.store_text, "30% off the entire store until Jan 3");
  assert.equal(store.detail!.ends_text, "until Jan 3");
  assert.match(store.detail!.ends_on!, /^20\d\d-01-03$/);
  assert.equal(store.detail!.fine_print, "Excludes accessories");
  assert.deepEqual(store.detail!.limits, ["Excludes accessories"]);
  assert.equal(store.detail!.method, "pattern");
  const gt = deals.find((d) => /kanha/i.test(d.title))!;
  assert.ok(gt, JSON.stringify(deals.map((d) => d.title)));
  assert.equal(gt.detail!.store_text, "40% off Kanha gummies");
  assert.equal(gt.detail!.deal_url, "https://aromahill.example/specials/kanha");
  // The line under it states its own price: that is NOT fine print of this deal (prices never cross lines).
  assert.equal(gt.detail!.fine_print, null);
});

test("extractor: the store's structured offers keep their own name, description and link", () => {
  const ld = { "@type": "OfferCatalog", offers: [{ name: "Dr. Greenthumb 3.5g Flower 50% off", discount: "50", description: "LFG 1/8 oz only. Limit 2.", url: "/specials/77" }] };
  const html = `<script type="application/ld+json">${JSON.stringify(ld)}</script>`;
  const [d] = extractDealsFromHtml(html, "https://noxx.example/deals", "noxx-east-peoria");
  assert.equal(d.detail!.method, "structured");
  assert.equal(d.detail!.store_text, "Dr. Greenthumb 3.5g Flower 50% off");
  assert.equal(d.detail!.fine_print, "LFG 1/8 oz only. Limit 2.");
  assert.equal(d.detail!.deal_url, "https://noxx.example/specials/77");
});

test("variants folded into one deal keep every store line", () => {
  const mk = (strain: string, price: string) => ({
    listing_slug: "s", title: `40% off Natures Heritage ${strain} flower`, discount_value: 40, discount_unit: "percent" as const, source_url: "u",
    detail: buildDetail({ storeText: `40% off Natures Heritage ${strain} flower ${price}`, method: "pattern" as const, pageUrl: "https://s.example/", now: NOW }),
  });
  const out = collapseVariantDeals([mk("Blue Dream", "$30"), mk("Gelato", "$32"), mk("Runtz", "$30")]);
  assert.equal(out.length, 1);
  assert.match(out[0].title, /\(select strains\)$/);
  assert.equal(out[0].detail!.store_text, "40% off Natures Heritage Blue Dream flower $30 · 40% off Natures Heritage Gelato flower $32 · 40% off Natures Heritage Runtz flower $30");
  assert.deepEqual(out[0].detail!.stated_prices.map((p) => p.amount), [30, 32, 30]);
  assert.equal(out[0].detail!.deal_url, null);
});

test("saveDealDetails: reads deal ids once, upserts by deal id; reports a missing table", async () => {
  const orig = globalThis.fetch;
  const calls: Array<{ method: string; url: URL; body: unknown }> = [];
  let missing = false;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const method = (init?.method || "GET").toUpperCase();
    calls.push({ method, url, body: init?.body ? JSON.parse(String(init.body)) : null });
    if (url.pathname === "/rest/v1/deals") return Response.json([{ id: "d-1", listing_slug: "aroma-hill-peoria", title: "30% Off Entire Store", discount_value: 30 }]);
    if (url.pathname === "/rest/v1/deal_details") {
      return missing ? new Response('{"code":"PGRST205","message":"Could not find the table"}', { status: 404 }) : new Response("", { status: 201 });
    }
    return Response.json([]);
  }) as typeof fetch;
  try {
    const deal = {
      listing_slug: "aroma-hill-peoria", title: "30% off entire store", discount_value: 30, discount_unit: "percent" as const, source_url: "https://a/deals",
      detail: buildDetail({ storeText: "30% off the entire store until Jan 3", method: "pattern", pageUrl: "https://a/deals", now: NOW }),
    };
    const other = { ...deal, title: "15% off Wyld gummies", discount_value: 15 };
    const r = await saveDealDetails("https://sb.example", "k", "website", [deal, other]);
    assert.deepEqual(r, { saved: 1, unmatched: 1 });
    const get = calls.find((c) => c.url.pathname === "/rest/v1/deals")!;
    assert.equal(get.url.searchParams.get("project_tag"), "eq.green");
    assert.equal(get.url.searchParams.get("source"), "eq.website");
    const up = calls.find((c) => c.url.pathname === "/rest/v1/deal_details")!;
    assert.equal(up.url.searchParams.get("on_conflict"), "deal_id");
    const row = (up.body as Array<Record<string, unknown>>)[0];
    assert.equal(row.deal_id, "d-1");
    assert.equal(row.store_text, "30% off the entire store until Jan 3");
    assert.equal(row.ends_on, "2027-01-03");
    assert.equal(row.project_tag, "green");

    missing = true;
    const r2 = await saveDealDetails("https://sb.example", "k", "website", [deal]);
    assert.equal(r2.saved, 0);
    assert.match(r2.skipped!, /deal_details not found .*not applied yet/);
  } finally {
    globalThis.fetch = orig;
  }
});
