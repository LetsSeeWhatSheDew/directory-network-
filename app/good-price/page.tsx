// app/good-price/page.tsx — "Is this a good price?" Week 1's free tool
// (Matthew, Dec 29, 2026: half the next two weeks on the store test, half on
// one new free tool a week). Today's menu reads per town, compared in the browser.
import type { Metadata } from "next";
import GuideShell from "../components/GuideShell";
import GoodPriceTool from "./GoodPriceTool";
import { getGoodPriceTowns } from "../../lib/goodPriceTowns";
import { brand } from "../../lib/brand";

export const revalidate = 900;

export const metadata: Metadata = {
  title: "Is this a good price? Check an eighth, cart or gummies with tax",
  description:
    "Type the shelf price of an eighth, a 1g cart or 100mg gummies. PuffPrice adds Illinois and local tax and shows how it compares with every store menu we read near you today. Free, no account.",
  alternates: { canonical: `${brand.url}/good-price` },
};

export default async function GoodPricePage() {
  const towns = await getGoodPriceTowns();

  return (
    <GuideShell
      spot="coins"
      eyebrow="New free tool"
      title="Is this a good price?"
      lede={<>Type the shelf price. We add Illinois and local tax, then show how it compares with every store menu we read near you today. Free, no account.</>}
      crumbs={[{ href: "/puff-price", label: brand.otd.name }]}
      jsonLd={{
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Central Illinois", item: brand.url },
          { "@type": "ListItem", position: 2, name: brand.otd.name, item: `${brand.url}/puff-price` },
          { "@type": "ListItem", position: 3, name: "Is this a good price?", item: `${brand.url}/good-price` },
        ],
      }}
    >
      <GoodPriceTool towns={towns} />
      <h2 className="gp-h2">How it works</h2>
      <p className="gp-p">
        For each store whose menu we can read, we check its own online menu several times a day and keep its cheapest eighth, 1g cart and 100mg
        gummies, tax in for that store&apos;s town. Your price gets your town&apos;s tax, then we count how many stores within 15 miles list one for less. Brands differ, so
        this answers &ldquo;is there a cheaper one nearby,&rdquo; not &ldquo;is this exact product cheaper somewhere.&rdquo;
      </p>
      <p className="gp-note">The price you type stays on your phone; we only count that the tool was used. Nobody pays to rank. For adults 21 and over.</p>
    </GuideShell>
  );
}
