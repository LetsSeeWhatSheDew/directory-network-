// Unit tests for lib/storeLink.ts (private store report links) — run with `npm run test:unit`.
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { signStoreLink, verifyStoreLink, storeLinkQuery, storeReportUrl, storeLinksConfigured } from "../../lib/storeLink";

const SECRET = "test-secret-0123456789abcdef";
const saved = process.env.STORE_LINK_SECRET;
afterEach(() => {
  if (saved === undefined) delete process.env.STORE_LINK_SECRET;
  else process.env.STORE_LINK_SECRET = saved;
});

test("a signed link verifies for its own slug only", async () => {
  const p = await signStoreLink("noxx-east-peoria", { secret: SECRET });
  assert.ok(p && p.k && !p.e);
  assert.equal(await verifyStoreLink("noxx-east-peoria", p!.k, undefined, { secret: SECRET }), "ok");
  assert.equal(await verifyStoreLink("share-springfield", p!.k, undefined, { secret: SECRET }), "bad");
});

test("tampered signature, wrong secret and missing k are rejected", async () => {
  const p = (await signStoreLink("noxx-east-peoria", { secret: SECRET }))!;
  const flipped = (p.k[0] === "A" ? "B" : "A") + p.k.slice(1);
  assert.equal(await verifyStoreLink("noxx-east-peoria", flipped, undefined, { secret: SECRET }), "bad");
  assert.equal(await verifyStoreLink("noxx-east-peoria", p.k + "x", undefined, { secret: SECRET }), "bad");
  assert.equal(await verifyStoreLink("noxx-east-peoria", p.k, undefined, { secret: SECRET + "2" }), "bad");
  assert.equal(await verifyStoreLink("noxx-east-peoria", undefined, undefined, { secret: SECRET }), "missing");
  assert.equal(await verifyStoreLink("noxx-east-peoria", "", undefined, { secret: SECRET }), "missing");
  assert.equal(await verifyStoreLink("noxx-east-peoria", ["a"], undefined, { secret: SECRET }), "missing");
});

test("expiry: works before, fails at and after; the expiry can't be edited or stripped", async () => {
  const now = new Date("2026-12-12T12:00:00Z");
  const exp = Math.floor(now.getTime() / 1000) + 3600;
  const p = (await signStoreLink("noxx-east-peoria", { secret: SECRET, expiresAt: exp }))!;
  assert.equal(p.e, String(exp));
  assert.equal(await verifyStoreLink("noxx-east-peoria", p.k, p.e, { secret: SECRET, now }), "ok");
  assert.equal(await verifyStoreLink("noxx-east-peoria", p.k, p.e, { secret: SECRET, now: new Date((exp) * 1000) }), "expired");
  assert.equal(await verifyStoreLink("noxx-east-peoria", p.k, p.e, { secret: SECRET, now: new Date((exp + 86400) * 1000) }), "expired");
  // Pushing the date out breaks the signature.
  assert.equal(await verifyStoreLink("noxx-east-peoria", p.k, String(exp + 86400 * 365), { secret: SECRET, now }), "bad");
  // Dropping e turns it into a different (unsigned) message.
  assert.equal(await verifyStoreLink("noxx-east-peoria", p.k, undefined, { secret: SECRET, now }), "bad");
  // Junk expiry values.
  assert.equal(await verifyStoreLink("noxx-east-peoria", p.k, "12abc", { secret: SECRET, now }), "bad");
  assert.equal(await verifyStoreLink("noxx-east-peoria", p.k, "-5", { secret: SECRET, now }), "bad");
});

test("fails closed with no secret or a short one", async () => {
  delete process.env.STORE_LINK_SECRET;
  assert.equal(storeLinksConfigured(), false);
  assert.equal(await signStoreLink("noxx-east-peoria"), null);
  assert.equal(await storeReportUrl("noxx-east-peoria"), null);
  const p = (await signStoreLink("noxx-east-peoria", { secret: SECRET }))!;
  assert.equal(await verifyStoreLink("noxx-east-peoria", p.k, undefined), "no_secret");
  process.env.STORE_LINK_SECRET = "short";
  assert.equal(storeLinksConfigured(), false);
  assert.equal(await verifyStoreLink("noxx-east-peoria", p.k, undefined), "no_secret");
  // Even a signature made with the empty string doesn't pass.
  assert.equal(await verifyStoreLink("noxx-east-peoria", p.k, undefined, { secret: "" }), "no_secret");
});

test("env secret round trip and URL shape", async () => {
  process.env.STORE_LINK_SECRET = SECRET;
  assert.equal(storeLinksConfigured(), true);
  const now = new Date("2026-12-12T12:00:00Z");
  const url = (await storeReportUrl("noxx-east-peoria", { days: 30, now }))!;
  const u = new URL(url);
  assert.equal(u.origin + u.pathname, "https://www.puffprice.com/for-dispensaries/noxx-east-peoria");
  const k = u.searchParams.get("k")!;
  const e = u.searchParams.get("e")!;
  assert.match(k, /^[A-Za-z0-9_-]{43}$/, "base64url, URL-safe");
  assert.equal(Number(e), Math.floor(now.getTime() / 1000) + 30 * 86400);
  assert.equal(await verifyStoreLink("noxx-east-peoria", k, e, { now }), "ok");
  assert.equal(storeLinkQuery({ k: "abc" }), "?k=abc");
  assert.equal(storeLinkQuery({ k: "abc", e: "9" }), "?k=abc&e=9");
});

test("report pages check the link before reading any data, and stay noindex", () => {
  const root = join(__dirname, "../..");
  for (const f of ["app/for-dispensaries/[slug]/page.tsx", "app/for-dispensaries/[slug]/market-report/page.tsx"]) {
    const src = readFileSync(join(root, f), "utf8");
    const gate = src.indexOf('if (access !== "ok") return <LockedReport');
    assert.ok(gate > 0, `${f} gates on verifyStoreLink`);
    const body = src.slice(src.indexOf("export default async function"));
    const firstFetch = body.search(/getRegionStores\(|fetch\(|<MarketReportView/); // the view reads the data (Dec 29)
    assert.ok(body.indexOf('if (access !== "ok")') < firstFetch, `${f} reads data before the gate`);
    assert.match(src, /index: false, follow: false/);
    assert.match(src, /dynamic = "force-dynamic"/);
    assert.doesNotMatch(src, /export const revalidate/);
  }
});
