// app/for-dispensaries/[slug]/market-report/page.tsx: the paid product, as a
// free sample: one store against every store within 15 miles. Three letter
// pages, built to print or save as PDF. noindex. The report itself is
// ../../MarketReportView.tsx (shared with the public sample-report page).
//
// Private: opens only from the store's signed link (?k=…[&e=…],
// lib/storeLink.ts); anything else gets LockedReport and no data.
import type { Metadata } from "next";
import { getRegionStores } from "../../../../lib/waysToBuy";
import { verifyStoreLink, firstParam } from "../../../../lib/storeLink";
import LockedReport from "../../LockedReport";
import MarketReportView, { nice } from "../../MarketReportView";

// Per request: the page depends on the link's signature.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const store = (await getRegionStores()).find((s) => s.slug === slug);
  return { title: store ? `Market report: ${nice(store)}` : "Market report", robots: { index: false, follow: false }, referrer: "same-origin" };
}

export default async function MarketReport({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const access = await verifyStoreLink(slug, firstParam(sp.k), firstParam(sp.e));
  if (access !== "ok") return <LockedReport slug={slug} result={access} />;
  return <MarketReportView slug={slug} />;
}
