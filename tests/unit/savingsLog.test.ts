// Unit tests: "My savings" log (lib/savingsLog.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseLog, addUse, removeUse, usedToday, savedFromPaid, totals, type SavingsEntry } from "../../lib/savingsLog";

const NOW = Date.parse("2026-12-12T18:00:00Z"); // noon CT
const e = (o: Partial<SavingsEntry>): SavingsEntry => ({ id: "d1", store: "S", title: "T", saved: 10, how: "deal", at: NOW, ...o });

test("parseLog drops junk and never throws", () => {
  assert.deepEqual(parseLog(null), []);
  assert.deepEqual(parseLog("not json"), []);
  assert.deepEqual(parseLog('{"a":1}'), []);
  const out = parseLog(JSON.stringify([e({}), { id: "" }, { id: "x" }, null, e({ id: "d2", saved: -5 }), e({ id: "d3", how: "unknown" as const })]));
  assert.equal(out.length, 3);
  assert.equal(out.find((x) => x.id === "d2")?.saved, null);
  assert.equal(out.find((x) => x.id === "d2")?.how, "unknown");
  assert.equal(out.find((x) => x.id === "d3")?.saved, null); // unknown never carries dollars
});

test("same deal marked twice in one CT day counts once; next day counts again", () => {
  let log = addUse([], e({ at: NOW - 3600_000 }));
  log = addUse(log, e({ at: NOW, saved: 12 }));
  assert.equal(log.length, 1);
  assert.equal(log[0].saved, 12);
  log = addUse(log, e({ at: NOW + 24 * 3600_000 }));
  assert.equal(log.length, 2);
  assert.ok(usedToday(log, "d1", NOW));
  assert.equal(usedToday(log, "d9", NOW), null);
  assert.equal(removeUse(log, "d1", NOW).length, 1);
});

test("savedFromPaid works back through the percent", () => {
  assert.equal(savedFromPaid(30, 25), 10); // $40 shelf, 25% off, paid $30
  assert.equal(savedFromPaid(50, 50), 50);
  assert.equal(savedFromPaid(0, 25), null);
  assert.equal(savedFromPaid(30, 0), null);
  assert.equal(savedFromPaid(30, 100), null);
  assert.equal(savedFromPaid(NaN, 20), null);
  assert.equal(savedFromPaid(99999, 20), null);
});

test("totals add only known dollars and count the rest", () => {
  const lastMonth = Date.parse("2026-11-20T18:00:00Z");
  const t = totals([e({ saved: 10.4 }), e({ id: "d2", saved: 5 }), e({ id: "d3", saved: null, how: "unknown" }), e({ id: "d4", saved: 20, at: lastMonth })], NOW);
  assert.deepEqual(t, { total: 35, month: 15, counted: 3, unknown: 1 });
  assert.deepEqual(totals([], NOW), { total: 0, month: 0, counted: 0, unknown: 0 });
});
