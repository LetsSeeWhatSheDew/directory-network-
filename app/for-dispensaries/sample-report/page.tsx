// app/for-dispensaries/sample-report/page.tsx: the public sample of the
// market report (Dec 29, 2026). One real Peoria-area store's real report
// with every store name hidden, so a manager can see what they'd get before
// claiming. Which store: the Peoria-area store in the most of today's shelf
// price lists (ties: the first in the list), so the sample has the fullest
// data. If the menu reader has nothing, the first Peoria store.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getRegionStores } from "../../../lib/waysToBuy";
import { getCheapestBoard, REF_UNITS } from "../../../lib/menuPrices";
import MarketReportView from "../MarketReportView";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Sample market report for dispensaries",
  description: "A real PuffPrice market report for one Central Illinois store, with store names hidden: deals, shelf prices out the door and price moves against the stores within 15 miles whose menus we read, plus example shopper counts.",
  alternates: { canonical: "/for-dispensaries/sample-report" },
};

export default async function SampleReport() {
  const [stores, board] = await Promise.all([getRegionStores(), getCheapestBoard({ nearCity: "peoria" })]);
  const inRegion = new Set(stores.map((s) => s.slug));
  const count = new Map<string, number>();
  for (const r of REF_UNITS) for (const x of board.byRef[r]) if (inRegion.has(x.listingSlug)) count.set(x.listingSlug, (count.get(x.listingSlug) ?? 0) + 1);
  const best = [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const slug = best ?? stores.find((s) => s.city.toLowerCase() === "peoria")?.slug;
  if (!slug) notFound();
  return <MarketReportView slug={slug} sample />;
}
