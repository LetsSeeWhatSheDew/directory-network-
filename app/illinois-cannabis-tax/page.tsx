import Link from "next/link";
import {
  CITY_TAX_RATES,
  STATE_EXCISE_RATES,
  STATE_SALES_TAX,
  TAX_RATES_LAST_UPDATED,
  calculateOutTheDoor,
  findCityRates,
  formatPercent,
  formatUsd,
} from "../../lib/taxRates";

const PAGE_DESC =
  "Illinois cannabis taxes 26% to 45% of the shelf price. We break down every tax that gets added at checkout — state, county, city — and show you what you'll actually pay.";

export const metadata = {
  title: "Illinois cannabis tax explained — why the shelf price isn't the price",
  description: PAGE_DESC,
  alternates: { canonical: "https://www.puffprice.com/illinois-cannabis-tax" },
  openGraph: {
    title: "Illinois cannabis tax explained",
    description: PAGE_DESC,
    url: "https://www.puffprice.com/illinois-cannabis-tax",
    siteName: "PuffPrice",
    type: "article" as const,
  },
  twitter: {
    card: "summary_large_image" as const,
    title: "Illinois cannabis tax explained",
    description: PAGE_DESC,
  },
};

// East Peoria $35 flower worked example, computed live from the same
// rate table the calculator uses so the article never drifts from the
// calculator. If the data file changes, the prose updates with it.
const WORKED_CITY = findCityRates("east-peoria")!;
const WORKED_PRICE = 35;
const WORKED_RESULT = calculateOutTheDoor(WORKED_PRICE, "flower", WORKED_CITY);
// Rows rounded to the cent so they add up to the total shown: the last row
// takes the remainder (rounding each tax on its own left them a penny apart).
const cents = (n: number) => Math.round(n * 100) / 100;
const WORKED_ROWS = (() => {
  const excise = cents(WORKED_RESULT.cannabisExcise);
  const state = cents(WORKED_RESULT.stateSalesTax);
  const county = cents(WORKED_RESULT.countyCannabisTax);
  const muni = cents(WORKED_RESULT.municipalCannabisTax);
  const total = cents(WORKED_RESULT.totalTax);
  return { excise, state, county, muni, local: cents(total - excise - state - county - muni), total };
})();
// Local sales tax by town, from the same table, so the prose can't go stale.
const LOCAL_GROUPS = (() => {
  const m = new Map<number, string[]>();
  for (const c of CITY_TAX_RATES) m.set(c.localSalesTax, [...(m.get(c.localSalesTax) ?? []), c.city]);
  return [...m.entries()].sort((a, b) => b[0] - a[0]);
})();
const andList = (xs: string[]) => (xs.length < 3 ? xs.join(" and ") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

// Same shelf price, same city, but bumped to the 25% concentrate tier so
// the article can show the tier swing without re-deriving by hand.
const WORKED_VAPE_RESULT = calculateOutTheDoor(WORKED_PRICE, "concentrate", WORKED_CITY);

export default function IllinoisCannabisTaxPage() {
  return (
    <>
      <style>{`
        *{box-sizing:border-box;margin:0;padding:0}
        body{font-family:var(--font-body);color:var(--pp-ink);min-height:100vh}
        .nav{display:flex;justify-content:space-between;align-items:center;padding:14px 28px;background:var(--pp-surface);border-bottom:1px solid var(--pp-border);position:sticky;top:0;z-index:100}
        .logo-link{display:flex;align-items:center}
        .nav-links{display:flex;gap:18px;align-items:center}
        .nav-link{font-size:.88rem;color:var(--pp-muted);text-decoration:none;font-family:var(--font-ui, system-ui, sans-serif);font-weight:500}
        .nav-link:hover{color:var(--pp-ink)}
        .nav-cta{background:var(--pp-btn);color:var(--pp-btn-fg);border:1px solid var(--pp-btn-border);padding:8px 14px;border-radius:8px;font-size:.85rem;font-weight:700;text-decoration:none}
        .nav-cta:hover{filter:brightness(.97)}
        .desktop-only-nav{display:flex}
        @media(max-width:768px){.desktop-only-nav{display:none !important}}

        .wrap{max-width:680px;margin:0 auto;padding:48px 24px 64px}
        @media(min-width:720px){.wrap{padding:64px 32px 80px}}

        .eyebrow{
          font-family:var(--font-ui, system-ui, sans-serif);
          font-size:.74rem;font-weight:700;letter-spacing:.14em;
          text-transform:uppercase;color:var(--pp-signal);margin-bottom:14px;
        }
        h1{
          font-family:var(--font-breath);
          font-size:clamp(2rem, 4.5vw, 2.85rem);
          font-weight:700;letter-spacing:-.04em;line-height:1.1;
          color:var(--pp-ink);margin-bottom:32px;
        }
        h2{
          font-family:var(--font-breath);
          font-size:clamp(1.4rem, 2.5vw, 1.75rem);
          font-weight:600;letter-spacing:-.02em;
          color:var(--pp-ink);margin:36px 0 14px;
        }
        p, .article-list{
          font-family:var(--font-display), system-ui, sans-serif;
          font-size:1.0625rem;line-height:1.7;color:var(--pp-body);
          margin-bottom:18px;
        }
        p strong, .article-list strong{font-weight:700;color:var(--pp-ink)}
        .article-list{padding-left:1.4rem;list-style:disc}
        .article-list li{margin-bottom:8px}

        table.worked{
          width:100%;border-collapse:collapse;margin:18px 0 28px;
          font-family:var(--font-ui, system-ui, sans-serif);
          font-size:.95rem;
        }
        table.worked th, table.worked td{
          padding:10px 12px;border-bottom:1px dashed var(--pp-border);
          text-align:left;color:var(--pp-body);
        }
        table.worked thead th{
          background:var(--pp-paper);
          font-size:.78rem;font-weight:700;letter-spacing:.06em;
          text-transform:uppercase;color:var(--pp-muted);
        }
        table.worked td.num{
          text-align:right;font-variant-numeric:tabular-nums;
          font-family:var(--font-mono);
          font-weight:600;color:var(--pp-ink);
        }
        table.worked tr.total td{
          border-top:1.5px solid var(--pp-canopy);border-bottom:none;
          padding-top:14px;font-weight:700;
        }
        table.worked tr.total td.num{font-size:1.05rem;color:var(--pp-signal)}

        .calculator-cta{
          margin:36px 0 24px;
          background:var(--pp-haze);color:var(--pp-ink);border:1px solid var(--pp-haze-border);
          border-radius:14px;padding:24px;
          display:flex;flex-direction:column;gap:12px;
        }
        @media(min-width:560px){
          .calculator-cta{flex-direction:row;align-items:center;justify-content:space-between}
        }
        .calculator-cta-text{
          font-family:var(--font-ui, system-ui, sans-serif);
          font-size:1rem;color:var(--pp-body);line-height:1.5;
        }
        .calculator-cta-text strong{color:var(--pp-ink);font-weight:700}
        .calculator-cta-button{
          background:var(--pp-btn);color:var(--pp-btn-fg);border:1px solid var(--pp-btn-border);
          padding:12px 22px;border-radius:14px;
          text-decoration:none;
          font-family:var(--font-ui, system-ui, sans-serif);
          font-weight:700;font-size:.92rem;
          white-space:nowrap;
          transition:none;
        }
        .calculator-cta-button:hover{filter:brightness(.97)}

        .source-note{
          margin-top:32px;padding-top:24px;
          font-family:var(--font-ui, system-ui, sans-serif);
          font-size:.82rem;color:var(--pp-muted);line-height:1.6;
          border-top:1px solid var(--pp-border);
          font-style:italic;
        }
        .source-note a{color:var(--pp-signal);text-decoration:none;font-style:normal;font-weight:600}
        .source-note a:hover{text-decoration:underline}

        .footer{
          background:var(--pp-surface);border-top:1px solid var(--pp-border);
          padding:24px 28px;
          display:flex;justify-content:space-between;align-items:center;
          flex-wrap:wrap;gap:12px;
        }
        .footer-link{font-size:.78rem;color:var(--pp-muted);text-decoration:none;font-family:var(--font-ui, system-ui, sans-serif)}
        .footer-link:hover{color:var(--pp-ink)}
        .footer-copy{font-size:.74rem;color:var(--pp-muted);font-family:var(--font-ui, system-ui, sans-serif)}
      `}</style>


      <main className="wrap">
        <p className="eyebrow">Pricing</p>
        <h1>Why your $35 eighth costs $45 at the register.</h1>

        <p>
          Illinois cannabis is one of the highest-taxed legal markets in the
          country. Between state taxes, county taxes, city taxes, and a tiered
          excise tax that depends on what&apos;s in the product, the price you
          see on the shelf is rarely the price you pay. The total markup at
          checkout runs <strong>between 26% and 45%</strong> of the shelf
          price, depending on what you bought and where you bought it.
        </p>
        <p>
          Most consumers find this out at the register. We&apos;d rather you
          find out before you drive.
        </p>

        <h2>What&apos;s actually on your receipt</h2>
        <p>
          Here&apos;s every tax that lands on a cannabis purchase in Illinois,
          in the order they&apos;re calculated.
        </p>

        <p>
          <strong>Cannabis Cultivation Privilege Tax — 7%.</strong> Paid by the
          grower at the wholesale level. You don&apos;t see this on your
          receipt, but it&apos;s already built into the shelf price. It&apos;s
          part of why Illinois cannabis costs more than Michigan or Missouri to
          start with.
        </p>

        <p>
          <strong>Cannabis Purchaser Excise Tax — {formatPercent(STATE_EXCISE_RATES.flower, 0)}, {formatPercent(STATE_EXCISE_RATES.edible, 0)}, or {formatPercent(STATE_EXCISE_RATES.concentrate, 0)}.</strong>{" "}
          This is the big one. The rate depends on the product:
        </p>
        <ul className="article-list">
          <li>
            <strong>{formatPercent(STATE_EXCISE_RATES.flower, 0)}</strong> on
            cannabis flower and pre-rolls with{" "}
            <strong>35% THC or less</strong>. Most of the flower on the shelf.
          </li>
          <li>
            <strong>{formatPercent(STATE_EXCISE_RATES.edible, 0)}</strong> on
            cannabis-infused products — edibles, tinctures, drinks, topicals.
          </li>
          <li>
            <strong>{formatPercent(STATE_EXCISE_RATES.concentrate, 0)}</strong>{" "}
            on cannabis with <strong>more than 35% THC</strong> — concentrates,
            most vape carts, high-potency flower.
          </li>
        </ul>
        <p>
          The 35% line is Illinois&apos; <strong>adjusted THC</strong>: the delta-9 THC plus 0.877 times the THCA
          (410 ILCS 705/65-5). If a label lists both, add them that way; a vape is judged by the THC in its oil.
        </p>
        <p>
          A $35 eighth of 28% THC flower gets a 10% excise tax. A $35 vape cart
          gets a 25% excise tax. The same shelf price isn&apos;t the same
          Puff Price (your total with tax).
        </p>

        <p>
          <strong>State Retailers&apos; Occupation Tax — {formatPercent(STATE_SALES_TAX, 2)}.</strong>{" "}
          The standard Illinois sales tax. Applies on top of the excise tax,
          not the shelf price — which means the excise tax gets taxed too.
        </p>

        <p>
          <strong>County Cannabis Retailers&apos; Occupation Tax — up to 3%.</strong>{" "}
          Counties can impose this independently. Peoria County, McLean County,
          Sangamon County, Champaign County, and Tazewell County (covering East
          Peoria and Pekin) have all adopted the maximum 3% rate.
        </p>

        <p>
          <strong>Municipal Cannabis Retailers&apos; Occupation Tax — up to 3%.</strong>{" "}
          Cities can stack their own on top of the county. All nine
          dispensary-active Central Illinois cities run at the maximum 3% rate.
          Combined county-plus-city cannabis-specific add-on: 6% in every
          Central IL market.
        </p>

        <p>
          <strong>Local sales tax — varies.</strong> An additional municipal
          sales tax (separate from the cannabis-specific tax) of{" "}
          {formatPercent(LOCAL_GROUPS[LOCAL_GROUPS.length - 1][0], 2)}–{formatPercent(LOCAL_GROUPS[0][0], 2)}{" "}
          across the nine towns we cover with stores, on top of the 6.25% state ROT:{" "}
          {LOCAL_GROUPS.map(([r, towns]) => `${andList(towns)} ${formatPercent(r, 2)}`).join("; ")}. A store outside its
          town&apos;s business district can pay less; our totals use each store&apos;s own rate where we know it.
        </p>

        <h2>Worked example — ${WORKED_PRICE.toFixed(0)} eighth in {WORKED_CITY.city}</h2>

        <p>
          Listed price: <strong>{formatUsd(WORKED_RESULT.shelfPrice)}</strong>{" "}
          (28% THC flower, 10% excise tier).
        </p>

        <table className="worked" aria-label={`Worked tax example for $${WORKED_PRICE} flower in ${WORKED_CITY.city}`}>
          <thead>
            <tr>
              <th>Tax</th>
              <th style={{ textAlign: "right" }}>Rate</th>
              <th style={{ textAlign: "right" }}>Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Cannabis Excise (≤35% THC tier)</td>
              <td className="num">{formatPercent(STATE_EXCISE_RATES.flower, 0)}</td>
              <td className="num">{formatUsd(WORKED_ROWS.excise)}</td>
            </tr>
            <tr>
              <td>State Retailers&apos; Occupation Tax</td>
              <td className="num">{formatPercent(WORKED_CITY.stateSalesTax, 2)}</td>
              <td className="num">{formatUsd(WORKED_ROWS.state)}</td>
            </tr>
            <tr>
              <td>{WORKED_CITY.county} County Cannabis ROT</td>
              <td className="num">{formatPercent(WORKED_CITY.countyCannabisRot, 2)}</td>
              <td className="num">{formatUsd(WORKED_ROWS.county)}</td>
            </tr>
            <tr>
              <td>{WORKED_CITY.city} Municipal Cannabis ROT</td>
              <td className="num">{formatPercent(WORKED_CITY.municipalCannabisRot, 2)}</td>
              <td className="num">{formatUsd(WORKED_ROWS.muni)}</td>
            </tr>
            <tr>
              <td>Local sales tax</td>
              <td className="num">{formatPercent(WORKED_CITY.localSalesTax, 2)}</td>
              <td className="num">{formatUsd(WORKED_ROWS.local)}</td>
            </tr>
            <tr className="total">
              <td>Total tax</td>
              <td></td>
              <td className="num">{formatUsd(WORKED_ROWS.total)}</td>
            </tr>
            <tr className="total">
              <td>Your Puff Price</td>
              <td></td>
              <td className="num">{formatUsd(WORKED_RESULT.outTheDoor)}</td>
            </tr>
          </tbody>
        </table>
        <p style={{ fontSize: ".85rem", color: "var(--pp-muted)", marginTop: 6 }}>
          Lines are rounded to the cent, and the last one absorbs the rounding so they add up. A register that rounds each
          tax on its own can land a cent different.
        </p>

        <p>
          That&apos;s an effective tax rate of{" "}
          <strong>{formatPercent(WORKED_RESULT.effectiveRate, 1)}</strong> on
          flower in {WORKED_CITY.city} — toward the lower end of the spectrum.
          On the same ${WORKED_PRICE} shelf price for a vape cart in the same
          city, the excise jumps from 10% to 25% and the Puff Price climbs to{" "}
          <strong>{formatUsd(WORKED_VAPE_RESULT.outTheDoor)}</strong> — an
          effective rate of {formatPercent(WORKED_VAPE_RESULT.effectiveRate, 1)}. Same dispensary,
          same shelf price, completely different total. Cook County (Chicago)
          on the same vape cart lands closer to 45%.
        </p>

        <h2>What this means for shopping</h2>
        <p>
          If you&apos;re buying flower under 35% THC, you&apos;re at the bottom
          of the tax stack. If you&apos;re buying concentrate or vape,
          you&apos;re at the top. Driving 30 minutes between two Central IL
          counties only saves a fraction of a percent today (the cannabis ROTs
          are maxed in every Central IL county we cover) — the bigger lever
          is the tier choice. Shopping the right tier saves real money.
        </p>

        <div className="calculator-cta">
          <span className="calculator-cta-text">
            <strong>Calculator is live.</strong>{" "}
            Drop a shelf price, pick the tier, pick your city, see what
            you&apos;ll pay.
          </span>
          <Link href="/illinois-cannabis-tax-calculator" className="calculator-cta-button">
            Open the calculator →
          </Link>
        </div>

        <p className="source-note">
          Tax rates current as of {TAX_RATES_LAST_UPDATED}. Sources: state
          excise and 6.25% state sales tax from the{" "}
          <a href="https://tax.illinois.gov/research/taxinformation/other/cannabis-taxes.html" rel="noopener noreferrer" target="_blank">
            Illinois Department of Revenue cannabis tax page
          </a>
          ; per-city Municipal and per-county Cannabis ROTs from the IL DOR
          rate publications, checked against the Department&apos;s rate-change
          bulletins through the Jan 1, 2027 changes (FY 2027-06 and FY 2027-14:
          none for these towns); per-city general sales tax from
          salestaxhandbook.com, a third-party site (read May 1, 2026).
        </p>
      </main>

    </>
  );
}
