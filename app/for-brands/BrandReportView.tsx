// app/for-brands/BrandReportView.tsx: the brand demo page (Dec 29, 2026).
// One brand's eighths, 1g carts and 100mg gummies across the store menus we
// read: who lists it, at what shelf price, what's on sale, and where the same
// product is priced differently. Opened from /admin/brands or a brand's
// private link. Prints as a clean document (Print > Save as PDF).
import Link from "next/link";
import { SHELF_LABEL, type BrandReport } from "../../lib/brandReport";

const money = (n: number) => `$${n.toFixed(2)}`;
const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Chicago" }) : "";
/** "High Haven Normal", not "High Haven Normal · Normal": the town only when the name lacks it. */
const inName = (store: string, city: string) => store.toLowerCase().includes(city.toLowerCase());
const SIZE_SHORT = { eighth: "3.5g", cart_1g: "1g cart", gummies_100mg: "100mg gummies" } as const;
const SIZE_IN_NAME = { eighth: /3\.5\s*g|1\/8|eighth/i, cart_1g: /\b1\s*g\b|1000\s*mg/i, gummies_100mg: /100\s*mg/i } as const;
/** "Disco Fries 3.5g", not "Disco Fries 3.5g · 3.5g". */
const sizeTag = (ref: keyof typeof SIZE_SHORT, name: string) => (SIZE_IN_NAME[ref].test(name) ? null : <span className="br-dim"> · {SIZE_SHORT[ref]}</span>);

export default function BrandReportView({ r, totalStores, made, admin }: { r: BrandReport; totalStores: number; made: string; admin?: boolean }) {
  const read = r.storesRead.length;
  const pctSale = r.items ? Math.round((r.onSale / r.items) * 100) : 0;
  const spreads = r.sameProduct.filter((p) => p.spread >= 0.01);
  const widest = spreads[0];
  const standout: string[] = [];
  if (widest) {
    const lo = widest.stores[0];
    const hi = widest.stores[widest.stores.length - 1];
    standout.push(`${widest.product}: ${money(widest.spread)} apart across ${widest.stores.length} stores, ${money(lo.pretax)} at ${lo.store} to ${money(hi.pretax)} at ${hi.store}.`);
  }
  if (spreads.length > 1) standout.push(`${spreads.length} of its products listed at two or more stores carry different shelf prices.`);
  if (r.onSale) standout.push(`${r.onSale} of ${r.items} listing${r.items === 1 ? "" : "s"} showed a sale price when read.`);
  if (r.notListing.length) standout.push(`${r.notListing.length} menu${r.notListing.length === 1 ? "" : "s"} we read ${r.notListing.length === 1 ? "doesn't" : "don't"} list it at these sizes (named below).`);
  return (
    <main className="br-root">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      {admin ? (
        <p className="br-screen">
          <Link href="/admin/brands">← Brands</Link> · To send it: print this page and choose Save as PDF, or copy the brand&apos;s private link on the Brands page.
        </p>
      ) : null}
      <article className="br-page">
        <header className="br-mast">
          <span className="br-word">PuffPrice · Brand shelf report</span>
          <span>Central Illinois · {when(made)} Central</span>
        </header>
        <h1 className="br-h1">{r.brand}</h1>
        <p className="br-lede">
          <b>{r.listing.length} of the {read}</b> store menus we read list {r.brand}. We read <b>{read} of the {totalStores}</b> licensed
          stores&apos; menus in our area; the rest aren&apos;t counted either way. {r.items} listing{r.items === 1 ? "" : "s"} of {r.products}{" "}
          product{r.products === 1 ? "" : "s"}, {r.onSale} on sale. Eighths, 1g carts and 100mg gummies only.
        </p>
        <p className="br-method">
          Report made {when(made)} Central · store menus read {when(r.readFrom)} to {when(r.readTo)} Central, each from the store&apos;s own
          online menu · shelf prices before tax · listed online means listed, not stock or sales. Full method at the end.
        </p>

        <div className="br-stats">
          <div><span>Menus listing it</span><b>{r.listing.length}<small> of {read}</small></b><em>{r.notListing.length} menu{r.notListing.length === 1 ? " we read doesn't" : "s we read don't"}</em></div>
          <div><span>Products listed</span><b>{r.products}</b><em>{r.items} listings in all</em></div>
          <div><span>On sale</span><b>{r.onSale}</b><em>{pctSale}% of listings</em></div>
          <div><span>Same product, different price</span><b>{spreads.length}</b><em>of {r.sameProduct.length} listed at 2+ stores</em></div>
        </div>

        {standout.length ? (
          <div className="br-stand">
            <span>What stands out</span>
            <ul>{standout.map((t) => <li key={t}>{t}</li>)}</ul>
          </div>
        ) : null}

        <h2 className="br-h2">Same product, different price</h2>
        {r.sameProduct.length ? (
          <table className="br-table">
            <thead><tr><th>Product</th><th>Shelf price at each store, lowest first</th><th className="n">Gap</th></tr></thead>
            <tbody>
              {r.sameProduct.slice(0, 15).map((p) => (
                <tr key={p.productId}>
                  <td className="br-prod">{p.product}{sizeTag(p.ref, p.product)}<small className="br-n">{p.stores.length} stores compared</small></td>
                  <td>
                    <ul className="br-each">
                      {p.stores.map((s) => (
                        <li key={s.slug}>
                          <b>{money(s.pretax)}</b> {s.store}
                          {s.onSale ? <span className="br-sale"> sale, was {money(s.regular)}</span> : null}
                        </li>
                      ))}
                    </ul>
                  </td>
                  <td className="n"><b>{money(p.spread)}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="br-note">None of its products was listed at two or more of the stores we read.</p>
        )}
        {r.sameProduct.length > 15 ? <p className="br-note">Showing the 15 widest gaps of {r.sameProduct.length} products listed at two or more stores.</p> : null}

        <h2 className="br-h2">Shelf prices by size, before tax</h2>
        <table className="br-table">
          <thead><tr><th>Size</th><th className="n">Listings</th><th className="n">Stores</th><th className="n">Lowest</th><th className="n">Median</th><th className="n">Highest</th></tr></thead>
          <tbody>
            {r.sizes.map((s) => (
              <tr key={s.ref}><td>{SHELF_LABEL[s.ref]}</td><td className="n">{s.items}</td><td className="n">{s.stores}</td><td className="n">{money(s.low)}</td><td className="n">{money(s.median)}</td><td className="n">{money(s.high)}</td></tr>
            ))}
          </tbody>
        </table>

        <h2 className="br-h2">On sale now</h2>
        {r.promotions.length ? (
          <table className="br-table">
            <thead><tr><th>Product</th><th>Store</th><th className="n">Sale</th><th className="n">Regular</th><th className="n">Off</th></tr></thead>
            <tbody>
              {r.promotions.slice(0, 15).map((p, n) => (
                <tr key={`${p.slug}-${p.product}-${n}`}>
                  <td className="br-prod">{p.product}{sizeTag(p.ref, p.product)}</td>
                  <td>{p.store}{inName(p.store, p.city) ? null : <span className="br-dim"> · {p.city}</span>}</td>
                  <td className="n">{money(p.pretax)}</td>
                  <td className="n">{money(p.regular)}</td>
                  <td className="n">{p.pctOff}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="br-note">No listing of its products showed a sale price on the menus we read.</p>
        )}
        {r.promotions.length > 15 ? <p className="br-note">Showing the 15 deepest of {r.promotions.length} sale listings; every one is in the store-by-store list.</p> : null}

        <h2 className="br-h2">Store by store</h2>
        <div className="br-stores">
          {r.listing.map((s) => (
            <section key={s.slug} className="br-store">
              <h3>{s.menuUrl ? <a href={s.menuUrl} target="_blank" rel="nofollow noopener noreferrer">{s.store}</a> : s.store} <span className="br-dim">{inName(s.store, s.city) ? "" : `· ${s.city} `}· read {when(s.checkedAt)}</span></h3>
              <ul>
                {s.items.map((i, n) => (
                  <li key={`${i.productId || i.product}-${n}`}>
                    <span>{i.product}{sizeTag(i.ref, i.product)}</span>
                    <b>{money(i.pretax)}{i.onSale ? <small> sale, was {money(i.regular)}</small> : null}</b>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <h2 className="br-h2">Menus we read that don&apos;t list it at these sizes</h2>
        <p className="br-body">{r.notListing.length ? r.notListing.map((s) => (inName(s.store, s.city) ? s.store : `${s.store} (${s.city})`)).join(", ") : "Every menu we read lists it."}</p>

        <h2 className="br-h2">How this was made</h2>
        <ul className="br-how">
          <li>Report made {when(made)} Central. Each store&apos;s newest menu read in the 36 hours before that is used; those reads ran {when(r.readFrom)} to {when(r.readTo)} Central.</li>
          <li>Only eighths (3.5g), 1g carts and 100mg gummies. Other products aren&apos;t read yet.</li>
          <li>We can read {read} of the {totalStores} licensed stores&apos; menus in our area. Stores we can&apos;t read are left out, so &ldquo;not listed&rdquo; covers only the menus named above.</li>
          <li>Listed on an online menu means listed. It doesn&apos;t show stock on hand, sales or distribution.</li>
          <li>Shelf prices are before tax, as the menu showed them; on sale means the menu showed a sale price. Each store&apos;s name under Store by store opens the menu page we read, so any price here can be checked; a menu can change after it was read.</li>
          <li>Same product means the same brand, product name and size as each menu lists them. We don&apos;t check the maker&apos;s SKU codes, a name spelled differently isn&apos;t matched, and the brand is as each store spells it.</li>
        </ul>
        <footer className="br-foot">PuffPrice · Independent. Nobody pays us to rank. · puffprice.com</footer>
      </article>
    </main>
  );
}

const CSS = `
.br-stand{border:1px solid var(--rule);border-left:4px solid var(--gold);border-radius:8px;padding:10px 14px;margin:14px 0 4px;background:#fffaf0}
.br-stand>span{display:block;font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:var(--muted);font-weight:700;margin-bottom:4px}
.br-stand ul{margin:0;padding-left:18px;font-size:10pt;line-height:1.45}.br-stand li{margin:2px 0;color:var(--ink)}
.br-n{display:block;font-size:12px;color:var(--muted);font-weight:400;margin-top:2px}

.br-root{--ink:#16150F;--muted:#6B6759;--rule:#E3DED2;--paper:#FFFDF8;--gold:#B08A3E;--green:#1E3A2B;background:#E9E5DC;padding:24px 12px 48px;min-height:100vh;color:var(--ink);font-family:var(--font-body),system-ui,sans-serif}
.br-page{max-width:8.5in;margin:0 auto;background:var(--paper);padding:.55in .6in .5in;box-sizing:border-box;box-shadow:0 1px 2px rgba(0,0,0,.06),0 14px 40px rgba(0,0,0,.10)}
.br-mast{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;font-size:9pt;color:var(--muted);border-bottom:2px solid var(--green);padding-bottom:8px;text-transform:uppercase;letter-spacing:.08em}
.br-word{color:var(--green);font-weight:700}
.br-root h1.br-h1{margin:.2in 0 .06in;font-size:30pt;line-height:1.05;letter-spacing:-.03em;font-weight:700;color:var(--ink)}
.br-lede{margin:0;font-size:11pt;line-height:1.5;color:var(--ink);max-width:62ch}
.br-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:.12in;margin-top:.22in}
.br-stats>div{border:1px solid var(--rule);border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;gap:2px}
.br-stats span{font-size:8pt;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)}
.br-stats b{font-size:20pt;line-height:1.1;color:var(--green)}
.br-stats b small{font-size:10pt;color:var(--muted);font-weight:500}
.br-stats em{font-style:normal;font-size:8.5pt;color:var(--muted)}
.br-root h2.br-h2{margin:.28in 0 .08in;font-size:13pt;font-weight:700;letter-spacing:-.01em;color:var(--ink)}
.br-table{width:100%;border-collapse:collapse;font-size:9.5pt}
.br-table th{text-align:left;font-size:8pt;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);font-weight:600;padding:5px 6px;border-bottom:1px solid var(--rule)}
.br-table td{padding:6px;border-bottom:1px solid var(--rule);vertical-align:top}
.br-table .n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.br-method{margin:.1in 0 0;font-size:8.5pt;line-height:1.45;color:var(--muted);border-left:3px solid var(--gold);padding-left:8px;max-width:75ch}
.br-each{list-style:none;margin:0;padding:0}.br-each li{padding:1px 0}.br-each b{font-variant-numeric:tabular-nums;display:inline-block;min-width:4.2em}
.br-sale{color:#9A4B12;font-size:.92em}.br-prod{min-width:9em}
.br-dim{color:var(--muted);font-size:.92em}
.br-note,.br-body{margin:.04in 0 0;font-size:9.5pt;line-height:1.5;color:var(--muted)}
.br-body{color:var(--ink)}
.br-stores{display:grid;grid-template-columns:1fr 1fr;gap:.14in .2in}
.br-store{break-inside:avoid;border-top:1px solid var(--rule);padding-top:6px}
.br-store h3{margin:0 0 4px;font-size:10pt;font-weight:700}
.br-store ul{list-style:none;margin:0;padding:0;font-size:9pt}
.br-store li{display:flex;justify-content:space-between;gap:10px;padding:2px 0}
.br-store li b{white-space:nowrap;font-variant-numeric:tabular-nums}
.br-store li b small{font-weight:500;color:var(--muted);margin-left:4px}
.br-how{margin:0;padding-left:18px;font-size:9pt;line-height:1.5;color:var(--muted)}
.br-screen{max-width:8.5in;margin:0 auto 12px;font-size:13px;color:var(--muted)}.br-screen a{color:var(--green);font-weight:700}
.br-foot{margin-top:.3in;padding-top:8px;border-top:1px solid var(--rule);font-size:8.5pt;color:var(--muted)}
@page{size:8.5in 11in;margin:.4in}
@media print{html,body{background:#fff!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}body > *:not(.br-root){display:none!important}body::after{display:none!important}.br-root{background:none;padding:0}.br-page{box-shadow:none;padding:0;max-width:none}.br-screen{display:none}}
@media(max-width:700px){.br-page{padding:20px 16px}.br-root h1.br-h1{font-size:28px}.br-stats{grid-template-columns:1fr 1fr}.br-stores{grid-template-columns:1fr}.br-table{font-size:13px}}
`;
