// /price-check — the latest month of the Central Illinois Cannabis Price Check.
// Each month also has a permanent page at /price-check/<yyyy-mm>.
import type { Metadata } from "next";
import { brand } from "../../lib/brand";
import { latestPriceCheck } from "../../lib/priceCheckArchive";
import { priceCheckLead } from "../../lib/priceCheck";
import PriceCheckView from "./PriceCheckView";

const m = latestPriceCheck();

export const metadata: Metadata = {
  title: `Central Illinois Cannabis Prices Now (${m.label} Price Check)`,
  description: `${priceCheckLead(m)} Eighth, 1g cart and 100mg gummies, town by town, tax included, from each store's own menu.`,
  alternates: { canonical: `${brand.url}/price-check` },
};

export default function PriceCheckPage() {
  return <PriceCheckView m={m} path="/price-check" />;
}
