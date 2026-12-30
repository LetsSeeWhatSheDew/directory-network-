// lib/mondayBriefing.ts: the price lines of the Monday store briefing (Market
// Watch, $300), shared by scripts/store-monday.ts (the real email, drafted
// for Matthew to send) and the public sample report (Dec 29, 2026: GPT-1's
// review, "the sample doesn't show me a concrete Monday briefing"). Pure: the
// caller passes the menu board, which stores count as nearby, and how to
// name a store (real names in the email, "Store A" in the sample).
import { REF_UNITS, REF_DEF, money, type CheapestItem } from "./menuPrices";

type Board = { byRef: Record<(typeof REF_UNITS)[number], CheapestItem[]> };

const cents = (n: number) => Math.round(n * 100);
const ord = (n: number) => `#${n}`;

/** One line per size where this store and at least one nearby store were read:
 *  its rank (ties share a rank), the cheapest store and the gap. `facts` is
 *  the short check list Matthew reads before sending. */
export function briefPriceLines(
  board: Board,
  slug: string,
  isNear: (i: CheapestItem) => boolean,
  name: (i: CheapestItem) => string,
): { lines: string[]; facts: string[] } {
  const lines: string[] = [];
  const facts: string[] = [];
  for (const ref of REF_UNITS) {
    const list = board.byRef[ref].filter(isNear).sort((a, b) => a.otd - b.otd);
    const me = list.find((i) => i.listingSlug === slug);
    if (!me || list.length < 2) continue;
    const rank = list.filter((i) => cents(i.otd) < cents(me.otd)).length + 1;
    const low = list[0];
    const label = REF_DEF[ref].label;
    if (rank === 1) {
      const tied = list.filter((i) => i !== me && cents(i.otd) === cents(me.otd));
      const next = list.find((i) => cents(i.otd) > cents(me.otd));
      lines.push(
        tied.length
          ? `${label}: you're tied for cheapest of ${list.length} stores at ${money(me.otd)} out the door, with ${tied.map(name).join(" and ")}.`
          : `${label}: you're the cheapest of ${list.length} stores, ${money(me.otd)} out the door.${next ? ` Next is ${name(next)} at ${money(next.otd)}.` : ""}`,
      );
      facts.push(`${label} ${tied.length ? "tied for cheapest" : "cheapest"}`);
    } else {
      lines.push(`${label}: you're ${ord(rank)} of ${list.length} stores at ${money(me.otd)}. Cheapest is ${name(low)} at ${money(low.otd)}, ${money(me.otd - low.otd)} under you.`);
      facts.push(`${label} ${ord(rank)} of ${list.length}`);
    }
  }
  return { lines, facts };
}
