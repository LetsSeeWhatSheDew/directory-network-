import test from "node:test";
import assert from "node:assert/strict";
import { buildTrackRows } from "../../lib/trackEvent";
import { TRACK_TYPES } from "../../lib/track";

// Puff Price taps (Dec 29, 2026): stored with only the tap's label, like every other tap.
test("Puff Price taps are accepted and keep their label", () => {
  for (const t of ["puff_budget", "puff_way", "puff_check"]) assert.ok((TRACK_TYPES as readonly string[]).includes(t), t);
  const h = new Headers({ "user-agent": "Mozilla/5.0 (iPhone)" });
  const r = buildTrackRows(JSON.stringify({ type: "puff_way", meta: { from: "hub-budget" } }), h);
  assert.equal(r?.event.event_type, "puff_way");
  assert.equal(r?.event.metadata.from, "hub-budget");
  assert.equal(r?.click, null);
  const dnt = buildTrackRows(JSON.stringify({ type: "puff_budget", meta: { from: "home" } }), new Headers({ dnt: "1" }));
  assert.equal(dnt, null, "Do Not Track is never counted");
});
