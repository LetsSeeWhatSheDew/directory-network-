// /cheapest — cheapest eighth, 1g cart and 100mg gummies in Central Illinois
// today, lowest out-the-door price per store from each store's own menu.
import type { Metadata } from "next";
import { brand } from "../../lib/brand";
import { getCheapestBoard, REF_UNITS } from "../../lib/menuPrices";
import { getBoardComparisons } from "../../lib/menuHistory";
import { getBoardBundles } from "../../lib/boardBundlesData";
import { getRegionStoreCount, getRegionStoreCountsByCity } from "../../lib/waysToBuy";
import CheapestView, { faqsFor } from "./CheapestView";

export const revalidate = 900;

export async function generateMetadata(): Promise<Metadata> {
  const board = await getCheapestBoard();
  const hasData = REF_UNITS.some((r) => board.byRef[r].length > 0);
  // Don't promise prices the page can't show (e.g. the menu read failed).
  if (!hasData) {
    return {
      title: "Menu Prices in Central Illinois",
      description: "Puff Prices (shelf price plus tax) from Central Illinois dispensaries' own menus, when we can read them.",
      alternates: { canonical: `${brand.url}/cheapest` },
      robots: { index: false, follow: true },
    };
  }
  return {
    title: "Cheapest Eighth, Cart and Gummies in Central Illinois Today (Tax Included)",
    description:
      "The lowest price each Peoria, Springfield, Bloomington-Normal and Champaign-Urbana dispensary lists today for an eighth, a 1g vape cart and 100mg of gummies, read from the store's own menu, with tax added.",
    alternates: { canonical: `${brand.url}/cheapest` },
  };
}

export default async function CheapestPage() {
  const board = await getCheapestBoard();
  const [usual, stores, storesByTown, bundles] = await Promise.all([
    getBoardComparisons(board).catch(() => ({})),
    getRegionStoreCount(),
    getRegionStoreCountsByCity(),
    getBoardBundles(board).catch(() => ({})),
  ]);
  const where = "in Central Illinois";
  const faqs = faqsFor(board, where);
  const url = `${brand.url}/cheapest`;
  const hasData = REF_UNITS.some((r) => board.byRef[r].length > 0);
  const jsonLd = [
    ...(hasData
      ? [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }]
      : []),
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Central Illinois", item: brand.url },
        { "@type": "ListItem", position: 2, name: "Cheapest today", item: url },
      ],
    },
  ];
  return (
    <CheapestView
      board={board}
      title="Cheapest eighth, cart and gummies in Central Illinois today"
      where={where}
      cityLabel={null}
      currentCity={null}
      jsonLd={jsonLd}
      usual={usual}
      bundles={bundles}
      totalStores={stores}
      storesByTown={storesByTown}
      eyebrow="Menu prices · tax included"
    />
  );
}
