// scripts/store-monday.ts: READ-ONLY. The Monday store email, drafted.
// For each store slug given, writes a short email Matthew sends by hand from
// his own address: where the store's out-the-door prices rank against every
// store within 15 miles this morning, and who is cheapest. Numbers come from
// the same menu reads as /cheapest and the market report (lib/menuPrices.ts).
// Sends nothing.
//   STORES="trinity-on-glen share-springfield" npx tsx scripts/store-monday.ts out
// With STORE_LINK_SECRET set, each email carries the store's private report
// link; without it, a note says to paste the link from /admin/store-links.
import { mkdirSync, writeFileSync } from "node:fs";
import { getCheapestBoard, REF_UNITS, REF_DEF, money, type CheapestItem } from "../lib/menuPrices";
import { cityCenter, milesBetween } from "../lib/cityProfiles";
import { storeReportUrl } from "../lib/storeLink";
import { getStoreActivity, getCompetitorMoves, moveLine } from "../lib/storeIntel";

const RADIUS = 15; // miles, same as the market report
const outDir = process.argv[2] || "out";
const slugs = (process.env.STORES || process.argv.slice(3).join(" ")).split(/\s+/).filter(Boolean);
if (!slugs.length) { console.error("No stores given (STORES env or args)."); process.exit(1); }

const today = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "America/Chicago" });
const ord = (n: number) => `#${n}`;

async function main() {
  const board = await getCheapestBoard();
  if (!board.stores) {
    console.error("No fresh menu prices: the menu reader has nothing from the last 36 hours. Don't send this week.");
    process.exit(1);
  }
  mkdirSync(outDir, { recursive: true });
  const all: CheapestItem[] = REF_UNITS.flatMap((r) => board.byRef[r]);
  const out: string[] = [
    `# Monday store emails · ${today}`,
    ``,
    `Menus read ${board.oldest?.slice(0, 16)} → ${board.newest?.slice(0, 16)} UTC, ${board.stores} stores. Copy each email into your own mail and send it. Check one number against the store's live menu before sending.`,
  ];

  for (const slug of slugs) {
    const mine = all.find((i) => i.listingSlug === slug);
    if (!mine) {
      out.push("", `---`, ``, `## ${slug}`, ``, `No fresh menu prices for this store this week. Skip it, or send just the link.`);
      continue;
    }
    const center = cityCenter(mine.citySlug);
    const near = (i: CheapestItem) => {
      const c = cityCenter(i.citySlug);
      return !!(center && c && milesBetween(center, c) <= RADIUS);
    };
    const lines: string[] = [];
    const facts: string[] = [];
    for (const ref of REF_UNITS) {
      const list = board.byRef[ref].filter(near).sort((a, b) => a.otd - b.otd);
      const me = list.find((i) => i.listingSlug === slug);
      if (!me || list.length < 2) continue;
      const cents = (n: number) => Math.round(n * 100);
      const rank = list.filter((i) => cents(i.otd) < cents(me.otd)).length + 1; // ties share a rank
      const low = list[0];
      const label = REF_DEF[ref].label;
      if (rank === 1) {
        const tied = list.filter((i) => i !== me && cents(i.otd) === cents(me.otd));
        const next = list.find((i) => cents(i.otd) > cents(me.otd));
        lines.push(
          tied.length
            ? `- ${label}: you're tied for cheapest of ${list.length} stores at ${money(me.otd)} out the door, with ${tied.map((t) => t.storeName).join(" and ")}.`
            : `- ${label}: you're the cheapest of ${list.length} stores, ${money(me.otd)} out the door.${next ? ` Next is ${next.storeName} at ${money(next.otd)}.` : ""}`
        );
        facts.push(`${label} ${tied.length ? "tied for cheapest" : "cheapest"}`);
      } else {
        lines.push(`- ${label}: you're ${ord(rank)} of ${list.length} at ${money(me.otd)}. Cheapest is ${low.storeName} at ${money(low.otd)}, ${money(me.otd - low.otd)} under you.`);
        facts.push(`${label} ${ord(rank)} of ${list.length}`);
      }
    }
    if (!lines.length) {
      out.push("", `---`, ``, `## ${mine.storeName} (${slug})`, ``, `Not enough nearby prices to compare this week. Skip it.`);
      continue;
    }
    const link = process.env.STORE_LINK_SECRET ? await storeReportUrl(slug) : null;
    // Dec 28, 2026: what moved near them this week, and their own shoppers on PuffPrice.
    const [moves, activity] = await Promise.all([getCompetitorMoves(slug, mine.city), getStoreActivity(slug)]);
    const moveLines = (moves ?? []).slice(0, 3).map((m) => `- ${m.undercut ? "Under you: " : ""}${moveLine(m)}`);
    const act = activity?.last30;
    const actLine = act && act.browsers > 0 ? `On PuffPrice in the last 30 days, ${act.browsers} shopper${act.browsers === 1 ? "" : "s"} looked at ${mine.storeName} or its deals, and ${act.taps} tapped to order on your menu, get directions, call or visit your site${act.orders > 0 ? ` (${act.orders} to order on your own menu)` : ""}.` : null;
    out.push(
      "",
      `---`,
      ``,
      `## ${mine.storeName} (${slug})`,
      ``,
      `**Subject:** Your prices vs. ${mine.city} this week (${today})`,
      ``,
      `Hi [name],`,
      ``,
      `Here's where ${mine.storeName} stood this morning against every store within ${RADIUS} miles, out the door with tax:`,
      ``,
      ...lines,
      ...(moveLines.length ? [``, `What changed near you since last Monday:`, ...moveLines] : []),
      ...(actLine ? [``, actLine] : []),
      ``,
      `Full page: ${link ?? "[paste this store's link from puffprice.com/admin/store-links]"}`,
      ``,
      `Prices come from each store's own online menu, read this morning. Tell me if anything looks off, and what you'd want on here that isn't.`,
      ``,
      `Matthew`,
      `[your phone]`,
      ``,
      `_Check before sending: ${facts.join(" · ")}. Menu read ${mine.checkedAt.slice(0, 16)} UTC._`
    );
  }
  writeFileSync(`${outDir}/store-emails.md`, out.join("\n") + "\n");
  console.log(out.join("\n"));
}

main().catch((e) => { console.error(e); process.exit(1); });
