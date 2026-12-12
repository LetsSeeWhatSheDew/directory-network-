// lib/greenWednesday.ts — which Green Wednesday the /green-wednesday hub is
// about today, and whether it's coming up, here, or over.
//
// Green Wednesday is the Wednesday before US Thanksgiving (the fourth
// Thursday of November). The hub has three faces:
//   before  Oct 1 through the day before: preview, countdown, early deals
//   day     the day itself through the Monday after (Black Friday weekend,
//           stores run their holiday sales all weekend): the live list
//   after   from then until Sep 30 of next year: past-tense recap that names
//           next year's date and sends people to today's deals
// Dates are Central Time calendar days. Pure functions: safe anywhere.

export type GwPhase = "before" | "day" | "after";

export type GwState = {
  phase: GwPhase;
  /** The Green Wednesday the page is about: the upcoming one (before), today's (day), or the one that just passed (after). */
  year: number;
  date: string;
  dateLabel: string;
  /** The next Green Wednesday to come (same as `date` before the day). */
  nextYear: number;
  nextDate: string;
  nextDateLabel: string;
  /** Whole days from today to `date`: positive before, 0 on the day, negative after. */
  daysUntil: number;
};

/** Days the live list stays up after the Wednesday (through Monday). */
export const LIVE_DAYS_AFTER = 5;
/** Month (1-12) the preview for this year's Green Wednesday starts. */
export const PREVIEW_FROM_MONTH = 10;

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** Day of month of Green Wednesday in `year` (November). */
export function greenWednesdayDay(year: number): number {
  const nov1 = new Date(Date.UTC(year, 10, 1)).getUTCDay(); // 0=Sun..4=Thu
  const firstThu = 1 + ((4 - nov1 + 7) % 7);
  return firstThu + 21 - 1; // fourth Thursday, minus one day
}

export function greenWednesdayDate(year: number): string {
  return `${year}-11-${String(greenWednesdayDay(year)).padStart(2, "0")}`;
}

export function greenWednesdayLabel(year: number): string {
  return `Wednesday, November ${greenWednesdayDay(year)}, ${year}`;
}

/** Today's calendar date in Central Time as [year, month(1-12), day]. */
export function chicagoToday(now: Date = new Date()): [number, number, number] {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", year: "numeric", month: "numeric", day: "numeric" }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return [get("year"), get("month"), get("day")];
}

function dayNumber(y: number, m: number, d: number): number {
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}

export function greenWednesdayState(now: Date = new Date()): GwState {
  const [y, m, d] = chicagoToday(now);
  const today = dayNumber(y, m, d);
  const gwThis = dayNumber(y, 11, greenWednesdayDay(y));

  let year: number;
  let phase: GwPhase;
  if (m < PREVIEW_FROM_MONTH) {
    year = y - 1;
    phase = "after";
  } else if (today < gwThis) {
    year = y;
    phase = "before";
  } else if (today <= gwThis + LIVE_DAYS_AFTER) {
    year = y;
    phase = "day";
  } else {
    year = y;
    phase = "after";
  }
  const nextYear = phase === "after" ? year + 1 : year;
  return {
    phase,
    year,
    date: greenWednesdayDate(year),
    dateLabel: greenWednesdayLabel(year),
    nextYear,
    nextDate: greenWednesdayDate(nextYear),
    nextDateLabel: greenWednesdayLabel(nextYear),
    daysUntil: dayNumber(year, 11, greenWednesdayDay(year)) - today,
  };
}

/** "Nov 26, 2025"-style short label, for eyebrows. */
export function shortLabel(year: number): string {
  return `${MONTHS[10].slice(0, 3)} ${greenWednesdayDay(year)}, ${year}`;
}
