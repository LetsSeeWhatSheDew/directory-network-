// app/find-product/page.tsx: "Find this product" (Dec 30, 2026; GPT-1's pick for
// the next free shopper tool, all four agreed). Search a product you already buy
// and see every store near you whose menu lists the same brand, name and size,
// lowest Puff Price first, each with a link to the store's own menu.
import type { Metadata } from "next";
import Link from "next/link";
import GuideShell from "../components/GuideShell";
import FindProductTool from "./FindProductTool";
import { getFinderData } from "../../lib/productFinderData";
import { brand } from "../../lib/brand";

export const revalidate = 900;

export const metadata: Metadata = {
  title: "Find this product: the same eighth, cart or gummies at every store near you",
  description:
    "Search a cannabis product you already buy and see which Central Illinois dispensaries list the same brand, name and size on their own menus, lowest Puff Price (tax in) first. Free, no account.",
  alternates: { canonical: `${brand.url}/find-product` },
};

export default async function FindProductPage() {
  const data = await getFinderData();
  return (
    <GuideShell
      spot="binoculars"
      eyebrow="New free tool"
      title="Find this product"
      lede={<>Already know what you like? Search it and see the stores near you whose online menus we read that list the same product, lowest Puff Price first. Free, no account.</>}
      crumbs={[{ href: "/puff-price", label: brand.otd.name }]}
      jsonLd={{
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Central Illinois", item: brand.url },
          { "@type": "ListItem", position: 2, name: brand.otd.name, item: `${brand.url}/puff-price` },
          { "@type": "ListItem", position: 3, name: "Find this product", item: `${brand.url}/find-product` },
        ],
      }}
    >
      <FindProductTool data={data} />
      <h2 className="gp-h2">How it works</h2>
      <p className="gp-p">
        We read each store&apos;s own online menu several times a day and keep its eighths, 1g carts and 100mg gummies. A product shows here when two
        or more of those menus list it: the same brand, name and size, going by the menus&apos; own product records. We don&apos;t check the
        maker&apos;s product codes, so look at the label at the counter. Each price is that store&apos;s lowest listing from its latest read in the
        last 36 hours, and the Puff Price adds that store&apos;s own town taxes, each figured on the shelf price.
      </p>
      <p className="gp-p">
        Carts whose menus show 35% THC or less are left out: Illinois sets their tax by adjusted THC, which a menu doesn&apos;t show. If a cart&apos;s
        menu lists no THC, its Puff Price uses the over-35% rate. Stores whose menus we can&apos;t read aren&apos;t here, and a menu listing isn&apos;t a promise it&apos;s on the shelf. The counter
        always has the final word. Want any brand at the lowest price instead? <Link href="/one-stop">One stop</Link> or{" "}
        <Link href="/cheapest">Compare Puff Prices</Link>.
      </p>
      <p className="gp-note">What you type stays in your browser (a link you choose to send includes your search); we only count that the tool was used. Nobody pays to rank. For adults 21 and over.</p>
    </GuideShell>
  );
}
