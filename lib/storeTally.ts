// lib/storeTally.ts: what a store's staff counted on the two-week tally sheet
// (/for-dispensaries/tally), shown in that store's market report beside, and
// apart from, the taps PuffPrice counts itself.
//
// Round 13 (Dec 29, 2026; GPT-1's pick for the store test, all four agreed):
// taps show interest; the tally shows who told staff they found the store through Puff Price
// because of Puff Price. Staff numbers are typed in by hand from the store's
// own sheet (no database table: a pilot of 3 to 5 stores), never estimated,
// and the report says they come from the store's staff, not from us.

export type StoreTally = {
  /** master_listings slug of the store. */
  slug: string;
  /** First and last day on the sheet, YYYY-MM-DD (Central time). */
  from: string;
  to: string;
  /** Customers the staff ticked as asked. */
  asked: number;
  /** Of those, how many said they found the store through Puff Price. */
  yes: number;
  /** When we typed it in from the sheet, YYYY-MM-DD. */
  enteredOn: string;
};

/** One line per tally period a store sends back. Empty until the first store does. */
export const STORE_TALLIES: StoreTally[] = [];

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function validTally(t: StoreTally): boolean {
  const whole = (n: number) => Number.isInteger(n) && n >= 0;
  return (
    !!t.slug &&
    DAY.test(t.from) && DAY.test(t.to) && DAY.test(t.enteredOn) &&
    t.from <= t.to &&
    whole(t.asked) && whole(t.yes) && t.yes <= t.asked
  );
}

/** The store's tallies, newest first; anything malformed is left out rather than shown wrong. */
export function talliesFor(slug: string, list: ReadonlyArray<StoreTally> = STORE_TALLIES): StoreTally[] {
  return list.filter((t) => t.slug === slug && validTally(t)).sort((a, b) => (a.to < b.to ? 1 : a.to > b.to ? -1 : 0));
}

const SHORT = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/Chicago" });

/** "Jan 4 to Jan 17: your staff asked 212 customers; 6 answered yes to “Did you find us through Puff Price?”"
 *  No percentage: a few yeses out of a couple hundred asked is a count, not a rate. */
export function tallyLine(t: StoreTally): string {
  const asked = `${t.asked} customer${t.asked === 1 ? "" : "s"}`;
  // GPT-2 round 14: say exactly what was recorded, the answer to one question, nothing more.
  const yes = `${t.yes === 0 ? "none" : t.yes} answered yes to “Did you find us through Puff Price?”`;
  return `${SHORT(t.from)} to ${SHORT(t.to)}: your staff asked ${asked}; ${yes}`;
}
