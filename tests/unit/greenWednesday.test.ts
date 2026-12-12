// /green-wednesday must know whether the day is coming, here, or over.
import { test } from "node:test";
import assert from "node:assert/strict";
import { greenWednesdayDate, greenWednesdayState } from "../../lib/greenWednesday";

// Noon Central on a given day.
const at = (iso: string) => new Date(`${iso}T18:00:00Z`);

test("Green Wednesday is the day before Thanksgiving", () => {
  assert.equal(greenWednesdayDate(2025), "2025-11-26");
  assert.equal(greenWednesdayDate(2026), "2026-11-25");
  assert.equal(greenWednesdayDate(2027), "2027-11-24");
  assert.equal(greenWednesdayDate(2028), "2028-11-22");
});

test("before, on and after the day", () => {
  const before = greenWednesdayState(at("2026-11-10"));
  assert.equal(before.phase, "before");
  assert.equal(before.daysUntil, 15);
  assert.equal(before.date, "2026-11-25");

  assert.equal(greenWednesdayState(at("2026-11-25")).phase, "day");
  assert.equal(greenWednesdayState(at("2026-11-30")).phase, "day");

  const dec = greenWednesdayState(at("2026-12-12"));
  assert.equal(dec.phase, "after");
  assert.equal(dec.date, "2026-11-25");
  assert.equal(dec.nextDate, "2027-11-24");
  assert.equal(dec.nextDateLabel, "Wednesday, November 24, 2027");

  const spring = greenWednesdayState(at("2027-04-01"));
  assert.equal(spring.phase, "after");
  assert.equal(spring.year, 2026);
  assert.equal(spring.nextDate, "2027-11-24");

  const oct = greenWednesdayState(at("2027-10-01"));
  assert.equal(oct.phase, "before");
  assert.equal(oct.date, "2027-11-24");
});
