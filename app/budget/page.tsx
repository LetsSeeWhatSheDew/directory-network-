// /budget — "I've got $40. What does it buy?" Out-the-door menu prices from
// each store's own online menu (lib/menuPrices.ts), worked out per budget.
import type { Metadata } from "next";
import GuideShell from "../components/GuideShell";
import { brand } from "../../lib/brand";
import { getCheapestBoard, REF_UNITS, RUNG_LABEL } from "../../lib/menuPrices";
import BudgetTool from "./BudgetTool";

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const board = await getCheapestBoard();
  const hasData = REF_UNITS.some((r) => board.byRef[r].length > 0);
  return {
    title: "What Does $40 Buy at a Central Illinois Dispensary? (Tax Included)",
    description:
      "Type your budget and see the most it buys today: eighths, 1g carts or 100mg gummies, at the cheapest Peoria, Springfield, Bloomington-Normal or Champaign store, tax included.",
    alternates: { canonical: `${brand.url}/budget` },
    ...(hasData ? {} : { robots: { index: false, follow: true } }),
  };
}

export default async function BudgetPage() {
  const board = await getCheapestBoard();
  const towns = Array.from(
    new Map(REF_UNITS.flatMap((r) => board.byRef[r]).map((i) => [i.citySlug, i.city])).entries(),
  ).sort((a, b) => a[1].localeCompare(b[1]));
  return (
    <GuideShell
      crumbs={[{ href: "/cheapest", label: "Cheapest today" }]}
      eyebrow="Menu prices · tax included"
      title="What does your budget buy today?"
      lede={
        <>
          Type what you&apos;ve got. We work out the most it buys at the cheapest store, out the door, from each store&apos;s own
          online menu. For adults 21 and over.
        </>
      }
      jsonLd={{
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Central Illinois", item: brand.url },
          { "@type": "ListItem", position: 2, name: "Budget", item: `${brand.url}/budget` },
        ],
      }}
    >
      <BudgetTool board={board} towns={towns} rung={RUNG_LABEL} />
    </GuideShell>
  );
}
