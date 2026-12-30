import { test } from "node:test";
import assert from "node:assert/strict";
import { withPlatformFallback, persistStoreMenu, MENU_SOURCES, type StoreMenuResult } from "../../lib/scraper/menuCapture";
import { stubFetch } from "./_stub";

// The live database's menu_platform list has no 'leafbridge' (SHARE's reads
// failed to save every run since Dec 13, 2026). A reader newer than the last
// applied migration saves as 'other' instead of losing the read.
const enumError = (v: string) => new Error(`POST dispensaries 400: {"code":"22P02","message":"invalid input value for enum menu_platform: \\"${v}\\""}`);

test("a platform the database doesn't list is saved as 'other'", async () => {
  const tried: string[] = [];
  const r = await withPlatformFallback("test-a", async (p) => {
    tried.push(p);
    if (p === "test-a") throw enumError(p);
    return "row";
  });
  assert.deepEqual(tried, ["test-a", "other"]);
  assert.deepEqual(r, { value: "row", storedAs: "other" });
  // The run remembers: the next write goes straight to 'other'.
  const again: string[] = [];
  await withPlatformFallback("test-a", async (p) => { again.push(p); return 1; });
  assert.deepEqual(again, ["other"]);
});

test("a listed platform is saved as itself; other errors are not hidden", async () => {
  assert.deepEqual(await withPlatformFallback("test-b", async () => "ok"), { value: "ok", storedAs: "test-b" });
  await assert.rejects(withPlatformFallback("test-c", async () => { throw new Error("POST menu_snapshots 500: boom"); }), /500: boom/);
  // 'other' itself failing is a real error, not a loop.
  await assert.rejects(withPlatformFallback("test-d", async () => { throw enumError("anything"); }).then(() => {}), /enum menu_platform/);
});

test("persistStoreMenu saves a Cresco read with menu_platform 'other' and keeps the real reader on the row", async () => {
  let createdWith: unknown = null;
  const stub = stubFetch({
    dispensaries: (c) => {
      if (c.method === "GET") return [];
      const row = (c.body as Array<{ menu_platform: string }>)[0];
      if (row.menu_platform === "cresco") return new Response(JSON.stringify({ code: "22P02", message: 'invalid input value for enum menu_platform: "cresco"' }), { status: 400 });
      createdWith = row.menu_platform;
      return [{ id: "d1", master_listing_slug: "cloud-9-east-peoria" }];
    },
    menu_snapshots: (c) => {
      const row = (c.body as Array<{ platform: string; adapter_version: string }>)[0];
      if (row.platform === "cresco") return new Response(JSON.stringify({ message: 'invalid input value for enum menu_platform: "cresco"' }), { status: 400 });
      return [{ id: "s1", scraped_at: "2026-12-29T23:00:00Z", ...row }];
    },
    canonical_products: (c) =>
      (c.body as Array<Record<string, unknown>>).map((p, i) => ({ id: `p${i}`, ...p })),
  });
  try {
    const result: StoreMenuResult = {
      slug: "cloud-9-east-peoria", platform: "cresco", status: "partial", dropped: [], pageLoads: 1, dataCalls: 3, durationMs: 1000,
      sourceUrl: MENU_SOURCES["cloud-9-east-peoria"].url,
      items: [{ ref: "eighth", name: "Test Kush Flower", brand: "Rythm", category: "flower / flower", weight: "3.5g", regular: 55, sale: 13.75, thc: "27.4%", thcPct: 27.4, productId: "501" }],
    };
    const w = await persistStoreMenu({ supabaseUrl: "https://example.supabase.co", serviceKey: "k" }, { slug: "cloud-9-east-peoria", name: "Cloud 9 East Peoria", city: "East Peoria" }, MENU_SOURCES["cloud-9-east-peoria"], result);
    assert.equal(createdWith, "other");
    assert.equal(w.storedAs, "other");
    assert.equal(w.migration, "sql/migrations/2026-12-29-menu-platform-cresco.sql");
    assert.equal(w.inserted, 1);
    const snap = stub.calls.find((c) => c.table === "menu_snapshots" && (c.body as Array<{ platform: string }>)[0].platform === "other")!;
    assert.equal((snap.body as Array<{ adapter_version: string }>)[0].adapter_version, "rendered-cresco@1.0.0");
    const items = stub.calls.find((c) => c.table === "menu_items")!.body as Array<{ raw_payload: { platform: string }; raw_sale_price: number }>;
    assert.equal(items[0].raw_payload.platform, "cresco");
    assert.equal(items[0].raw_sale_price, 13.75);
  } finally {
    stub.restore();
  }
});
