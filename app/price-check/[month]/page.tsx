// /price-check/<yyyy-mm> — one published month of the Price Check, frozen
// (lib/priceCheckArchive.ts). Only published months exist; anything else 404s.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { brand } from "../../../lib/brand";
import { PRICE_CHECKS, priceCheckByMonth } from "../../../lib/priceCheckArchive";
import { priceCheckLead } from "../../../lib/priceCheck";
import PriceCheckView from "../PriceCheckView";

export const dynamicParams = false;

export function generateStaticParams() {
  return PRICE_CHECKS.map((m) => ({ month: m.month }));
}

export async function generateMetadata({ params }: { params: Promise<{ month: string }> }): Promise<Metadata> {
  const m = priceCheckByMonth((await params).month);
  if (!m) return {};
  return {
    title: `Central Illinois Cannabis Price Check: ${m.label}`,
    description: `${priceCheckLead(m)} Eighth, 1g cart and 100mg gummies, town by town, tax included.`,
    alternates: { canonical: `${brand.url}/price-check/${m.month}` },
  };
}

export default async function PriceCheckMonthPage({ params }: { params: Promise<{ month: string }> }) {
  const m = priceCheckByMonth((await params).month);
  if (!m) notFound();
  return <PriceCheckView m={m} path={`/price-check/${m.month}`} />;
}
