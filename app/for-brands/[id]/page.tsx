// app/for-brands/[id]/page.tsx: a brand's shelf report from its private link
// (signed like store links, under "brand:<id>"; lib/brandShelf.ts makes them
// on /admin/brands). Without a good link: a short note, no data.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getShelf } from "../../../lib/brandShelf";
import { buildBrandReport } from "../../../lib/brandReport";
import { getRegionStores } from "../../../lib/waysToBuy";
import { verifyStoreLink, firstParam } from "../../../lib/storeLink";
import BrandReportView from "../BrandReportView";

export const metadata: Metadata = { title: "Brand shelf report", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function BrandReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const brandId = decodeURIComponent(id);
  const access = await verifyStoreLink(`brand:${brandId}`, firstParam(sp.k), firstParam(sp.e));
  if (access !== "ok") {
    return (
      <main style={{ maxWidth: 640, margin: "0 auto", padding: "64px 24px", fontFamily: "var(--font-body)" }}>
        <h1 style={{ fontSize: "1.6rem", margin: "0 0 10px" }}>{access === "expired" ? "This link has expired" : "This report opens from a private link"}</h1>
        <p style={{ lineHeight: 1.6 }}>
          A brand shelf report shows one brand&apos;s products and shelf prices across the Central Illinois store menus we read. Each brand
          gets its own private link. {access === "expired" ? "Ask PuffPrice for a new one." : "Ask PuffPrice for yours."}
        </p>
        <p><Link href="/about">About PuffPrice</Link></p>
      </main>
    );
  }
  const [shelf, stores] = await Promise.all([getShelf(), getRegionStores()]);
  const r = buildBrandReport(shelf.rows, shelf.stores, brandId);
  if (!r) notFound();
  return <BrandReportView r={r} totalStores={stores.length || 26} made={new Date().toISOString()} />;
}
