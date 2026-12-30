import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import { getWatchObs } from "../../lib/storeWatchData";

const origFetch = globalThis.fetch;
const env = { ...process.env };
afterEach(() => {
  globalThis.fetch = origFetch;
  process.env = { ...env };
});

/** A server that holds `n` rows and sends at most `cap` per request, like PostgREST with Prefer: count=exact. */
function serve(n: number, cap: number, opts: { noTotal?: boolean } = {}) {
  const calls: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const u = new URL(String(input));
    calls.push(u.search);
    const offset = Number(u.searchParams.get("offset") || 0);
    const limit = Math.min(Number(u.searchParams.get("limit") || cap), cap);
    const rows = Array.from({ length: Math.max(0, Math.min(limit, n - offset)) }, (_, i) => ({
      deal_id: `d${offset + i}`, observed_day: "2026-12-29", discount_pct: 20, event: "seen", title: "T",
    }));
    const end = offset + rows.length - 1;
    const headers: Record<string, string> = opts.noTotal ? {} : { "content-range": rows.length ? `${offset}-${end}/${n}` : `*/${n}` };
    return Response.json(rows, { headers });
  }) as typeof fetch;
  return calls;
}

test("watch reader: a busy store's 15 days page to the end, so this week's sightings aren't cut off", async () => {
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-key";
  const calls = serve(2350, 1000);
  const rows = await getWatchObs("noxx-east-peoria", new Date("2026-12-30T12:00:00Z"));
  assert.equal(rows?.length, 2350);
  assert.equal(calls.length, 3);
  assert.match(calls[0], /project_tag=eq\.green/);
  assert.match(calls[0], /order=observed_day\.asc%2Cdeal_id\.asc|order=observed_day\.asc,deal_id\.asc/);
});

test("watch reader: a server that caps lower than our page size still pages to the total", async () => {
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-key";
  const calls = serve(1200, 500);
  assert.equal((await getWatchObs("share-springfield"))?.length, 1200);
  assert.equal(calls.length, 3);
});

test("watch reader: too many rows, or a full page with no total, is a failed read (null), never part of one", async () => {
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-key";
  serve(9000, 1000);
  assert.equal(await getWatchObs("big"), null);
  serve(1000, 1000, { noTotal: true });
  assert.equal(await getWatchObs("big"), null);
  serve(40, 1000, { noTotal: true });
  assert.equal((await getWatchObs("small"))?.length, 40);
});
