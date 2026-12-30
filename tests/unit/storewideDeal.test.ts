import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeTitle, pickMatchingExisting, planDuplicateRetirements, type ExistingDeal, type ScrapedDeal } from "../../lib/scraper/cil-deal-scraper";

// Aroma Hill Peoria, Dec 29, 2026: one promotion on the store's own page
// ("30% off Storewide", promo 145914) showed twice on PuffPrice — once under
// the store's name for it, once as the storewide pattern's "30% off entire store".

test("storewide wordings of one percent are the same deal", () => {
  const k = normalizeTitle("30% off entire store");
  for (const t of ["30% off Storewide", "30% Off Store-Wide!", "30% off the entire store", "30% off everything", "30% off sitewide", "30% off all products"]) {
    assert.equal(normalizeTitle(t), k, t);
  }
  assert.notEqual(normalizeTitle("20% off Storewide"), k);
  assert.notEqual(normalizeTitle("30% off Storewide Cresco"), normalizeTitle("30% off Storewide Rythm"));
  assert.equal(normalizeTitle("Storewide sale"), "storewide sale"); // no "off": unchanged
});

test("the next run keeps one row and retires the other", () => {
  const row = (id: string, title: string): ExistingDeal =>
    ({ id, listing_slug: "aroma-hill-peoria", title, discount_value: 30, is_active: true, status_reason: null, source: "website_rendered" });
  // Loaded newest first, as the run loads them.
  const existing = [row("b", "30% off Storewide"), row("a", "30% off entire store")];
  const scraped = { listing_slug: "aroma-hill-peoria", title: "30% off entire store", discount_value: 30, discount_unit: "percent", source_url: "https://shop.aromahillcannabis.com/peoria/menu/discounts?promo=deals" } as ScrapedDeal;
  const keep = pickMatchingExisting(scraped, existing)!;
  assert.equal(keep.id, "b"); // newest first
  assert.deepEqual(planDuplicateRetirements(scraped, keep, existing).map((d) => d.id), ["a"]);
});
