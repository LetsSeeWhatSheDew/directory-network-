// Unit tests for lib/storeDeals.ts (store-posted deals → review queue → deals) — run with `npm run test:unit`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fromDispensaryForm, submissionToDeal, parseSize, parseDays, parseDiscountNote, STORE_SUBMITTED_SOURCE, storeSiteProof, ownDomain } from "../../lib/storeDeals";
import { validateSubmission } from "../../lib/submissionValidation";

const form = {
  dispensary_name: "Beyond / Hello Peoria",
  listing_slug: "beyond-hello-peoria",
  contact_email: "Manager@Store.example",
  deal_title: "25% off all Verano flower",
  deal_description: "Fridays only",
  category: "flower",
  discount_type: "percent",
  discount_value: "25",
  original_price: "",
  sale_price: "",
  unit: "3.5g",
  is_recurring: true,
  recurring_days: "Friday, sat",
  expires_at: "2026-12-31",
  website: "",
};

test("dispensary form maps to a review-queue row, never a deals row", () => {
  const r = fromDispensaryForm(form);
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.row.dispensary_slug, "beyond-hello-peoria");
  assert.equal(r.row.dispensary_name_freetext, null);
  assert.equal(r.row.submitter_email, "manager@store.example");
  assert.equal(r.row.category, "flower");
  assert.equal(r.row.weight_grams, 3.5);
  assert.deepEqual(r.row.recurring_days, ["fri", "sat"]);
  assert.equal(r.row.is_recurring, true);
  assert.equal(r.row.end_date, "2026-12-31");
  assert.match(r.row.notes!, /^discount: percent 25$/m);
  assert.ok(!("is_active" in r.row) && !("source" in r.row) && !("project_tag" in r.row));
});

test("dispensary form: required fields, categories, unknown store, no size", () => {
  assert.deepEqual(fromDispensaryForm({ ...form, contact_email: "nope" }), { ok: false, error: "Missing required fields." });
  assert.deepEqual(fromDispensaryForm({ ...form, category: "weird" }), { ok: false, error: "Missing required fields." });
  const vape = fromDispensaryForm({ ...form, category: "vapes", unit: "" });
  assert.ok(vape.ok && vape.row.category === "vape" && vape.row.count === 1 && /size: none given/.test(vape.row.notes!));
  const free = fromDispensaryForm({ ...form, listing_slug: "Not A Slug!", city: "Peoria" });
  assert.ok(free.ok && free.row.dispensary_slug === null && free.row.dispensary_name_freetext === "Beyond / Hello Peoria" && free.row.dispensary_city_freetext === "Peoria");
  const notRecurring = fromDispensaryForm({ ...form, is_recurring: false });
  assert.ok(notRecurring.ok && notRecurring.row.recurring_days === null && notRecurring.row.is_recurring === false);
  const badUrl = fromDispensaryForm({ ...form, source_url: "javascript:alert(1)" });
  assert.ok(badUrl.ok && badUrl.row.source_url === null);
});

test("parseSize / parseDays / parseDiscountNote", () => {
  assert.deepEqual(parseSize("100mg"), { weight_grams: null, mg_thc: 100, count: null });
  assert.deepEqual(parseSize("1/8 oz"), { weight_grams: 3.5, mg_thc: null, count: null });
  assert.deepEqual(parseSize("1 oz"), { weight_grams: 28, mg_thc: null, count: null });
  assert.deepEqual(parseSize("5 pack"), { weight_grams: null, mg_thc: null, count: 5 });
  assert.deepEqual(parseSize("each"), { weight_grams: null, mg_thc: null, count: null });
  assert.deepEqual(parseDays(["monday", "Tue", "xyz"]), ["mon", "tue"]);
  assert.equal(parseDays(""), null);
  assert.deepEqual(parseDiscountNote("via x\ndiscount: percent 20"), { discount_type: "percentage", discount_unit: "percent", discount_value: 20, discount_pct: 20 });
  assert.deepEqual(parseDiscountNote("discount: flat 5"), { discount_type: "flat", discount_unit: "dollars", discount_value: 5, discount_pct: null });
  assert.equal(parseDiscountNote("discount: percent 150")?.discount_pct, null);
  assert.equal(parseDiscountNote("nothing here"), null);
});

test("approval: a submission becomes a live, green, clearly labelled store_submitted deal", () => {
  const now = new Date("2026-12-12T18:00:00Z");
  const d = submissionToDeal(
    {
      dispensary_slug: "beyond-hello-peoria",
      deal_title: "25% off all Verano flower",
      deal_description: null,
      category: "vape",
      weight_grams: "0.5",
      regular_price_usd: 40,
      sale_price_usd: 30,
      end_date: "2026-12-31",
      is_recurring: true,
      recurring_days: ["friday"],
      source_url: "https://store.example/deals",
      notes: "via /dispensary/submit-deal\ndiscount: percent 25",
    },
    now
  );
  assert.equal(d.source, STORE_SUBMITTED_SOURCE);
  assert.equal(d.source, "store_submitted");
  assert.equal(d.project_tag, "green");
  assert.equal(d.is_active, true);
  assert.equal(d.listing_slug, "beyond-hello-peoria");
  assert.equal(d.category, "vapes");
  assert.equal(d.weight_grams, 0.5);
  assert.equal(d.discount_pct, 25);
  assert.equal(d.expires_at, "2026-12-31T23:59:59-06:00");
  assert.deepEqual(d.recurring_days, ["fri"]);
  assert.equal(d.verified_at, now.toISOString());
  // Only columns the live deals table has (read 2026-12-12); active_days isn't one.
  const DEALS_COLUMNS = new Set("id listing_slug project_tag title description category discount_type discount_value discount_unit original_price sale_price unit price_per_gram is_recurring recurring_days starts_at expires_at is_active source source_url raw_text created_at updated_at verified_at verified_by status_reason brand weight_grams mg_thc count last_independent_verification discount_pct".split(" "));
  for (const k of Object.keys(d)) assert.ok(DEALS_COLUMNS.has(k), `deals has no column ${k}`);
});

test("the submission route queues into deal_submissions and never writes deals", () => {
  const root = join(__dirname, "../..");
  for (const f of ["app/api/deals/submit/route.ts"]) {
    const src = readFileSync(join(root, f), "utf8");
    assert.match(src, /insertDealSubmission\(/, `${f} uses the shared queue insert`);
    assert.doesNotMatch(src, /from\("deals"\)|rest\/v1\/deals[?`"]/, `${f} must not write deals`);
    assert.doesNotMatch(src, /SUPABASE_SERVICE/, `${f} needs no service key`);
  }
  const approve = readFileSync(join(root, "app/api/admin/submissions/[id]/approve/route.ts"), "utf8");
  assert.match(approve, /await isAdmin\(/);
  assert.match(approve, /project_tag=eq\.green/);
  // Approval needs the store's own page and the approver's tick (Dec 29, 2026).
  assert.match(approve, /storeSiteProof\(/);
  assert.match(approve, /checkedStorePage !== true/);
});

// Matthew, Dec 29, 2026: "A posted deal shows only after the store's own site shows it too".

test("a posted deal needs a link on the store's own website", () => {
  const sites = ["https://www.aromahillcannabis.com/", "https://shop.aromahillcannabis.com/peoria/menu"];
  assert.equal(ownDomain("https://www.aromahillcannabis.com/"), "aromahillcannabis.com");
  assert.ok(storeSiteProof("https://aromahillcannabis.com/deals", sites).ok);
  assert.ok(storeSiteProof("https://shop.aromahillcannabis.com/peoria/specials", sites).ok);
  for (const bad of [null, "", "javascript:alert(1)", "https://weedmaps.com/dispensaries/aroma-hill", "https://dutchie.com/dispensary/aroma-hill",
    "https://www.instagram.com/aromahill", "https://aromahillcannabis.com.evil.example/deals", "https://notaromahillcannabis.com/deals"]) {
    assert.equal(storeSiteProof(bad, sites).ok, false, String(bad));
  }
  // No website on file: nothing to compare against, so it can't go live.
  assert.equal(storeSiteProof("https://aromahillcannabis.com/deals", [null, "https://dutchie.com/x"]).ok, false);
});

test("the store's form requires the link", () => {
  const base = { dispensary_slug: "aroma-hill-peoria", submitter_email: "a@b.co", submitter_role: "owner", deal_title: "$25 eighths", category: "flower", weight_grams: 3.5, sale_price_usd: 25 } as Parameters<typeof validateSubmission>[0];
  assert.ok(validateSubmission({ ...base, source_url: "" }).some((e) => e.field === "source_url"));
  assert.ok(!validateSubmission({ ...base, source_url: "https://aromahillcannabis.com/deals" }).some((e) => e.field === "source_url"));
});
