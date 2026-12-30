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
import { getCheapestBoard, REF_UNITS, type CheapestItem } from "../lib/menuPrices";
import { briefPriceLines } from "../lib/mondayBriefing";
import { cityCenter, milesBetween } from "../lib/cityProfiles";
import { storeReportUrl } from "../lib/storeLink";
import { getStoreActivity, getMovesAndWeek, moveLine } from "../lib/storeIntel";
import { getRegionStores } from "../lib/waysToBuy";
import { watchlistFor, watchBlock, watchBlockLines, centralDay, STORE_WATCHLISTS } from "../lib/storeWatchlist";
import { getWatchObs } from "../lib/storeWatchData";

const RADIUS = 15; // miles, same as the market report
const outDir = process.argv[2] || "out";
// Dec 30, 2026: every store with a saved watchlist (a Market Watch customer) gets its
// draft too, so adding a customer never needs a workflow-file edit.
const given = (process.env.STORES || process.argv.slice(3).join(" ")).split(/\s+/).filter(Boolean);
const slugs = [...new Set([...given, ...STORE_WATCHLISTS.map((w) => w.slug)])];
if (!slugs.length) { console.error("No stores given (STORES env or args)."); process.exit(1); }

const today = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "America/Chicago" });

async function main() {
  const [board, region] = await Promise.all([getCheapestBoard(), getRegionStores()]);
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
    const brief = briefPriceLines(board, slug, near, (i) => i.storeName);
    const lines = brief.lines.map((l) => `- ${l}`);
    const facts = brief.facts;
    if (!lines.length) {
      out.push("", `---`, ``, `## ${mine.storeName} (${slug})`, ``, `Not enough nearby prices to compare this week. Skip it.`);
      continue;
    }
    const link = process.env.STORE_LINK_SECRET ? await storeReportUrl(slug) : null;
    // Dec 28, 2026: what moved near them this week, and their own shoppers on PuffPrice.
    const [{ moves, week }, activity] = await Promise.all([getMovesAndWeek(slug, mine.city), getStoreActivity(slug)]);
    // Dec 30, 2026: Market Watch's watchlist, the stores this customer picked
    // (lib/storeWatchlist.ts), in its own order, each by name.
    const watched = watchlistFor(slug);
    const blocks = await Promise.all(
      watched.map(async (w) => {
        const st = region.find((r) => r.slug === w);
        const item = all.find((i) => i.listingSlug === w);
        const name = st ? `${st.name} (${st.city})` : item ? `${item.storeName} (${item.city})` : w;
        return watchBlock({ slug: w, name, items: all, weekItems: week, obs: await getWatchObs(w), today: centralDay() });
      }),
    );
    const watchLines = blocks.length ? [``, `**Your watched stores**`, ...blocks.flatMap((b) => [``, ...watchBlockLines(b)])] : [];
    const moveLines = (moves ?? []).slice(0, 3).map((m) => `- ${m.undercut ? "Under you: " : ""}${moveLine(m)}`);
    const act = activity?.last30;
    // GPT-1 (Dec 30): its own short section, and say what the counts are.
    // GPT-2 (Dec 30): each kind of tap by its own count; a phone tap isn't a call.
    const tapParts = (a: NonNullable<typeof act>) =>
      (
        [
          [a.orders, "to open your online menu"],
          [a.directions, "for directions"],
          [a.calls, "on your phone number"],
          [a.website, "to your website"],
          [a.taps - a.orders - a.directions - a.calls - a.website, "to open one of your deals on PuffPrice"],
        ] as [number, string][]
      )
        .filter(([n]) => n > 0)
        .map(([n, w]) => `${n} ${w}`)
        .join(", ");
    const actLines =
      act && act.browsers > 0
        ? [
            `**Your PuffPrice activity, last 30 days**`,
            `${act.browsers} browser${act.browsers === 1 ? "" : "s"} viewed ${mine.storeName}'s PuffPrice page or its deals.`,
            `${act.taps} tap${act.taps === 1 ? "" : "s"}: ${tapParts(act)}.`,
            `These count taps on PuffPrice, not completed calls, store visits or sales.`,
          ]
        : [];
    out.push(
      "",
      `---`,
      ``,
      `## ${mine.storeName} (${slug})`,
      ``,
      // GPT-1 (Dec 30): their own position first, then what changed, then the
      // stores they watch; a subject that's the same plain line every Monday.
      `**Subject:** Monday price check: ${mine.storeName} | ${today}`,
      ``,
      `Hi [name],`,
      ``,
      `**Your price position this week** (among the stores within ${RADIUS} miles whose menus we read that list that size, out the door with tax)`,
      ``,
      ...lines,
      ...(moveLines.length ? [``, `**What changed nearby since last Monday**`, ...moveLines] : []),
      ...watchLines,
      ...(actLines.length ? [``, ...actLines] : []),
      ``,
      `Full report: ${link ?? "[paste this store's link from puffprice.com/admin/store-links]"}`,
      ``,
      `Prices come from each store's latest good read of its own online menu in the last 36 hours (the stores you watch show their read times). Which is most useful at the top next Monday: your price position, the changes nearby, or the stores you watch? And tell me if anything looks off.`,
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
