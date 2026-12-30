// /puff-price: the Puff Price hub (Dec 29, 2026; Matthew: "All five today").
// Four ways to find your number (the 4th, /good-price, added Dec 29, 2026):
//   shop by budget (/budget), check a shelf price (the tax calculator),
//   compare Puff Prices (/cheapest). Plus today's lowest Puff Price for each
//   size from the stores' own menus, so the page shows real numbers, not a pitch.
// How the maths works stays on /out-the-door (brand.otd.href).
import type { Metadata } from "next";
import Link from "next/link";
import GuideShell from "../components/GuideShell";
import { OtdTag } from "../components/gold/Kit";
import { brand } from "../../lib/brand";
import { getCheapestBoard, REF_DEF, REF_UNITS, money, checkedLabel } from "../../lib/menuPrices";
import { getRegionStoreCount } from "../../lib/waysToBuy";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Puff Price: what you'll actually pay for cannabis in Central Illinois, tax in",
  description:
    "Your Puff Price is your total with Illinois and local cannabis tax, before you go. Shop by budget, check a shelf price, or compare Peoria, Springfield, Bloomington-Normal and Champaign stores.",
  alternates: { canonical: `${brand.url}/puff-price` },
};

const WAYS: { n: string; id: string; h: string; ask: string; body: string; href: string; cta: string }[] = [
  { n: "1", id: "budget", h: "Shop by budget", ask: "I've got $40. What can I get?", body: "Every eighth, 1g cart and 100mg gummy we read on the stores' own menus, plus deals that post a price, that fit your number with tax in. Cheapest first.", href: "/budget#bb-h", cta: "Shop by budget" },
  { n: "2", id: "shelf", h: "Check a shelf price", ask: "The tag says $25. What will I pay?", body: "Type the price on the shelf, pick what it is, and see your total in your town, tax in.", href: "/illinois-cannabis-tax-calculator", cta: "Check a shelf price" },
  { n: "3", id: "compare", h: `Compare ${brand.otd.name}s`, ask: "Which store is really cheaper?", body: "The cheapest eighth, cart and gummies at every store near you, side by side, ordered by what you pay, not what the shelf says.", href: "/cheapest", cta: `Compare ${brand.otd.name}s` },
  { n: "4", id: "good", h: "Is this a good price?", ask: "Should I grab it, or is it cheaper down the road?", body: "Type the shelf price of an eighth, cart or gummies. See your total and how many stores near you list one for less today.", href: "/good-price", cta: "Check a price" },
];

export default async function PuffPricePage() {
  const [board, peoria, totalStores] = await Promise.all([getCheapestBoard(), getCheapestBoard({ nearCity: "peoria" }), getRegionStoreCount()]);
  const lows = REF_UNITS.map((r) => ({ r, top: board.byRef[r][0] || null }));
  // "Puff Price in action" (Dec 29, 2026): one real item from today's menus,
  // shelf price and tax shown apart. Peoria's cheapest eighth, else the region's.
  const ex = peoria.byRef.eighth[0] || board.byRef.eighth[0] || REF_UNITS.map((r) => board.byRef[r][0]).find(Boolean) || null;
  return (
    <GuideShell
      spot="coins"
      eyebrow="Only on PuffPrice"
      title={`Know your ${brand.otd.name}.`}
      lede={<>{brand.otd.promise} No mental math. The counter always has the final word.</>}
      jsonLd={{
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Central Illinois", item: brand.url },
          { "@type": "ListItem", position: 2, name: brand.otd.name, item: `${brand.url}/puff-price` },
        ],
      }}
    >
      <h2 className="gp-h2">Four ways to find your number</h2>
      <div className="pp-ways">
        {WAYS.map((w) => (
          <Link key={w.n} href={w.href} className="pp-way" data-track="puff_way" data-track-from={`hub-${w.id}`}>
            <span className="pp-n">{w.n}</span>
            <b>{w.h}</b>
            <em>&ldquo;{w.ask}&rdquo;</em>
            <span>{w.body}</span>
            <span className="pp-cta">{w.cta} →</span>
          </Link>
        ))}
      </div>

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
            <div><dt>Illinois and {ex.city} tax</dt><dd>+{money(Math.round((ex.otd - ex.pretax) * 100) / 100)}</dd></div>
            <div className="tot"><dt>Your {brand.otd.name}</dt><dd>{money(ex.otd)}</dd></div>
          </dl>
          <p className="pp-demo-note">
            From {ex.storeName}&apos;s own menu, read {checkedLabel(ex.checkedAt)} Central. Prices change; the counter has the final word.
            {totalStores > 0 && board.stores > 0 ? ` We can read ${board.stores} of the ${totalStores} Central Illinois stores' menus right now.` : ""}
          </p>
        </section>
      )}

      <h2 className="gp-h2">Today&apos;s lowest {brand.otd.name}s</h2>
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

      <h2 className="gp-h2">Where the number comes from</h2>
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
.pp-ways{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-top:12px}
.pp-way{display:flex;flex-direction:column;gap:6px;padding:18px;border:1px solid var(--g-line-ink);border-radius:16px;background:var(--g-cream);color:var(--g-ink);text-decoration:none}
.pp-way:hover{border-color:var(--g-gold)}
.pp-n{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:50%;background:var(--g-forest);color:var(--g-gold-hi);font-weight:800}
.pp-way b{font-size:19px}
.pp-way em{font-style:normal;font-weight:600;color:var(--g-ink-2)}
.pp-way span{font-size:14.5px;line-height:1.45;color:var(--g-ink-2)}
.pp-way .pp-cta{margin-top:auto;padding-top:6px;font-weight:700;color:var(--g-forest)}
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
@media (max-width:760px){.pp-ways{grid-template-columns:1fr}.pp-lows li{grid-template-columns:1fr}}
`;
