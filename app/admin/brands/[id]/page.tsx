// app/admin/brands/[id]/page.tsx: one brand's shelf report, for Matthew.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getShelf } from "../../../../lib/brandShelf";
import { buildBrandReport } from "../../../../lib/brandReport";
import { getRegionStores } from "../../../../lib/waysToBuy";
import BrandReportView from "../../../for-brands/BrandReportView";

export const metadata: Metadata = { title: "Admin · Brand report", robots: "noindex, nofollow" };
export const dynamic = "force-dynamic";

export default async function AdminBrandReport({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [shelf, stores] = await Promise.all([getShelf(), getRegionStores()]);
  const r = buildBrandReport(shelf.rows, shelf.stores, decodeURIComponent(id));
  if (!r) notFound();
  return <BrandReportView r={r} totalStores={stores.length || 26} made={new Date().toISOString()} admin />;
}
