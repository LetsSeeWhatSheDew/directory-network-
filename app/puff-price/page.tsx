// /puff-price: the Puff Price hub (Dec 29, 2026; Matthew: "All five today").
// Dec 29 late (Matthew: "there's nothing on that tab that's interactive - it's
// SIMPLY information/data transfer... that's not 'IT'"): the page opens with the
// tool itself (pick what it is, type the shelf price, get your Puff Price and how
// it compares nearby), then one quiet row of other ways, then "How it works":
// a real example, today's lowest Puff Price per size, where the number comes from.
// How the maths works stays on /out-the-door (brand.otd.href).
import type { Metadata } from "next";
import Link from "next/link";
import GuideShell from "../components/GuideShell";
import { OtdTag } from "../components/gold/Kit";
import { brand } from "../../lib/brand";
import { getCheapestBoard, REF_DEF, REF_UNITS, money, checkedLabel } from "../../lib/menuPrices";
import { getRegionStoreCount } from "../../lib/waysToBuy";
import { getGoodPriceTowns } from "../../lib/goodPriceTowns";
import GoodPriceTool from "../good-price/GoodPriceTool";
import { calculateOutTheDoor, findCityRates } from "../../lib/taxRates";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Puff Price: your cannabis total with tax in Central Illinois",
  description:
    "Your Puff Price is your total with Illinois and local cannabis tax, before you go. Shop by budget, check a shelf price, or compare Peoria, Springfield, Bloomington-Normal and Champaign stores.",
  alternates: { canonical: `${brand.url}/puff-price` },
};

const MORE: { id: string; label: string; href: string }[] = [
  { id: "onestop", label: "One stop for your whole list", href: "/one-stop" },
  { id: "find", label: "Find a product you already buy", href: "/find-product" },
  { id: "budget", label: "Shop by budget", href: "/budget#bb-h" },
  { id: "compare", label: "Compare every store", href: "/cheapest" },
  { id: "shelf", label: "Any product's tax (pre-rolls, concentrates, drinks)", href: "/illinois-cannabis-tax-calculator" },
];

export default async function PuffPricePage() {
  const [board, peoria, totalStores, towns] = await Promise.all([getCheapestBoard(), getCheapestBoard({ nearCity: "peoria" }), getRegionStoreCount(), getGoodPriceTowns()]);
  const lows = REF_UNITS.map((r) => ({ r, top: board.byRef[r][0] || null }));
  // "Puff Price in action" (Dec 29, 2026): one real item from today's menus,
  // shelf price and tax shown apart. Peoria's cheapest eighth, else the region's.
  const ex = peoria.byRef.eighth[0] || board.byRef.eighth[0] || REF_UNITS.map((r) => board.byRef[r][0]).find(Boolean) || null;
  // Dec 29 late (Matthew: "hard for me to believe that the Illinois AND Peoria tax on $18 is $4.77"):
  // show each tax line, and what the same shelf price costs as a cart and as gummies. Only when
  // the town's table rebuilds the menu's total to the cent (a store-level override would not).
  const exRates = ex ? findCityRates(ex.citySlug) : undefined;
  const exCalc = ex && exRates ? calculateOutTheDoor(ex.pretax, REF_DEF[ex.ref].taxTier, exRates) : null;
  const exSplit = ex && exRates && exCalc && Math.abs(exCalc.outTheDoor - ex.otd) < 0.011 ? {
    excise: exCalc.cannabisExcise,
    sales: exCalc.stateSalesTax + exCalc.localSalesTax,
    salesPct: (exRates.stateSalesTax + exRates.localSalesTax) * 100,
    local: exCalc.countyCannabisTax + exCalc.municipalCannabisTax,
    localPct: (exRates.countyCannabisRot + exRates.municipalCannabisRot) * 100,
    excisePct: Math.round((exCalc.cannabisExcise / ex.pretax) * 100),
    cart: REF_DEF[ex.ref].taxTier === "flower" ? calculateOutTheDoor(ex.pretax, "concentrate", exRates).outTheDoor : null,
    gummies: REF_DEF[ex.ref].taxTier === "flower" ? calculateOutTheDoor(ex.pretax, "edible", exRates).outTheDoor : null,
  } : null;
  const pct = (n: number) => `${Number(n.toFixed(2))}%`;
  return (
    <GuideShell
      spot="coins"
      eyebrow="Only on PuffPrice"
      title={`What's your ${brand.otd.name}?`}
      lede={<>Pick what it is and type the price on the shelf. We add the tax and show how it stacks up at the stores near you today. The counter always has the final word.</>}
      jsonLd={{
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Central Illinois", item: brand.url },
          { "@type": "ListItem", position: 2, name: brand.otd.name, item: `${brand.url}/puff-price` },
        ],
      }}
    >
      <GoodPriceTool towns={towns} />
      <nav className="pp-more" aria-label="Other ways to find your number">
        <span>Or:</span>
        {MORE.map((m) => (
          <Link key={m.id} href={m.href} data-track="puff_way" data-track-from={`hub-${m.id}`}>{m.label}</Link>
        ))}
      </nav>

      <h2 className="gp-h2">How it works</h2>

      {ex && (
        <section className="pp-demo" aria-labelledby="pp-demo-h">
          <div className="pp-demo-l">
            <div className="pp-demo-k">{brand.otd.name} in action</div>
            <div id="pp-demo-h" className="pp-demo-big">{money(ex.otd)}</div>
            <div className="pp-demo-what">A {brand.otd.name} in {ex.city}</div>
            <div className="pp-demo-item">
              {[ex.brand, ex.product].filter(Boolean).join(" ")} · {REF_DEF[ex.ref].label.toLowerCase()} · <Link href={`/dispensary/${ex.listingSlug}`}>{ex.storeName}</Link>
            </div>
          </div>
          <dl className="pp-demo-r">
            <div><dt>Shelf price</dt><dd>{money(ex.pretax)}</dd></div>
            {exSplit ? (
              <>
                <div><dt>Illinois cannabis tax ({exSplit.excisePct}%)</dt><dd>+{money(exSplit.excise)}</dd></div>
                <div><dt>Sales tax ({pct(exSplit.salesPct)})</dt><dd>+{money(exSplit.sales)}</dd></div>
                <div><dt>County + {ex.city} cannabis tax ({pct(exSplit.localPct)})</dt><dd>+{money(exSplit.local)}</dd></div>
              </>
            ) : (
              <div><dt>Illinois and {ex.city} tax</dt><dd>+{money(Math.round((ex.otd - ex.pretax) * 100) / 100)}</dd></div>
            )}
            <div className="tot"><dt>Your {brand.otd.name}</dt><dd>{money(ex.otd)}</dd></div>
          </dl>
          <p className="pp-demo-note">
            {exSplit?.cart != null && exSplit.gummies != null && (
              <>Flower at 35% THC or under gets Illinois&apos;s lowest cannabis tax. The same {money(ex.pretax)} shelf price in {ex.city} would be {money(exSplit.cart)} as a vape cart (25%) and {money(exSplit.gummies)} as gummies (20%). Each tax is figured on the shelf price.{" "}</>
            )}
            From {ex.storeName}&apos;s own menu, read {checkedLabel(ex.checkedAt)} Central. Prices change; the counter has the final word.
            {totalStores > 0 && board.stores > 0 ? ` We can read ${board.stores} of the ${totalStores} Central Illinois stores' menus right now.` : ""}
          </p>
        </section>
      )}

      <h3 className="pp-h3">Today&apos;s lowest {brand.otd.name}s</h3>
      {board.stores ? (
        <ul className="pp-lows">
          {lows.map(({ r, top }) => (
            <li key={r}>
              <span className="pp-low-k">{REF_DEF[r].label}</span>
              {top ? (
                <>
                  <OtdTag value={money(top.otd)} note={`${money(top.pretax)} on the shelf`} />
                  <span className="pp-low-at">
                    {[top.brand, top.product].filter(Boolean).join(" ")} at <Link href={`/dispensary/${top.listingSlug}`}>{top.storeName}</Link>, {top.city}. Read {checkedLabel(top.checkedAt)} Central.
                  </span>
                </>
              ) : (
                <span className="pp-low-at">No store menu read in the last 36 hours.</span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="gp-p">No store menu was read in the last 36 hours. These fill in on the next morning&apos;s read.</p>
      )}
      <p className="gp-note">From {board.stores} stores&apos; own online menus, with each store&apos;s Illinois and local cannabis tax added.</p>

      <h3 className="pp-h3">Where the number comes from</h3>
      <p className="gp-p">
        A {brand.otd.name} is the shelf price plus Illinois cannabis tax (10%, 20% or 25%, by what it is), state and local sales
        tax, and the town&apos;s own cannabis tax. When a deal posts a price, we use it. When a deal is only &ldquo;% off&rdquo;, we
        show a total only if the store&apos;s own menu prices what it covers; otherwise you type the shelf price and we do the rest.
        We never guess. Medical card holders buying their medical supply at a store licensed for medical pay no cannabis taxes, only the lower sales tax on medicine (1% state, plus any local share; Illinois Revenue, since Sept 10, 2026). <Link href={brand.otd.href}>How the {brand.otd.name} works →</Link>
      </p>
      <style>{PP_CSS}</style>
    </GuideShell>
  );
}

const PP_CSS = `
.pp-more{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:baseline;margin:12px 2px 0;font-size:14.5px}
.pp-more span{color:var(--g-ink-2)}
.pp-more a{color:var(--g-forest);font-weight:700}
.pp-h3{font-size:1.15rem;margin:26px 0 8px;color:var(--g-ink)}
.pp-demo{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,300px);gap:14px 28px;align-items:center;margin-top:28px;padding:20px 22px;border-radius:18px;background:var(--g-forest);color:var(--g-cream)}
.pp-demo-k{font-size:11px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:var(--g-gold-hi)}
.pp-demo-big{font-size:clamp(44px,7vw,64px);font-weight:800;letter-spacing:-.03em;line-height:1;margin-top:6px;font-variant-numeric:tabular-nums}
.pp-demo-what{font-weight:700;margin-top:4px}
.pp-demo-item{font-size:14px;color:rgba(244,234,213,.82);margin-top:4px}
.pp-demo-item a{color:inherit}
.pp-demo-r{margin:0;display:grid;gap:6px}
.pp-demo-r div{display:flex;justify-content:space-between;gap:12px;font-variant-numeric:tabular-nums;font-size:15px;padding-bottom:6px;border-bottom:1px dashed rgba(217,172,79,.45)}
.pp-demo-r dt{color:rgba(244,234,213,.85)}
.pp-demo-r dd{margin:0;font-weight:700}
.pp-demo-r .tot{border-bottom:0;font-size:17px;color:var(--g-gold-hi)}
.pp-demo-note{grid-column:1/-1;margin:0;font-size:12.5px;color:rgba(244,234,213,.7)}
@media (max-width:760px){.pp-demo{grid-template-columns:1fr}}
.pp-lows{list-style:none;margin:12px 0 0;padding:0}
.pp-lows li{display:grid;grid-template-columns:150px auto minmax(0,1fr);gap:8px 14px;align-items:center;padding:12px 0;border-bottom:1px solid var(--g-line-ink)}
.pp-low-k{font-weight:700}
.pp-low-at{font-size:14px;color:var(--g-ink-2)}
@media (max-width:760px){.pp-lows li{grid-template-columns:1fr}}
`;
