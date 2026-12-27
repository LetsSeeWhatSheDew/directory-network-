// /budget — "I've got $40. What does it buy?" Out-the-door menu prices from
// each store's own online menu (lib/menuPrices.ts), worked out per budget.
import type { Metadata } from "next";
import GuideShell from "../components/GuideShell";
import { brand } from "../../lib/brand";
import { getCheapestBoard, REF_UNITS, RUNG_LABEL } from "../../lib/menuPrices";
import BudgetTool from "./BudgetTool";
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
  const [board, deals] = await Promise.all([getCheapestBoard(), getAllActiveDeals()]);
  // Dec 27, 2026: "Everything that fits" — every eighth, cart and gummy from the
  // menus plus deals that post a price, out the door, cheapest first.
  const items = budgetList(board, deals);
  const cities = Array.from(new Set(items.map((i) => i.city))).sort();
  const towns = Array.from(
    new Map(REF_UNITS.flatMap((r) => board.byRef[r]).map((i) => [i.citySlug, i.city])).entries(),
  ).sort((a, b) => a[1].localeCompare(b[1]));
  return (
    <GuideShell
      spot="coins"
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
      {items.length > 0 && (
        <section className="bb-sec" aria-labelledby="bb-h">
          <h2 id="bb-h" className="g-display" style={{ marginTop: 40 }}>Everything that fits, cheapest first</h2>
          <p className="bb-fine" style={{ marginTop: 4 }}>
            Every store&apos;s cheapest eighth, cart and gummies, plus deals that post a price, at or under your number with tax in.
            Percent-off deals don&apos;t post a price, so they aren&apos;t here.
          </p>
          <BudgetBox items={items} cities={cities} defaultCity={null} />
        </section>
      )}
      <style>{BB_CSS}</style>
    </GuideShell>
  );
}

const BB_CSS = `
.bb{margin-top:10px}
.bb-ask{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px}
.bb-label{font-size:1.25rem;font-weight:600;color:var(--g-ink)}
.bb-amt{display:flex;align-items:center;border:2px solid var(--g-ink);border-radius:14px;background:#fffaf0;padding:0 12px;height:52px}
.bb-amt span{font-size:1.4rem;font-weight:700;color:var(--g-ink)}
.bb-amt input{width:96px;border:0;background:transparent;font-size:1.5rem;font-weight:700;color:var(--g-ink);padding:0 4px;outline:none}
.bb-presets,.bb-types{display:flex;flex-wrap:wrap;gap:8px}
.bb-presets button,.bb-types button{min-height:44px;padding:0 16px;border-radius:999px;border:1px solid var(--g-line-ink,#c9bfa8);background:#fffaf0;color:var(--g-ink);font-weight:600;font-size:.95rem;cursor:pointer}
.bb-presets button.on,.bb-types button.on{background:#10291c;color:#f4ead5;border-color:#10291c}
.bb-filters{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px;align-items:center}
.bb-filters select{min-height:44px;border-radius:12px;border:1px solid var(--g-line-ink,#c9bfa8);background:#fffaf0;padding:0 12px;font-size:.95rem;color:var(--g-ink)}
.bb-count{margin:18px 0 8px;font-weight:600;color:var(--g-ink)}
.bb-list{list-style:none;padding:0;margin:0;border:1px solid var(--pp-border);border-radius:16px;overflow:hidden;background:#fffdf6}
.bb-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 14px;align-items:center;padding:12px 14px;border-top:1px solid var(--pp-border);color:inherit;text-decoration:none}
.bb-list li:first-child .bb-row{border-top:0}
.bb-row:hover{background:var(--pp-paper)}
.bb-main{display:flex;flex-direction:column;gap:2px;min-width:0}
.bb-prod{font-weight:600;color:var(--g-ink);overflow-wrap:anywhere}
.bb-sub{font-size:.8rem;color:var(--pp-muted)}
@media(max-width:600px){.bb-row{grid-template-columns:minmax(0,1fr)}}
.bb-more,.bb-fine{font-size:.85rem;color:var(--pp-muted);margin-top:10px}
`;
