import { test } from "node:test";
import assert from "node:assert/strict";
import { gunzipSync } from "node:zlib";
import {
  keepResponse, normalizeForHash, sha256, storagePath, missingTable, describeTotals,
  PageReadRecorder, PAGE_READS_BUCKET, PAGE_READS_TABLE, MAX_BODY_BYTES,
} from "../../lib/scraper/pageReads";

const SB = "https://example.supabase.co";
const ENV = { supabaseUrl: SB, serviceKey: "k" };

type Seen = { method: string; url: URL; body: unknown; headers: Record<string, string> };

/** A fetch stand-in for PostgREST + Storage. `last` = rows the "last copies" read returns. */
function stub(opts: { last?: unknown; lastStatus?: number; lastBody?: string; uploadStatus?: number; uploadBody?: string; insertStatus?: number } = {}) {
  const orig = globalThis.fetch;
  const seen: Seen[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const method = (init?.method || "GET").toUpperCase();
    const headers = (init?.headers || {}) as Record<string, string>;
    let body: unknown = init?.body ?? null;
    if (typeof body === "string") { try { body = JSON.parse(body); } catch { /* keep text */ } }
    seen.push({ method, url, body, headers });
    if (url.pathname === `/rest/v1/${PAGE_READS_TABLE}` && method === "GET") {
      if (opts.lastStatus) return new Response(opts.lastBody ?? "", { status: opts.lastStatus });
      return Response.json(opts.last ?? []);
    }
    if (url.pathname.startsWith(`/storage/v1/object/${PAGE_READS_BUCKET}/`)) {
      return new Response(opts.uploadBody ?? '{"Key":"ok"}', { status: opts.uploadStatus ?? 200 });
    }
    if (url.pathname === `/rest/v1/${PAGE_READS_TABLE}` && method === "POST") {
      return new Response("", { status: opts.insertStatus ?? 201 });
    }
    return new Response("[]", { status: 200 });
  }) as typeof fetch;
  return { seen, restore: () => { globalThis.fetch = orig; } };
}

const html = (visible: string, nonce = "abc") =>
  `<html><head><script nonce="${nonce}">window.__t=${Math.random()}</script><style>.a{}</style></head><body><h1>${visible}</h1></body></html>`;

test("keepResponse: pages and data calls only — no trackers, media, code, redirects or bot checks", () => {
  const ok = (url: string, resourceType: string, contentType: string | null, status = 200) => keepResponse({ url, status, resourceType, contentType });
  assert.equal(ok("https://noxx.com/deals", "document", "text/html; charset=utf-8"), true);
  assert.equal(ok("https://dutchie.com/graphql?operationName=FilteredProducts", "fetch", "application/json"), true);
  assert.equal(ok("https://api.sweedpos.com/_api/proxy/Products/GetProductList", "xhr", "application/json; charset=utf-8"), true);
  assert.equal(ok("https://noxx.com/logo.png", "image", "image/png"), false);
  assert.equal(ok("https://noxx.com/app.js", "script", "application/javascript"), false);
  assert.equal(ok("https://noxx.com/site.css", "stylesheet", "text/css"), false);
  assert.equal(ok("https://www.google-analytics.com/g/collect", "fetch", "text/plain"), false);
  assert.equal(ok("https://stats.g.doubleclick.net/x", "xhr", "application/json"), false);
  assert.equal(ok("https://challenges.cloudflare.com/turnstile/v0/api.js", "document", "text/html"), false);
  assert.equal(ok("https://noxx.com/deals", "document", "text/html", 301), false);
  assert.equal(ok("https://noxx.com/deals", "document", "text/html", 404), false);
  assert.equal(ok("https://noxx.com/font.woff2", "fetch", "font/woff2"), false);
});

test("normalizeForHash: the same page with a new script nonce hashes the same; a changed deal does not", () => {
  const a = sha256(normalizeForHash(html("40% off Kanha gummies", "n1"), "text/html"));
  const b = sha256(normalizeForHash(html("40% off Kanha gummies", "n2"), "text/html"));
  const c = sha256(normalizeForHash(html("30% off Kanha gummies", "n1"), "text/html"));
  assert.equal(a, b);
  assert.notEqual(a, c);
  // JSON is hashed as-is.
  assert.equal(normalizeForHash(' {"a":1} ', "application/json"), '{"a":1}');
});

test("storagePath: store / Central date / kind / hash, with the right extension", () => {
  const h = "0123456789abcdef0123";
  // 03:00 UTC Dec 31 is still Dec 30 in Central time.
  assert.equal(storagePath("noxx-east-peoria", "deals_page", h, "text/html", "2026-12-31T03:00:00Z"), "noxx-east-peoria/2026-12-30/deals_page/0123456789abcdef.html.gz");
  assert.equal(storagePath("Cloud 9!", "menu", h, "application/json", "2026-12-30T15:00:00Z"), "cloud-9/2026-12-30/menu/0123456789abcdef.json.gz");
});

test("flush: a new page is uploaded as gzip and logged; an unchanged page reuses its copy", async () => {
  const same = html("Entire store 40% off");
  const sameHash = sha256(normalizeForHash(same, "text/html"));
  const s = stub({ last: [{ url: "https://cloud9.com/deals", sha256: sameHash, storage_path: "cloud-9/2026-12-29/deals_page/old.html.gz" }] });
  try {
    const rec = new PageReadRecorder(ENV, "rendered", () => {});
    rec.add({ slug: "cloud-9-east-peoria", kind: "deals_page", url: "https://cloud9.com/deals", status: 200, contentType: "text/html", body: same });
    const menuJson = JSON.stringify({ products: [{ name: "Pumpkin Bites", price: 18 }] });
    rec.add({ slug: "cloud-9-east-peoria", kind: "menu", url: "https://api.example-menu.com/products?cat=edibles", status: 200, contentType: "application/json", body: menuJson });
    const r = await rec.flush();
    assert.deepEqual({ reads: r.reads, uploaded: r.uploaded, reused: r.reused, failed: r.failed }, { reads: 2, uploaded: 1, reused: 1, failed: 0 });

    const uploads = s.seen.filter((c) => c.url.pathname.startsWith("/storage/v1/object/"));
    assert.equal(uploads.length, 1);
    assert.match(uploads[0].url.pathname, /^\/storage\/v1\/object\/page-reads\/cloud-9-east-peoria\/\d{4}-\d{2}-\d{2}\/menu\/[0-9a-f]{16}\.json\.gz$/);
    assert.equal(gunzipSync(Buffer.from(uploads[0].body as Uint8Array)).toString("utf8"), menuJson);
    assert.equal(uploads[0].headers["Content-Type"], "application/gzip");

    const insert = s.seen.find((c) => c.method === "POST" && c.url.pathname === `/rest/v1/${PAGE_READS_TABLE}`)!;
    const rows = insert.body as Array<Record<string, unknown>>;
    assert.equal(rows.length, 2);
    const page = rows.find((x) => x.kind === "deals_page")!;
    assert.equal(page.changed, false);
    assert.equal(page.storage_path, "cloud-9/2026-12-29/deals_page/old.html.gz");
    const menu = rows.find((x) => x.kind === "menu")!;
    assert.equal(menu.changed, true);
    assert.equal(menu.source, "rendered");
    assert.equal(menu.project_tag, "green");
    assert.equal(menu.bytes, Buffer.byteLength(menuJson));
    // The "last copies" read is scoped to these stores.
    const get = s.seen.find((c) => c.method === "GET")!;
    assert.match(decodeURIComponent(get.url.search), /listing_slug=in\.\("cloud-9-east-peoria"\)/);
  } finally {
    s.restore();
  }
});

test("flush: before the database change is applied, one log line and nothing kept", async () => {
  const s = stub({ lastStatus: 404, lastBody: '{"code":"PGRST205","message":"Could not find the table \'public.store_page_reads\' in the schema cache"}' });
  const log: string[] = [];
  try {
    const rec = new PageReadRecorder(ENV, "static", (l) => log.push(l));
    rec.add({ slug: "a", kind: "deals_page", url: "https://a.com/deals", status: 200, contentType: "text/html", body: html("x") });
    const r = await rec.flush();
    assert.ok(r.disabled && /not applied yet/.test(r.disabled));
    assert.equal(s.seen.filter((c) => c.url.pathname.startsWith("/storage/")).length, 0);
    assert.equal(s.seen.filter((c) => c.method === "POST").length, 0);
    // Later reads are ignored, and the log says it once.
    rec.add({ slug: "a", kind: "deals_page", url: "https://a.com/deals2", status: 200, contentType: "text/html", body: html("y") });
    await rec.flush();
    assert.equal(log.length, 1);
    assert.equal(rec.enabled, false);
    assert.match(describeTotals(rec.totals), /none kept/);
  } finally {
    s.restore();
  }
});

test("flush: a missing storage bucket turns copies off without writing rows", async () => {
  const s = stub({ uploadStatus: 400, uploadBody: '{"statusCode":"404","error":"Bucket not found","message":"Bucket not found"}' });
  const log: string[] = [];
  try {
    const rec = new PageReadRecorder(ENV, "rendered", (l) => log.push(l));
    rec.add({ slug: "a", kind: "menu", url: "https://a.com/m", status: 200, contentType: "application/json", body: "{}" });
    const r = await rec.flush();
    assert.ok(r.disabled && /bucket page-reads not found/.test(r.disabled));
    assert.equal(s.seen.filter((c) => c.method === "POST" && c.url.pathname.startsWith("/rest/")).length, 0);
    assert.equal(log.length, 1);
  } finally {
    s.restore();
  }
});

test("dry runs keep nothing and call nothing; oversized bodies are counted, not uploaded", async () => {
  const s = stub();
  try {
    const dry = new PageReadRecorder(null, "rendered", () => {});
    dry.add({ slug: "a", kind: "menu", url: "https://a.com/m", status: 200, contentType: "application/json", body: "{}" });
    assert.equal((await dry.flush()).reads, 0);
    assert.equal(s.seen.length, 0);

    const rec = new PageReadRecorder(ENV, "rendered", () => {});
    rec.add({ slug: "a", kind: "menu", url: "https://a.com/big", status: 200, contentType: "application/json", body: "x".repeat(MAX_BODY_BYTES + 1) });
    const r = await rec.flush();
    assert.equal(r.tooBig, 1);
    assert.equal(s.seen.filter((c) => c.url.pathname.startsWith("/storage/")).length, 0);
  } finally {
    s.restore();
  }
});

test("watch: keeps the page's own document and data responses, skips the rest", async () => {
  const s = stub();
  try {
    const rec = new PageReadRecorder(ENV, "rendered", () => {});
    let handler: ((r: unknown) => void) | null = null;
    rec.watch({ on: (_e: "response", fn: (r: never) => void) => { handler = fn as (r: unknown) => void; } }, "noxx-east-peoria", "menu");
    const res = (url: string, resourceType: string, ct: string, body: string) => ({
      url: () => url, status: () => 200, headers: () => ({ "content-type": ct }), text: async () => body,
      request: () => ({ resourceType: () => resourceType }),
    });
    handler!(res("https://noxx.com/menu", "document", "text/html", html("menu")));
    handler!(res("https://dutchie.com/graphql", "fetch", "application/json", '{"data":{"filteredProducts":{"products":[]}}}'));
    handler!(res("https://noxx.com/a.js", "script", "application/javascript", "x"));
    handler!(res("https://www.google-analytics.com/collect", "xhr", "text/plain", "x"));
    await rec.settle(1000);
    const r = await rec.flush();
    assert.equal(r.reads, 2);
    assert.equal(r.uploaded, 2);
  } finally {
    s.restore();
  }
});

test("missingTable recognizes PostgREST's missing-table answers only", () => {
  assert.equal(missingTable(404, '{"code":"PGRST205"}'), true);
  assert.equal(missingTable(400, 'relation "store_page_reads" does not exist (42P01)'), true);
  assert.equal(missingTable(500, "PGRST205"), false);
  assert.equal(missingTable(401, "JWT expired"), false);
});
