// /budget — "I've got $40. What does it buy?" Puff Prices (tax in) from
// each store's own online menu (lib/menuPrices.ts), worked out per budget.
import type { Metadata } from "next";
import GuideShell from "../components/GuideShell";
import { brand } from "../../lib/brand";
import { getCheapestBoard, REF_UNITS, RUNG_LABEL } from "../../lib/menuPrices";
import Link from "next/link";
import { cityCenter, milesBetween } from "../../lib/cityProfiles";
import { getRegionStoreCount } from "../../lib/waysToBuy";
import BudgetBox from "./BudgetBox";
import { getAllActiveDeals } from "../../lib/home/goldData";
import { budgetList } from "../../lib/budgetList";

export const revalidate = 900;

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
  const [board, deals, totalStores] = await Promise.all([getCheapestBoard(), getAllActiveDeals(), getRegionStoreCount()]);
  // Dec 27, 2026: "Everything that fits" — every eighth, cart and gummy from the
  // menus plus deals that post a price, tax in, cheapest first.
  // Dec 29: one tool (BudgetBox) instead of two stacked answers; the older
  // BudgetTool is no longer on the page.
  const items = budgetList(board, deals);
  const cities = Array.from(new Set(items.map((i) => i.city))).sort();
  // Town-to-town miles, so a picked town shows its own and nearby stores first.
  const miles: Record<string, Record<string, number>> = {};
  for (const a of cities) {
    const ca = cityCenter(a);
    miles[a] = {};
    for (const b of cities) {
      const cb = cityCenter(b);
      if (ca && cb) miles[a][b] = Math.round(milesBetween(ca, cb) * 10) / 10;
    }
  }
  const hasData = REF_UNITS.some((r) => board.byRef[r].length > 0);
  return (
    <GuideShell
      spot="coins"
      crumbs={[{ href: "/puff-price", label: "Puff Price" }]}
      eyebrow="Puff Price · shop by budget"
      title="What does your budget buy today?"
      lede={
        <>
          Pick what you&apos;ve got and your town. We show what fits with tax in, from each store&apos;s own online menu
          and the deals that post a price. For adults 21 and over.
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
      <section id="bb-h" aria-label="Shop by budget">
        {hasData && items.length ? (
          <BudgetBox items={items} cities={cities} miles={miles} />
        ) : (
          <p className="bs-fine">We can&apos;t read store menus right now, so there are no prices to work with. Try <Link href="/deals/all">today&apos;s deals</Link> instead.</p>
        )}
        <p className="bs-fine">
          {RUNG_LABEL}, from each store&apos;s own menu, plus deals that post a price. Percent-off deals don&apos;t post a price, so they
          aren&apos;t here. {totalStores > 0 && board.stores > 0 ? `We can read ${board.stores} of the ${totalStores} Central Illinois stores' menus right now; a store we can't read isn't included. ` : "A store we can't read isn't included. "}
          From menus we only read sizes every store lists the same way (an eighth, a 1g cart, 100mg of gummies), so dabs, wax and pre-rolls from menus aren&apos;t here; a posted deal with its own price, like a pre-roll deal, still shows. Miles are between town centers. Compare every store on{" "}
          <Link href="/cheapest">Compare Puff Prices</Link>.
        </p>
      </section>
      <style>{BB_CSS}</style>
    </GuideShell>
  );
}

const BB_CSS = `
.bs{margin-top:6px}
.bs-ask{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px}
.bs-label{font-size:1.25rem;font-weight:600;color:var(--g-ink)}
.bs-amt{display:flex;align-items:center;border:2px solid var(--g-ink);border-radius:14px;background:#fffaf0;padding:0 12px;height:52px}
.bs-amt span{font-size:1.4rem;font-weight:700;color:var(--g-ink)}
.bs-amt input{width:90px;border:0;background:transparent;font-size:1.5rem;font-weight:700;color:var(--g-ink);padding:0 4px;outline:none}
.bs-chips{display:flex;flex-wrap:wrap;gap:8px}
.bs-chips button{min-height:44px;padding:0 16px;border-radius:999px;border:1px solid var(--g-line-ink,#c9bfa8);background:#fffaf0;color:var(--g-ink);font-weight:600;font-size:.95rem;cursor:pointer}
.bs-chips button.on{background:#10291c;color:#f4ead5;border-color:#10291c}
.bs-filters{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px;align-items:center}
.bs-filters select{min-height:44px;border-radius:12px;border:1px solid var(--g-line-ink,#c9bfa8);background:#fffaf0;padding:0 12px;font-size:.95rem;color:var(--g-ink)}
.bs-head{margin:30px 0 0}
.bs-head .g-eyebrow{color:var(--g-gold-ink,#7E6025)}
.bs-head h2{margin:4px 0 4px;font-size:clamp(30px,4.6vw,44px);line-height:1.02;color:var(--g-ink)}
.bs-head p{margin:0;color:var(--g-ink-2,#3F3C33);font-size:1rem}
.bs-most{margin-top:16px;padding:14px 16px;border-radius:14px;background:#10291c;color:#f4ead5}
.bs-most-k{display:block;font-size:.72rem;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:#D9AC4F;margin-bottom:6px}
.bs-most ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:6px 18px}
.bs-most li{display:flex;flex-direction:column}
.bs-most b{font-size:1.15rem;color:#F6DC8F}
.bs-most span{font-size:.82rem;color:rgba(244,234,213,.8)}
.bs-most-note{margin:8px 0 0;font-size:.76rem;color:rgba(244,234,213,.7)}
.bs-most em{font-style:normal;font-size:.82rem;font-weight:700;color:#F6DC8F}
.bs-sort{flex-wrap:wrap}
.bs-opthead{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 12px;margin:26px 0 8px}
.bs-h3{margin:0;font-size:1rem;font-weight:700;color:var(--g-ink)}
.bs-sort{display:flex;gap:6px}
.bs-sort button{min-height:36px;padding:0 12px;border:1px solid var(--g-line-ink,#c9bfa8);border-radius:999px;background:#fffaf0;color:var(--g-ink);font-weight:600;font-size:.85rem;cursor:pointer}
.bs-sort button.on{background:#10291c;color:#f4ead5}
.bs-where{margin-top:22px;padding:16px;border-radius:14px;border:1px solid #D9AC4F;background:#fff8e6;display:flex;flex-direction:column;gap:10px}
.bs-where b{font-size:1.1rem;color:var(--g-ink)}
.bs-where span{font-size:.85rem;color:var(--pp-muted)}
.bs-where .bs-chips button{min-height:40px}
.bs-where .bs-any{background:transparent;border-style:dashed}
.bs-list{list-style:none;padding:0;margin:0;display:grid;gap:10px}
.bs-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px 16px;align-items:center;padding:14px 16px;border:1px solid var(--pp-border);border-radius:16px;background:#fffdf6;color:inherit;text-decoration:none}
.bs-row:hover{border-color:#D9AC4F}
.bs-main{display:flex;flex-direction:column;gap:3px;min-width:0}
.bs-kind{align-self:flex-start;font-size:.66rem;font-weight:800;letter-spacing:.14em;text-transform:uppercase;padding:2px 7px;border-radius:999px;background:#efe6cf;color:#5f5a50}
.bs-kind.deal{background:#10291c;color:#F6DC8F}
.bs-prod{font-weight:700;font-size:1.02rem;color:var(--g-ink);overflow-wrap:anywhere}
.bs-order{margin:6px 0 0 16px}
.bs-note{font-size:.76rem;color:#7A5214}
.bs-sub{font-size:.84rem;color:var(--pp-muted)}
.bs-price{display:flex;flex-direction:column;align-items:flex-end;text-align:right;font-variant-numeric:tabular-nums;line-height:1.15}
.bs-price b{font-size:1.6rem;font-weight:800;letter-spacing:-.02em;color:var(--g-ink)}
.bs-price > span{font-size:.76rem;color:var(--pp-muted)}
.bs-price .g-otdtag{margin-bottom:3px}.bs-price .g-otdtag-v b{font-size:1.3rem}
.bs-price em{font-style:normal;font-size:.84rem;font-weight:700;color:#1E3A2B;margin-top:3px}
.bs-all{margin-top:12px;min-height:44px;padding:0 18px;border-radius:999px;border:1px solid #10291c;background:transparent;color:#10291c;font-weight:700;cursor:pointer}
.bs-far{margin-top:22px}
.bs-far summary{cursor:pointer;font-weight:700;color:var(--g-ink);padding:8px 0}
.bs-far .bs-list{margin-top:8px}
.bs-fine{font-size:.85rem;color:var(--pp-muted);margin-top:18px}
@media(max-width:600px){.bs-row{grid-template-columns:minmax(0,1fr) auto}.bs-price b{font-size:1.35rem}}
`;
