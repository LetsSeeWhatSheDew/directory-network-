// app/one-stop/page.tsx — "One stop" (Matthew Dec 29, 2026: "Build it now", week 2's tool
// built early). Pick what you want; the one store near you with the lowest Puff Price for
// the whole list, tax in, then directions (a tap the store sees in its report).
import type { Metadata } from "next";
import GuideShell from "../components/GuideShell";
import OneStopTool from "./OneStopTool";
import { getOneStopTowns } from "../../lib/goodPriceTowns";
import { brand } from "../../lib/brand";

export const revalidate = 900;

export const metadata: Metadata = {
  title: "One stop: the cheapest store for your whole list, tax in",
  description:
    "Pick an eighth, a 1g cart, 100mg gummies or all three. PuffPrice finds the one store near you with the lowest Puff Price for the whole list, from each store's own menu, tax in. Free, no account.",
  alternates: { canonical: `${brand.url}/one-stop` },
};

export default async function OneStopPage() {
  const towns = await getOneStopTowns();
  return (
    <GuideShell
      spot="compass"
      eyebrow="New free tool"
      title="One stop"
      lede={<>Pick what you want. We find the one store near you with the lowest Puff Price for the whole list, tax in. Free, no account.</>}
      crumbs={[{ href: "/puff-price", label: brand.otd.name }]}
      jsonLd={{
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Central Illinois", item: brand.url },
          { "@type": "ListItem", position: 2, name: brand.otd.name, item: `${brand.url}/puff-price` },
          { "@type": "ListItem", position: 3, name: "One stop", item: `${brand.url}/one-stop` },
        ],
      }}
    >
      <OneStopTool towns={towns} />
      <h2 className="gp-h2">How it works</h2>
      <p className="gp-p">
        For each store whose menu we can read, we keep its cheapest eighth, 1g cart and 100mg gummies, with that store&apos;s town tax. Pick one, two
        or all three and we add up each store&apos;s cheapest for your list, within 15 miles of your town, and put the lowest total first. Brands
        differ from store to store, so this answers &ldquo;where is my whole list cheapest,&rdquo; not &ldquo;where is this exact product.&rdquo;
      </p>
      <p className="gp-note">Nothing you pick is saved; we only count that the tool was used. Nobody pays to rank. For adults 21 and over.</p>
    </GuideShell>
  );
}
