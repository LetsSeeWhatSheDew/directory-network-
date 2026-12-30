// The Central Illinois Cannabis Price Check: one frozen month (lib/priceCheckArchive.ts)
// built from each store's own online menu (lib/priceCheck.ts buildPriceCheck,
// the same numbers as /cheapest#by-town on the day it was read). Written to be
// quoted: a lead with the headline numbers, the town table, the cheapest store
// per item, the method in plain words, and who to call.
import Link from "next/link";
import GuideShell from "../components/GuideShell";
import { brand } from "../../lib/brand";
import { REF_UNITS, REF_DEF, money, type RefUnit } from "../../lib/menuPrices";
import { townSpread, cityOfStore, priceCheckLead, readWindow, type PriceCheckMonth, type PriceCheckRow, type PriceCell } from "../../lib/priceCheck";
import { PRICE_CHECKS } from "../../lib/priceCheckArchive";

const SHORT: Record<RefUnit, string> = { eighth: "Eighth", cart_1g: "1g cart", gummies_100mg: "100mg gummies" };

const CSS = `
.pc-cards{display:grid;grid-template-columns:1fr;gap:10px;margin:18px 0 6px}
@media(min-width:700px){.pc-cards{grid-template-columns:repeat(3,1fr)}}
.pc-card{display:grid;gap:2px;padding:16px 18px;border-radius:18px;background:#10291C;color:#F4EAD5}
.pc-card-l{font-size:.72rem;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#D9AC4F}
.pc-card b{font-family:var(--font-gold-display),Georgia,serif;font-size:2.6rem;line-height:1;color:#F6DC8F;margin:4px 0}
.pc-card span{font-size:.86rem;color:rgba(244,234,213,.85);line-height:1.4}
.pc-read{font-size:.88rem;color:var(--pp-body);line-height:1.5;margin:10px 0 0;max-width:66ch}
.pc-towns{overflow-x:auto;margin:6px 0 8px;-webkit-overflow-scrolling:touch}
.pc-towns table{border-collapse:collapse;width:100%;font-size:.92rem;font-variant-numeric:tabular-nums}
.pc-towns th,.pc-towns td{padding:9px 8px;border-bottom:1px solid var(--pp-border);text-align:right;white-space:nowrap;vertical-align:top}
.pc-towns th:first-child,.pc-towns td:first-child{text-align:left}
.pc-towns th{font-size:.72rem;letter-spacing:.06em;text-transform:uppercase;color:var(--pp-muted);font-weight:600}
.pc-towns tr.pc-region td{font-weight:700;background:#F4EAD5}
.pc-towns small{display:block;font-size:.72rem;color:var(--pp-muted);font-weight:400}
@media (max-width:520px){.pc-towns td:first-child{white-space:normal;min-width:70px}.pc-towns table{font-size:.84rem}.pc-towns th,.pc-towns td{padding:8px 5px}.pc-towns small{font-size:.68rem}}
.pc-low{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;padding:11px 14px;border-top:1px solid var(--pp-border)}
.pc-low:first-child{border-top:none}
.pc-low .t{font-weight:700;color:#10201A}
.pc-low .s{grid-column:1;font-size:.84rem;color:var(--pp-muted);overflow-wrap:anywhere}
.pc-low .s a{color:inherit}
.pc-low .p{grid-row:1 / span 2;grid-column:2;align-self:center;font-family:var(--font-mono);font-weight:700;font-size:1.05rem}
.pc-h3{font-size:1rem;margin:20px 0 8px}
.pc-press{margin-top:28px;padding:20px;border-radius:20px;background:#10291C;color:#F4EAD5}
.pc-press b{display:block;font-family:var(--font-gold-display),Georgia,serif;font-size:1.4rem;color:#F6DC8F;margin-bottom:6px}
.pc-press p{margin:0 0 8px;line-height:1.55;color:#F4EAD5}
.pc-press a{color:#F6DC8F}
.pc-stores{columns:2 200px;gap:18px;font-size:.88rem;color:var(--pp-body);padding-left:1.1rem;margin:6px 0 0}
.pc-stores li{break-inside:avoid;margin-bottom:3px}
`;

/** "Aroma Hill Peoria" stays as is; "SHARE" becomes "SHARE, Springfield". */
function storeAt(m: PriceCheckMonth, low: { store: string; slug: string }): string {
  const city = cityOfStore(m, low.slug);
  return city && !low.store.toLowerCase().includes(city.toLowerCase()) ? `${low.store}, ${city}` : low.store;
}

/** Stores read in a row ("3 stores"): the most any item had there. */
function storeCount(row: PriceCheckRow): string {
  const n = Math.max(0, ...REF_UNITS.map((r) => row.cells[r]?.stores ?? 0));
  return `${n} store${n === 1 ? "" : "s"}`;
}

const andList = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

function Cell({ c }: { c: PriceCell }) {
  if (!c) return <span aria-label="no price read">—</span>;
  return (
    <>
      {money(c.typical)}
      <small>low {money(c.low.otd)}</small>
    </>
  );
}

function productLine(c: NonNullable<PriceCell>): string {
  const p = c.low.product;
  return c.low.brand && !p.toLowerCase().startsWith(c.low.brand.toLowerCase()) ? `${c.low.brand} ${p}` : p;
}

export default function PriceCheckView({ m, path }: { m: PriceCheckMonth; path: string }) {
  const url = `${brand.url}${path}`;
  const spread = townSpread(m, "eighth");
  const others = PRICE_CHECKS.filter((x) => x.month !== m.month);
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Dataset",
      name: `Central Illinois Cannabis Price Check, ${m.label}`,
      description: `${priceCheckLead(m)} Lowest price with tax per store for an eighth (3.5g flower), a 1g vape cartridge and 100mg of gummies, read from each dispensary's own online menu, with Illinois and local tax added. Typical = the median of the stores' cheapest prices.`,
      url,
      temporalCoverage: m.readFrom.slice(0, 10) === m.readTo.slice(0, 10) ? m.readFrom.slice(0, 10) : `${m.readFrom.slice(0, 10)}/${m.readTo.slice(0, 10)}`,
      spatialCoverage: { "@type": "Place", name: "Central Illinois", address: { "@type": "PostalAddress", addressRegion: "IL", addressCountry: "US" } },
      creator: { "@type": "Organization", name: brand.name, url: brand.url },
      isAccessibleForFree: true,
      variableMeasured: REF_UNITS.map((r) => `${REF_DEF[r].label} (${REF_DEF[r].size}), price with tax in USD`),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Central Illinois", item: brand.url },
        { "@type": "ListItem", position: 2, name: "Price Check", item: `${brand.url}/price-check` },
        ...(path !== "/price-check" ? [{ "@type": "ListItem", position: 3, name: m.label, item: url }] : []),
      ],
    },
  ];

  return (
    <GuideShell
      crumbs={[{ href: "/cheapest", label: "Prices" }]}
      eyebrow={`Price Check · ${m.label} · tax included`}
      title="The Central Illinois Cannabis Price Check"
      lede={<>{priceCheckLead(m)} Same size, any brand, tax included. A snapshot of {m.label}; for today&apos;s prices, see <Link href="/cheapest">Compare</Link>.</>}
      jsonLd={jsonLd}
    >
      <style>{CSS}</style>

      {m.correction ? <p className="gp-note pc-correction" role="note">{m.correction}</p> : null}

      <div className="pc-cards">
        {REF_UNITS.map((r) => {
          const c = m.region.cells[r];
          if (!c) return null;
          return (
            <div key={r} className="pc-card">
              <span className="pc-card-l">{SHORT[r]} · typical</span>
              <b>{money(c.typical)}</b>
              <span>Cheapest: {money(c.low.otd)} at {storeAt(m, c.low)}. {c.stores} stores read.</span>
            </div>
          );
        })}
      </div>
      <p className="pc-read">
        Menus read {readWindow(m)}, from {m.storesRead} of the {m.storesListed} licensed dispensaries we list in Central Illinois: the menus we can read, not every store.
        {spread && spread.gap > 0 ? (
          <> Town by town, the typical eighth ran from {money(spread.loPrice)} in {andList(spread.lo.map((t) => `${t.city} (${storeCount(t)} read)`))} to {money(spread.hiPrice)} in {andList(spread.hi.map((t) => `${t.city} (${storeCount(t)} read)`))}.</>
        ) : null}
      </p>

      <h2 className="gp-h2" id="by-town">Town by town</h2>
      <p className="gp-p">Typical is the median of the stores&apos; cheapest prices in that town; low is the cheapest single store. Puff Prices, tax included. A town with one store read shows that store&apos;s price, not a town median.</p>
      <div className="pc-towns" tabIndex={0} role="region" aria-label={`Price Check ${m.label}, town by town`}>
        <table>
          <thead>
            <tr><th scope="col">Town</th>{REF_UNITS.map((r) => <th key={r} scope="col">{SHORT[r]}</th>)}</tr>
          </thead>
          <tbody>
            <tr className="pc-region"><td>{m.region.city}<small>{storeCount(m.region)}</small></td>{REF_UNITS.map((r) => <td key={r}><Cell c={m.region.cells[r]} /></td>)}</tr>
            {m.towns.map((row) => (
              <tr key={row.city}><td>{row.city}<small>{storeCount(row)}</small></td>{REF_UNITS.map((r) => <td key={r}><Cell c={row.cells[r]} /></td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* Dec 30, 2026 (GPT-1's distribution pick): this page is a monthly snapshot; the finder is today's menus. */}
      <p className="gp-p">
        Looking for one particular product?{" "}
        <Link href="/find-product" data-track="puff_way" data-track-from="price-check-find">Compare its listed price at nearby stores today →</Link>
      </p>

      <h2 className="gp-h2" id="cheapest">Cheapest store per item</h2>
      <p className="gp-p">The single lowest price for each size, region-wide and in each town, and the product it was.</p>
      {REF_UNITS.map((r) => {
        const rows = [m.region, ...m.towns].filter((row) => row.cells[r]);
        if (!rows.length) return null;
        return (
          <div key={r}>
            <h3 className="pc-h3">{REF_DEF[r].label} ({REF_DEF[r].size})</h3>
            <div className="gp-list">
              {rows.map((row) => {
                const c = row.cells[r]!;
                return (
                  <div key={row.city} className="pc-low">
                    <span className="t">{row.city}</span>
                    <span className="s"><Link href={`/dispensary/${c.low.slug}`}>{c.low.store}</Link> · {productLine(c)}</span>
                    <span className="p">{money(c.low.otd)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      {m.prices ? (
        <>
          <h2 className="gp-h2" id="every-store">Every store&apos;s price</h2>
          <p className="gp-p">The prices every median above is taken from: each store&apos;s cheapest product at that size, its shelf price and its Puff Price, cheapest first.</p>
          {REF_UNITS.map((r) => {
            const rows = m.prices?.[r] ?? [];
            if (!rows.length) return null;
            return (
              <div key={r}>
                <h3 className="pc-h3">{REF_DEF[r].label} ({REF_DEF[r].size}), {rows.length} {rows.length === 1 ? "store" : "stores"}</h3>
                <div className="gp-list">
                  {rows.map((p) => (
                    <div key={p.slug} className="pc-low">
                      <span className="t"><Link href={`/dispensary/${p.slug}`}>{p.store}</Link>, {p.city}</span>
                      <span className="s">{[p.brand, p.product].filter(Boolean).join(" · ")} · {money(p.shelf)} on the shelf</span>
                      <span className="p">{money(p.otd)}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </>
      ) : null}

      <h2 className="gp-h2" id="method">How we got these numbers</h2>
      <p className="gp-p">
        We read each dispensary&apos;s own online menu: never Weedmaps, Leafly or another aggregator. For three sizes, an eighth of flower (3.5g), a 1g vape
        cartridge and a 100mg pack of gummies, we take the cheapest product each store lists at exactly that size, any brand. That&apos;s one price per store
        per size. We don&apos;t blend products or build an index.
      </p>
      <p className="gp-p">
        &ldquo;Typical&rdquo; is the median of those per-store prices: the middle price when the count is odd, the average of the two middle prices when it&apos;s even, so one very cheap or very expensive shop can&apos;t drag it. &ldquo;Low&rdquo; is the
        cheapest single store. Every price is a Puff Price: the shelf price (a sale price counts only when the menu shows it as a plain price anyone pays)
        plus the Illinois cannabis tax, state and local sales tax and any county and city cannabis tax at that store&apos;s address (most use their town&apos;s rate; a few sit in a business district or a neighboring village with its own), each figured on the shelf price, from our <Link href="/illinois-cannabis-tax">tax table</Link>.
        These are adult-use prices; medical purchases at a store licensed for medical are taxed differently.
      </p>
      <p className="gp-p">
        What&apos;s left out: infused flower and flower listed above 35% THC from the eighth; disposables and pods from the cart; anything but 100mg-total packs from the
        gummies; and any shelf price outside our screening range for its size, before tax: {money(REF_DEF.eighth.band[0])}–{money(REF_DEF.eighth.band[1])} for an eighth, {money(REF_DEF.cart_1g.band[0])}–{money(REF_DEF.cart_1g.band[1])} for a cart, {money(REF_DEF.gummies_100mg.band[0])}–{money(REF_DEF.gummies_100mg.band[1])} for gummies. Bundle, buy-several and first-time-customer offers don&apos;t count. Stores whose menus we
        can&apos;t read aren&apos;t included, so a store missing here isn&apos;t necessarily more expensive. All {m.storesRead} stores were read in one pass on the date above;
        these numbers are a snapshot of that day and don&apos;t change after publishing. For today&apos;s prices, see <Link href="/cheapest">cheapest today</Link>.
      </p>
      <h3 className="pc-h3">Stores read ({m.storesRead})</h3>
      <ul className="pc-stores">
        {m.stores.map((s) => <li key={s.slug}>{s.name}, {s.city}</li>)}
      </ul>

      <div className="pc-press" id="press">
        <b>For reporters</b>
        <p>Contact Matthew Burns, PuffPrice founder, through our <Link href="/about">About page</Link>. Please credit PuffPrice and link this page: {url.replace(/^https?:\/\//, "")}.</p>
      </div>

      {others.length > 0 && (
        <>
          <h2 className="gp-h2">Other months</h2>
          <div className="cp-cities" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {others.map((x) => <Link key={x.month} href={`/price-check/${x.month}`} className="gp-pill muted">{x.label}</Link>)}
          </div>
        </>
      )}

      <p className="gp-note">Prices change during the day and can differ in store; the counter has the final word. Independent. Nobody pays us to rank. 21+.</p>
    </GuideShell>
  );
}
