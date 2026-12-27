import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { CAST, HERO_ROTATION, hostOfDay } from "../../app/components/gold/Mascot";
import { checkedToday } from "../../app/components/gold/Kit";

// The cast (Dec 27, 2026; Matthew: "it doesn't always have to be the one guy with a
// thumbs up"). One job each; the home host rotates by the Central Illinois date.
const ROOT = join(__dirname, "..", "..");

test("every cast member has art on disk and a line for found and nothing-found days", () => {
  for (const [name, c] of Object.entries(CAST)) {
    assert.ok(existsSync(join(ROOT, "public", c.src)), `${name}: ${c.src} missing`);
    assert.match(c.found("Peoria"), /Peoria/);
    assert.ok(c.none.length > 10, `${name} needs a nothing-found line`);
  }
});

test("the home host stays the same all day and changes the next day", () => {
  const morning = new Date("2026-12-28T13:00:00Z"); // 7 AM Central
  const night = new Date("2026-12-29T05:30:00Z"); // 11:30 PM Central, same day
  const next = new Date("2026-12-29T13:00:00Z");
  assert.equal(hostOfDay(morning), hostOfDay(night));
  assert.notEqual(hostOfDay(morning), hostOfDay(next));
  const seen = new Set(Array.from({ length: 4 }, (_, i) => hostOfDay(new Date(Date.UTC(2026, 11, 28 + i, 18)))));
  assert.equal(seen.size, HERO_ROTATION.length, "four days show all four hosts");
});

test("the wink seal is only for deals read on the store's own site today", () => {
  const now = new Date().toISOString();
  const twoDaysAgo = new Date(Date.now() - 2 * 86400000).toISOString();
  assert.equal(checkedToday({ verified_at: now } as never), true);
  assert.equal(checkedToday({ verified_at: twoDaysAgo } as never), false);
  assert.equal(checkedToday({ verified_at: null } as never), false);
  assert.equal(checkedToday({ verified_at: now, source: "store_submitted" } as never), false);
});
