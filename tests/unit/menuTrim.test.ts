import { test } from "node:test";
import assert from "node:assert/strict";
import { readsToTrim, trimOldMenuItems, describeTrim, type SnapRow } from "../../lib/scraper/menuTrim";

// "Now" = Wed Dec 30 2026, 11:45 AM Central (17:45 UTC).
const NOW = new Date("2026-12-30T17:45:00Z");
const snap = (id: string, store: string, iso: string, status = "ok"): SnapRow => ({ id, dispensary_id: store, scraped_at: iso, status });

// Six reads a day like the GitHub schedule (01, 05, 09, 13, 17, 21 UTC).
function sixADay(store: string, day: string, prefix: string): SnapRow[] {
  return ["01", "05", "09", "13", "17", "21"].map((h, i) => snap(`${prefix}${i}`, store, `${day}T${h}:07:00Z`));
}

test("menu trim: the last 3 days stay whole", () => {
  const snaps = [...sixADay("A", "2026-12-29", "a29-"), ...sixADay("A", "2026-12-28", "a28-")];
  assert.deepEqual(readsToTrim(snaps, NOW), []);
});

test("menu trim: an older day keeps exactly one read, the newest good one of that Central day (menuHistory's pick)", () => {
  // Dec 20 UTC reads: 01:07 and 05:07 UTC are still Dec 19 in Central time.
  const snaps = sixADay("A", "2026-12-20", "a-");
  const trimmed = readsToTrim(snaps, NOW).map((s) => s.id).sort();
  // Central Dec 19 gets 01:07 + 05:07 UTC (Dec 19 7:07 PM, 11:07 PM CT): keep a-1 (newest).
  // Central Dec 20 gets 09, 13, 17, 21 UTC: keep a-5 (21:07 UTC = 3:07 PM CT).
  assert.deepEqual(trimmed, ["a-0", "a-2", "a-3", "a-4"]);
});

test("menu trim: the newest read that day was blocked → the newest GOOD read is kept, the blocked one goes", () => {
  const snaps = [
    snap("ok-early", "A", "2026-12-15T15:07:00Z", "ok"),
    snap("ok-mid", "A", "2026-12-15T19:07:00Z", "ok"),
    snap("err-late", "A", "2026-12-15T23:07:00Z", "error"),
  ];
  assert.deepEqual(readsToTrim(snaps, NOW).map((s) => s.id).sort(), ["err-late", "ok-early"]);
});

test("menu trim: a day with no good read keeps its newest read of any kind (nothing captured is lost for that day)", () => {
  const snaps = [snap("p1", "A", "2026-12-10T15:07:00Z", "partial"), snap("p2", "A", "2026-12-10T19:07:00Z", "partial")];
  assert.deepEqual(readsToTrim(snaps, NOW).map((s) => s.id), ["p1"]);
});

test("menu trim: stores are kept apart — each store keeps its own read for the day", () => {
  const snaps = [...sixADay("A", "2026-12-12", "a-"), ...sixADay("B", "2026-12-12", "b-")];
  const kept = snaps.filter((s) => !readsToTrim(snaps, NOW).includes(s)).map((s) => s.id).sort();
  assert.deepEqual(kept, ["a-1", "a-5", "b-1", "b-5"]);
});

test("menu trim: a day straddling the 3-day line keeps its newest read and every read inside the line", () => {
  // Cutoff = Dec 27 17:45 UTC. Central Dec 27 = 06:00 UTC Dec 27 .. 06:00 UTC Dec 28.
  const snaps = sixADay("A", "2026-12-27", "x-");
  const trimmed = readsToTrim(snaps, NOW).map((s) => s.id).sort();
  // Central Dec 26: x-0 (01:07Z), x-1 (05:07Z) → keep x-1, trim x-0.
  // Central Dec 27: x-2 09Z, x-3 13Z (before cutoff), x-4 17:07Z (before cutoff), x-5 21Z (after) → keep x-5; trim x-2..x-4.
  assert.deepEqual(trimmed, ["x-0", "x-2", "x-3", "x-4"]);
});

test("menu trim: rows with a missing id, store or time are never trimmed", () => {
  const snaps = [snap("", "A", "2026-12-01T15:00:00Z"), snap("z", "", "2026-12-01T16:00:00Z"), snap("y", "A", "not a date")];
  assert.deepEqual(readsToTrim(snaps, NOW), []);
});

// --- the database side, with a fake fetch ---------------------------------

type Call = { url: string; method: string };
function fakeDb(snaps: SnapRow[], opts: { deleteStatus?: number; countHeader?: boolean } = {}) {
  const calls: Call[] = [];
  const f = (async (url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    calls.push({ url: String(url), method });
    if (method === "GET") {
      const u = new URL(String(url));
      const offset = Number(u.searchParams.get("offset") || 0);
      return new Response(JSON.stringify(snaps.slice(offset, offset + 1000)), { status: 200 });
    }
    const ids = decodeURIComponent(String(url)).match(/snapshot_id=in\.\(([^)]*)\)/)![1].split(",");
    const headers: Record<string, string> = opts.countHeader === false ? {} : { "content-range": `*/${ids.length * 100}` };
    return new Response(null, { status: opts.deleteStatus ?? 204, headers });
  }) as unknown as typeof fetch;
  return { f, calls };
}

const ENV = { supabaseUrl: "https://example.supabase.co", serviceKey: "k" };

test("menu trim (db): lists reads, deletes only the extra reads' rows, by store, and counts what went", async () => {
  const snaps = [...sixADay("A", "2026-12-20", "a-"), ...sixADay("B", "2026-12-20", "b-"), ...sixADay("A", "2026-12-29", "new-")];
  const db = fakeDb(snaps);
  const t = await trimOldMenuItems(ENV, { budgetMs: 30_000, now: NOW, fetchImpl: db.f });
  assert.equal(t.reads, 18);
  assert.equal(t.candidates, 8);
  assert.equal(t.rowsRemoved, 800);
  const deletes = db.calls.filter((c) => c.method === "DELETE").map((c) => decodeURIComponent(c.url));
  assert.equal(deletes.length, 2);
  for (const d of deletes) {
    assert.match(d, /\/rest\/v1\/menu_items\?dispensary_id=eq\.(A|B)&snapshot_id=in\./);
    assert.doesNotMatch(d, /new-|a-1\b|a-5|b-1\b|b-5/);
  }
  // The read list asks only for the lookback window, newest first.
  const get = decodeURIComponent(db.calls[0].url);
  assert.match(get, /menu_snapshots\?select=id,dispensary_id,scraped_at,status&scraped_at=gte\.2026-11-27/);
  assert.match(describeTrim(t), /old menu copies: 800 rows removed from 8 extra same-day reads/);
});

test("menu trim (db): a refused delete stops it — nothing else is touched, and the line says so", async () => {
  const db = fakeDb([...sixADay("A", "2026-12-20", "a-"), ...sixADay("B", "2026-12-20", "b-")], { deleteStatus: 403 });
  const t = await trimOldMenuItems(ENV, { budgetMs: 30_000, now: NOW, fetchImpl: db.f });
  assert.equal(db.calls.filter((c) => c.method === "DELETE").length, 1);
  assert.equal(t.rowsRemoved, 0);
  assert.match(describeTrim(t), /delete refused \(HTTP 403\)/);
});

test("menu trim (db): no time → no deletes; listing failure → skipped, never thrown", async () => {
  const db = fakeDb(sixADay("A", "2026-12-20", "a-"));
  const t0 = await trimOldMenuItems(ENV, { budgetMs: 0, now: NOW, fetchImpl: db.f });
  assert.equal(db.calls.length, 0);
  assert.match(describeTrim(t0), /out of time/);
  const bad = (async () => new Response("no", { status: 500 })) as unknown as typeof fetch;
  const t1 = await trimOldMenuItems(ENV, { budgetMs: 30_000, now: NOW, fetchImpl: bad });
  assert.match(describeTrim(t1), /not trimmed — couldn't list reads \(HTTP 500\)/);
  const boom = (async () => { throw new Error("network down"); }) as unknown as typeof fetch;
  const t2 = await trimOldMenuItems(ENV, { budgetMs: 30_000, now: NOW, fetchImpl: boom });
  assert.match(describeTrim(t2), /stopped: network down/);
});

test("menu trim (db): a delete without a row count is reported as such, not as zero", async () => {
  const db = fakeDb(sixADay("A", "2026-12-20", "a-"), { countHeader: false });
  const t = await trimOldMenuItems(ENV, { budgetMs: 30_000, now: NOW, fetchImpl: db.f });
  assert.match(describeTrim(t), /0\+ \(some counts not reported\) rows removed/);
});
