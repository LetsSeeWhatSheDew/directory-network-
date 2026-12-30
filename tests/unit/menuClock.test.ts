import { test } from "node:test";
import assert from "node:assert/strict";
import { menuStopAt, fmtMinSec, MENU_CLOCK_MARGIN_MS } from "../../lib/scraper/menuClock";

const MIN = 60_000;
const T0 = Date.UTC(2026, 11, 30, 7, 50, 0); // run #219 started 07:50 UTC
const base = { runStart: T0, windowMs: 11 * MIN, hardDeadlineMs: 22 * MIN, storeBudgetMs: 90_000 };

test("menu clock: run #219 (deals pass took 12m21s) still gets menu time, capped by the hard deadline", () => {
  const menuStart = T0 + 12 * MIN + 21_000;
  const c = menuStopAt({ ...base, menuStart });
  assert.equal(c.limit, "hard_deadline");
  // 22 min - 90 s store budget - 90 s margin = 19m00s after the run start.
  assert.equal(c.stopAt - T0, 19 * MIN);
  assert.equal(fmtMinSec(c.stopAt - T0), "19m00s");
  // About 6.6 minutes for menus, where the old clock (11 min from the script
  // start) had already run out: every store skipped.
  assert.equal(c.stopAt - menuStart, 6 * MIN + 39_000);
  const oldStopAt = T0 + 11 * MIN;
  assert.ok(menuStart > oldStopAt, "the old rule skipped every store in this run");
});

test("menu clock: a fast deals pass gets the full menu window, counted from the menu phase's own start", () => {
  const menuStart = T0 + 4 * MIN;
  const c = menuStopAt({ ...base, menuStart });
  assert.equal(c.limit, "window");
  assert.equal(c.stopAt, menuStart + 11 * MIN);
});

test("menu clock: the last store always has its budget plus the margin before the hard deadline", () => {
  for (let m = 0; m <= 22; m++) {
    const c = menuStopAt({ ...base, menuStart: T0 + m * MIN });
    assert.ok(c.stopAt + base.storeBudgetMs + MENU_CLOCK_MARGIN_MS <= T0 + base.hardDeadlineMs, `menu phase at ${m} min`);
  }
});

test("menu clock: a menu phase that starts after the cap starts no store", () => {
  const menuStart = T0 + 20 * MIN; // deals pass ran past 19m00s
  const c = menuStopAt({ ...base, menuStart });
  assert.equal(c.limit, "hard_deadline");
  assert.ok(c.stopAt < menuStart);
});

test("menu clock: the workflow's MENU_DEADLINE_MS=750000 is a 12.5-minute window, still capped", () => {
  const fast = menuStopAt({ ...base, windowMs: 750_000, menuStart: T0 + 3 * MIN });
  assert.equal(fast.limit, "window");
  assert.equal(fast.stopAt - T0, 15 * MIN + 30_000);
  const slow = menuStopAt({ ...base, windowMs: 750_000, menuStart: T0 + 12 * MIN + 21_000 });
  assert.equal(slow.limit, "hard_deadline");
  assert.equal(slow.stopAt - T0, 19 * MIN);
});

test("menu clock: with the old 16-minute hard deadline, #219 would get only 39 seconds (why it moves to 22)", () => {
  const c = menuStopAt({ ...base, hardDeadlineMs: 16 * MIN, menuStart: T0 + 12 * MIN + 21_000 });
  assert.equal(c.stopAt - T0, 13 * MIN);
  assert.equal(fmtMinSec(c.stopAt - (T0 + 12 * MIN + 21_000)), "0m39s");
});
