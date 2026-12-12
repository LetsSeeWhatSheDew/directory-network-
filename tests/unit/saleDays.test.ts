import { test } from "node:test";
import assert from "node:assert/strict";
import { eventById, eventPhase, greenWednesdayOf, nextOccurrence, dateLabelOf, saleDaysByDate, SALE_EVENTS } from "../../lib/events";

test("Green Wednesday is the day before the fourth Thursday of November", () => {
  assert.equal(greenWednesdayOf(2026), "2026-11-25");
  assert.equal(greenWednesdayOf(2027), "2027-11-24");
  assert.equal(greenWednesdayOf(2028), "2028-11-22");
  assert.equal(greenWednesdayOf(2029), "2029-11-21");
  assert.equal(greenWednesdayOf(2030), "2030-11-27");
});

test("phase: upcoming, today, held over, past (Central Time)", () => {
  const gw = eventById("green-wednesday-2026")!;
  assert.equal(eventPhase(gw, new Date("2026-11-24T12:00:00Z")), "upcoming");
  // 05:30 UTC Nov 25 is still Nov 24 in Illinois.
  assert.equal(eventPhase(gw, new Date("2026-11-25T05:30:00Z")), "upcoming");
  assert.equal(eventPhase(gw, new Date("2026-11-25T15:00:00Z")), "today");
  assert.equal(eventPhase(gw, new Date("2026-11-28T15:00:00Z"), 5), "after");
  assert.equal(eventPhase(gw, new Date("2026-11-30T15:00:00Z"), 5), "after");
  assert.equal(eventPhase(gw, new Date("2026-12-01T15:00:00Z"), 5), "past");
  assert.equal(eventPhase(gw, new Date("2026-11-26T15:00:00Z")), "past");
  assert.equal(eventPhase(gw, new Date("2026-12-12T15:00:00Z"), 5), "past");
});

test("next occurrence: Green Wednesday follows Thanksgiving, the rest keep month and day", () => {
  assert.equal(nextOccurrence(eventById("green-wednesday-2026")!), "2027-11-24");
  assert.equal(nextOccurrence(eventById("420-2027")!), "2028-04-20");
  assert.equal(nextOccurrence(eventById("710-2027")!), "2028-07-10");
  assert.equal(nextOccurrence(eventById("new-years-2027")!), "2028-01-01");
  assert.equal(dateLabelOf("2027-11-24"), "Wednesday, November 24, 2027");
  assert.equal(dateLabelOf("2027-01-01"), "Friday, January 1, 2027");
});

test("every listed date label matches its date", () => {
  for (const e of SALE_EVENTS) assert.equal(dateLabelOf(e.date), e.dateLabel, e.id);
});

test("sale-days hub order on Dec 12, 2026: soonest first, past last", () => {
  const rows = saleDaysByDate(new Date("2026-12-12T18:00:00Z"));
  assert.deepEqual(rows.map((r) => r.ev.id), ["new-years-2027", "420-2027", "710-2027", "green-wednesday-2026"]);
  assert.equal(rows[0].days, 20);
  assert.equal(rows[0].phase, "upcoming");
  assert.equal(rows[3].phase, "past");
  // On New Year's Day it's today and first.
  const ny = saleDaysByDate(new Date("2027-01-01T18:00:00Z"));
  assert.equal(ny[0].ev.id, "new-years-2027");
  assert.equal(ny[0].phase, "today");
});

test("New Year's matches its own deals, not random years", () => {
  const ny = eventById("new-years-2027")!;
  assert.ok(ny.match.test("New Year's Eve: 25% off flower"));
  assert.ok(ny.match.test("NYE special"));
  assert.ok(ny.match.test("New Years sale"));
  assert.equal(ny.match.test("20% off all vapes"), false);
  assert.equal(ny.match.test("Anyone 21+"), false);
});
