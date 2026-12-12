// lib/events.ts — the dispensary sale days PuffPrice tracks.
//
// One place for the date, the hub path and the words each hub uses, so the
// Green Wednesday, 4/20, 7/10 and New Year's pages, the /sale-days hub, the "email me that morning" watch
// (lib/dealWatch.ts, alert_type 'event_watch') and the daily sender
// (lib/watchRuns.ts) all agree. Dates are Central Time calendar days.
//
// Pure data + date helpers only: safe to import from client components.

export type SaleEvent = {
  /** Stable id stored on the watch row as 'event:<id>'. Includes the year. */
  id: string;
  /** Hub page path. */
  path: string;
  /** "Green Wednesday" */
  name: string;
  /** YYYY-MM-DD, Central Time. */
  date: string;
  /** "Wednesday, November 25, 2026" */
  dateLabel: string;
  /** One or two plain sentences: what the day is. */
  what: string;
  /** Deal titles that mention the day (used for "announced early"). */
  match: RegExp;
};

export const SALE_EVENTS: SaleEvent[] = [
  {
    id: "green-wednesday-2026",
    path: "/green-wednesday",
    name: "Green Wednesday",
    date: "2026-11-25",
    dateLabel: "Wednesday, November 25, 2026",
    what: "The day before Thanksgiving. It has become one of the busiest dispensary days of the year, and a lot of stores save their biggest fall sales for it.",
    match: /green\s*wednesday|thanksgiving|black\s*friday|turkey/i,
  },
  {
    id: "420-2027",
    path: "/420",
    name: "4/20",
    date: "2027-04-20",
    dateLabel: "Tuesday, April 20, 2027",
    what: "April 20, the biggest sale day on the cannabis calendar. Many stores run their deepest discounts of the spring, and some announce them ahead of time.",
    match: /\b4\s*\/\s*20\b|\b4-20\b|\b420\b/i,
  },
  {
    id: "710-2027",
    path: "/710",
    name: "7/10",
    date: "2027-07-10",
    dateLabel: "Saturday, July 10, 2027",
    what: "July 10. Flip 710 upside down and it reads OIL, so it's the day stores discount concentrates, vape carts and other extracts.",
    match: /\b7\s*\/\s*10\b|\b7-10\b|\b710\b/i,
  },
  {
    id: "new-years-2027",
    path: "/new-years",
    name: "New Year's",
    date: "2027-01-01",
    dateLabel: "Friday, January 1, 2027",
    what: "New Year's Day. Some stores run sales from New Year's Eve into the 1st; others close or keep short hours on the 1st, so check a store's hours before you drive.",
    match: /new\s*year|\bnye\b/i,
  },
];

export function eventById(id: string | null | undefined): SaleEvent | null {
  return SALE_EVENTS.find((e) => e.id === id) || null;
}

export function eventByPath(path: string): SaleEvent | null {
  return SALE_EVENTS.find((e) => e.path === path) || null;
}

/** Today's date in Central Time, YYYY-MM-DD. */
export function ctToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Whole days from today (Central Time) to the event. 0 = today, negative = past. */
export function daysUntil(ev: Pick<SaleEvent, "date">, now: Date = new Date()): number {
  const today = Date.parse(`${ctToday(now)}T00:00:00Z`);
  const day = Date.parse(`${ev.date}T00:00:00Z`);
  return Math.round((day - today) / 86_400_000);
}

/** Events happening today (Central Time). */
export function eventsOn(day: string): SaleEvent[] {
  return SALE_EVENTS.filter((e) => e.date === day);
}

/** Where a sale day stands today (Central Time). `hold` keeps a just-passed
 *  day "on" for that many days after (Green Wednesday runs through Black
 *  Friday weekend). */
export type EventPhase = "upcoming" | "today" | "after" | "past";

export function eventPhase(ev: Pick<SaleEvent, "date">, now: Date = new Date(), hold = 0): EventPhase {
  const n = daysUntil(ev, now);
  if (n > 0) return "upcoming";
  if (n === 0) return "today";
  return -n <= hold ? "after" : "past";
}

/** Green Wednesday: the day before Thanksgiving (the fourth Thursday of November). */
export function greenWednesdayOf(year: number): string {
  const nov1 = new Date(Date.UTC(year, 10, 1)).getUTCDay(); // 0 = Sunday
  const firstThu = 1 + ((4 - nov1 + 7) % 7);
  const wed = firstThu + 21 - 1;
  return `${year}-11-${String(wed).padStart(2, "0")}`;
}

/** "2027-11-24" -> "Wednesday, November 24, 2027" (a calendar day, no time zone shift). */
export function dateLabelOf(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/** The next time this sale day comes around after its listed date: Green
 *  Wednesday moves with Thanksgiving, the others keep their month and day. */
export function nextOccurrence(ev: Pick<SaleEvent, "id" | "date">): string {
  const y = Number(ev.date.slice(0, 4)) + 1;
  return ev.id.startsWith("green-wednesday") ? greenWednesdayOf(y) : `${y}${ev.date.slice(4)}`;
}

/** Sale days in calendar order from today: upcoming and today first (soonest
 *  first), then the ones already past (most recent first). */
export function saleDaysByDate(now: Date = new Date()): { ev: SaleEvent; phase: EventPhase; days: number }[] {
  const rows = SALE_EVENTS.map((ev) => ({ ev, phase: eventPhase(ev, now), days: daysUntil(ev, now) }));
  const live = rows.filter((r) => r.days >= 0).sort((a, b) => a.days - b.days);
  const gone = rows.filter((r) => r.days < 0).sort((a, b) => b.days - a.days);
  return [...live, ...gone];
}
