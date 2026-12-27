// app/out-the-door/page.tsx — what Central Illinois deals really cost at the
// register. Every live deal that states a real price, with Illinois and local
// tax added (lib/otd.ts → lib/taxRates.ts), cheapest per item first. Plus the
// tax on a $40 purchase in every city, so a percent-off deal can be read too.
import type { Metadata } from "next";
import Link from "next/link";
import GuideShell from "../components/GuideShell";
import OtdCityCalc from "../components/OtdCityCalc";
import { OtdTag } from "../components/gold/Kit";
import { brand } from "../../lib/brand";
import { otdFor, usd, cityTaxRates, KIND_LABEL, payShareFor, type Otd, type PayShare } from "../../lib/otd";
import { CITY_TAX_RATES, calculateOutTheDoor, TAX_RATES_LAST_UPDATED } from "../../lib/taxRates";
import { storeName, cleanDealTitle } from "../../lib/exhale";
import { capPerStore, STORE_CAP } from "../../lib/storeCap";
import StoreOverflowLinks from "../components/StoreOverflowLinks";

export const revalidate = 900;

export const metadata: Metadata = {
  title: "The Out-the-Door Price: What Cannabis Really Costs in Central Illinois (Tax In)",
  description:
    "PuffPrice's Out-the-Door Price: what today's Peoria, Bloomington-Normal, Champaign-Urbana, Pekin and Springfield dispensary deals cost at the counter, with Illinois and local cannabis tax in. Percent-off deals too, plus a calculator for any tag price.",
  alternates: { canonical: `${brand.url}/out-the-door` },
};

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hnbjufmtmrhexmdrfubw.supabase.co";
const ANON =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhuYmp1Zm10bXJoZXhtZHJmdWJ3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ3NzQ3MTksImV4cCI6MjA4MDM1MDcxOX0.-HzY9AayfTnAKAEwKNovWgFCxdYJkwEPptzR7DHj300";

type Row = { deal_id: string; deal_title: string | null; category: string | null; city: string | null; name: string | null; slug: string | null; listing_slug: string | null; discount_value: number | null; discount_unit: string | null; discount_type: string | null };

async function getDeals(): Promise<Row[]> {
  try {
    const r = await fetch(
      `${SUPABASE_URL}/rest/v1/active_deals_with_listings?select=deal_id,deal_title,category,city,name,slug,listing_slug,discount_value,discount_unit,discount_type&limit=1000`,
      { headers: { apikey: ANON, Authorization: `Bearer ${ANON}` }, next: { revalidate: 900 } }
    );
    return r.ok ? await r.json() : [];
  } catch {
    return [];
  }
}

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

export default async function OutTheDoorPage() {
  const deals = await getDeals();
  const priced: { d: Row; o: Otd }[] = [];
  const pctDeals: { d: Row; ps: PayShare }[] = [];
  for (const raw of deals) {
    const d = { ...raw, deal_title: cleanDealTitle(raw.deal_title) };
    const o = otdFor(d);
    if (o) priced.push({ d, o });
    else {
      const ps = payShareFor(d);
      if (ps && ps.tier) pctDeals.push({ d, ps });
    }
  }
  // Percent deals with a known product type: cheapest at the register first,
  // two per store so one long specials page can't fill the list.
  const pctTop = capPerStore(
    pctDeals.sort((a, b) => a.ps.low - b.ps.low),
    2,
    (x) => String(x.d.listing_slug || x.d.slug || "").toLowerCase()
  ).kept.slice(0, 12);
  const groups = (["flower", "preroll", "vape", "concentrate", "edible"] as const)
    .map((k) => {
      const sorted = priced.filter((x) => x.o.kind === k).sort((a, b) => (a.o.each ?? a.o.total) - (b.o.each ?? b.o.total));
      // Up to STORE_CAP.cityList per store per group so one long specials page can't fill it.
      const capped = capPerStore(sorted, STORE_CAP.cityList, (x) => String(x.d.listing_slug || x.d.slug || "").toLowerCase());
      return { k, rows: capped.kept, overflow: capped.overflow.map((o) => {
        const first = sorted.find((x) => String(x.d.listing_slug || x.d.slug || "").toLowerCase() === o.key)!.d;
        return { ...o, slug: String(first.slug || first.listing_slug), name: storeName(first), city: first.city };
      }) };
    })
    .filter((g) => g.rows.length);
  const eighth = CITY_TAX_RATES.map((r) => ({ city: r.city, slug: r.slug, f: calculateOutTheDoor(40, "flower", r).outTheDoor, c: calculateOutTheDoor(40, "concentrate", r).outTheDoor, e: calculateOutTheDoor(40, "edible", r).outTheDoor, rates: cityTaxRates(r.city)! }))
    .sort((a, b) => a.f - b.f);
  const low = eighth[0], high = eighth[eighth.length - 1];

  const faq = [
    {
      q: "How much is cannabis tax in Central Illinois?",
      a: `On flower under 35% THC it's about ${pct(low.rates.flower)} to ${pct(high.rates.flower)} of the shelf price, depending on the city. Vapes and concentrates run about ${pct(Math.min(...eighth.map((x) => x.rates.concentrate)))} to ${pct(Math.max(...eighth.map((x) => x.rates.concentrate)))}; edibles about ${pct(Math.min(...eighth.map((x) => x.rates.edible)))} to ${pct(Math.max(...eighth.map((x) => x.rates.edible)))}. Medical patients pay 1%.`,
    },
    {
      q: "What does a $40 eighth cost out the door?",
      a: `${usd(Math.round(low.f * 100) / 100)} in ${low.city} and ${usd(Math.round(high.f * 100) / 100)} in ${high.city}, for flower under 35% THC.`,
    },
  ];
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };

  return (
    <GuideShell
      cast="emcee"
      crumbs={[{ href: "/illinois-cannabis-tax", label: "Illinois cannabis tax" }]}
      eyebrow={`The ${brand.otd.name}`}
      title="What you actually pay at the counter"
      lede={
        <>
          Illinois tax adds about a quarter to almost half on top of the shelf price, and most deals are a percent off with no
          price at all. So every deal we can price on PuffPrice carries its {brand.otd.name}: the number you hand over at the
          counter, tax in, figured for that store&apos;s own town.
        </>
      }
      jsonLd={jsonLd}
    >
      <style>{`
        .otp-how{margin-top:8px}
        .otp-steps{list-style:none;counter-reset:s;padding:0;margin:14px 0 0;display:grid;gap:12px}
        @media(min-width:860px){.otp-steps{grid-template-columns:repeat(3,1fr)}}
        .otp-steps li{counter-increment:s;background:#fffaf0;border:1px solid var(--g-line-ink);border-radius:18px;padding:16px 16px 16px 54px;position:relative;display:flex;flex-direction:column;gap:4px;font-size:.92rem;line-height:1.45;color:var(--g-ink-2)}
        .otp-steps li:before{content:counter(s);position:absolute;left:14px;top:14px;width:28px;height:28px;border-radius:50%;background:#10291c;color:#f6dc8f;font-weight:800;display:flex;align-items:center;justify-content:center;font-size:.9rem}
        .otp-steps b{color:var(--g-ink);font-size:1rem}
        .otp-samples{display:grid;gap:10px;margin:16px 0 0}
        .otp-samples div{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;font-size:.88rem;color:var(--g-ink-2)}
        .otp-calc{margin-top:36px}
        .otp-use{display:grid;gap:12px;margin-top:14px}
        @media(min-width:860px){.otp-use{grid-template-columns:repeat(3,1fr)}}
        .otp-use a{display:block;background:#fffaf0;border:1px solid var(--g-line-ink);border-radius:18px;padding:16px;text-decoration:none;color:var(--g-ink-2);font-size:.9rem;line-height:1.45}
        .otp-use a b{display:block;color:var(--g-ink);font-size:1rem;margin-bottom:4px}
        .otp-use a:hover{border-color:#d9ac4f}
        .otp-kind{margin-top:30px}
        .otp-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 14px;align-items:center;padding:13px 14px;border-top:1px solid var(--pp-border);color:inherit;text-decoration:none}
        .otp-row:first-child{border-top:none}
        a.otp-row:hover{background:var(--pp-paper)}
        .otp-t{font-weight:600}
        .otp-s{font-size:.82rem;color:var(--pp-muted)}
        .otp-r{text-align:right;display:flex;flex-direction:column;align-items:flex-end;gap:4px}
        @media(max-width:600px){.otp-row{grid-template-columns:minmax(0,1fr)}.otp-r{text-align:left;align-items:flex-start;flex-direction:row;flex-wrap:wrap;gap:6px 10px}}
        .otp-r > span:not(.g-otdtag){font-size:.78rem;color:var(--pp-muted)}
        .otp-table{width:100%;border-collapse:collapse;font-size:.92rem}
        .otp-table th,.otp-table td{padding:10px 8px;border-bottom:1px solid var(--pp-border);text-align:right}
        .otp-table th:first-child,.otp-table td:first-child{text-align:left}
        .otp-table th{font-size:.72rem;text-transform:uppercase;letter-spacing:.08em;color:var(--pp-muted);font-weight:600}
        .otp-table td{font-family:var(--font-mono);font-weight:500}
        .otp-table td:first-child{font-family:var(--font-body);font-weight:600}
        .otp-table td small{display:block;font-size:.72rem;color:var(--pp-muted);font-weight:400}
      `}</style>

      <section className="otp-how" aria-labelledby="otp-how-h">
        <h2 id="otp-how-h" className="gp-h2">How it works</h2>
        <ol className="otp-steps">
          <li>
            <b>We read the deal where the store posts it.</b>
            <span>Its own website or menu, every morning. Never a guess at a price it didn&apos;t post.</span>
          </li>
          <li>
            <b>We add the tax for that product, in that town.</b>
            <span>Illinois cannabis tax for the kind of product (10%, 20% or 25%), then state, county and city taxes for the store&apos;s address.</span>
          </li>
          <li>
            <b>You see the number you&apos;ll pay.</b>
            <span>On every deal card, list and deal page, in the same tag:</span>
          </li>
        </ol>
        <div className="otp-samples" aria-label="How the tag reads">
          <div><OtdTag value="$17.18" note="tax in" /><span>A deal with a price: the total at the counter.</span></div>
          <div><OtdTag value="$7.16" note="per $10 tag" /><span>A percent-off deal: what each $10 on the tag rings up.</span></div>
          <div><OtdTag value="$3.84–$4.36" note="per $10 tag" /><span>A storewide sale: a range, because flower, vapes and edibles are taxed differently.</span></div>
        </div>
      </section>

      <section className="otp-calc" aria-labelledby="otp-calc-h">
        <h2 id="otp-calc-h" className="gp-h2">Try any tag price</h2>
        <p className="gp-note">Standing in the store? Pick the town and the deal, type the price on the tag.</p>
        <OtdCityCalc />
      </section>

      <h2 className="gp-h2" style={{ marginTop: 40 }}>Today&apos;s deals, out the door</h2>
      {groups.length === 0 ? (
        <p className="gp-p" style={{ marginTop: 22 }}>
          No deal this morning states a single price we can add tax to. Most are percent-off deals; the table below shows what tax adds in each city.
        </p>
      ) : (
        groups.map((g) => (
          <section key={g.k} className="otp-kind">
            <h2 className="gp-h2">{KIND_LABEL[g.k]}</h2>
            <div className="gp-list">
              {g.rows.map(({ d, o }) => (
                <Link key={d.deal_id} href={`/deal/${d.deal_id}`} className="otp-row">
                  <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                    <span className="otp-t">{d.deal_title}</span>
                    <span className="otp-s">{storeName(d)}{d.city && !storeName(d).toLowerCase().includes(d.city.toLowerCase()) ? ` · ${d.city}` : ""} · {usd(o.shelf)} on the shelf</span>
                  </span>
                  <span className="otp-r">
                    <OtdTag value={usd(o.total)} note={o.each ? `${usd(o.each)} each` : "tax in"} />
                    <span>+{pct(o.rate)} tax</span>
                  </span>
                </Link>
              ))}
            </div>
            <StoreOverflowLinks stores={g.overflow} note={false} />
          </section>
        ))
      )}

      {pctTop.length > 0 && (
        <section className="otp-kind" style={{ marginTop: 40 }}>
          <h2 className="gp-h2">Percent-off deals: what a $10 tag rings up</h2>
          <p className="gp-note">
            Most deals are a percent off, with no price posted. Illinois taxes what you actually pay, so here&apos;s what each one
            turns a $10 tag into at that store, tax in. Multiply by the tag: a $40 tag costs four times this.
          </p>
          <div className="gp-list">
            {pctTop.map(({ d, ps }) => (
              <Link key={d.deal_id} href={`/deal/${d.deal_id}#out-the-door`} className="otp-row">
                <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                  <span className="otp-t">{d.deal_title}</span>
                  <span className="otp-s">{storeName(d)}{d.city && !storeName(d).toLowerCase().includes(d.city.toLowerCase()) ? ` · ${d.city}` : ""} · {Math.round(ps.pct)}% off</span>
                </span>
                <span className="otp-r">
                  <OtdTag value={usd(ps.low)} note="per $10 tag" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <h2 className="gp-h2" style={{ marginTop: 40 }}>What $40 on the shelf costs, city by city</h2>
      <p className="gp-note">Cheapest city first. Flower means under 35% THC; vapes and concentrates are taxed at the higher rate.</p>
      <div style={{ overflowX: "auto", border: "1px solid var(--pp-border)", borderRadius: 14, background: "var(--pp-surface)" }}>
        <table className="otp-table" style={{ minWidth: 520 }}>
          <thead>
            <tr><th>City</th><th>Flower</th><th>Vapes &amp; concentrates</th><th>Edibles</th></tr>
          </thead>
          <tbody>
            {eighth.map((r) => (
              <tr key={r.slug}>
                <td><Link href={`/city/${r.slug}`} style={{ color: "inherit" }}>{r.city}</Link></td>
                <td>{usd(Math.round(r.f * 100) / 100)}<small>+{pct(r.rates.flower)}</small></td>
                <td>{usd(Math.round(r.c * 100) / 100)}<small>+{pct(r.rates.concentrate)}</small></td>
                <td>{usd(Math.round(r.e * 100) / 100)}<small>+{pct(r.rates.edible)}</small></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="gp-h2" style={{ marginTop: 36 }}>How we figure it, and how we keep it right</h2>
      <p className="gp-p">
        We take the price the store posts, add Illinois&apos; cannabis excise for that kind of product (10% flower and pre-rolls,
        20% edibles, 25% vapes and concentrates), then state sales tax plus the city and county cannabis and sales taxes on top,
        the way the Illinois Department of Revenue stacks them. Rates last checked {TAX_RATES_LAST_UPDATED} against the
        Department&apos;s own rate-change notices (<a href="https://tax.illinois.gov/research/publications/bulletins/fy-2027-06.html" rel="nofollow noopener" target="_blank">cannabis</a>,{" "}
        <a href="https://tax.illinois.gov/research/publications/bulletins/fy-2027-14.html" rel="nofollow noopener" target="_blank">sales tax</a>), and
        again every quarter before local rates change. Percent-off deals don&apos;t post a shelf
        price, so we never guess one: we show what a $10 tag rings up instead, and every deal page has a box where you type
        the tag price.
      </p>
      <p className="gp-note">
        Medical card holders pay 1% instead. Infused pre-rolls and flower above 35% THC are taxed at 25%. The counter always has the final word.{" "}
        <Link href="/illinois-cannabis-tax-calculator">Try any price in the calculator →</Link>
      </p>
      {faq.map((f) => (
        <div key={f.q} style={{ marginTop: 18 }}>
          <h3 style={{ fontSize: "1rem", margin: "0 0 4px" }}>{f.q}</h3>
          <p className="gp-p" style={{ color: "var(--pp-body)" }}>{f.a}</p>
        </div>
      ))}
      <h2 className="gp-h2" style={{ marginTop: 36 }}>Use it</h2>
      <div className="otp-use">
        <Link href="/alerts"><b>Get it by email</b>Free Monday alerts carry the {brand.otd.name} on every deal.</Link>
        <Link href="/for-dispensaries"><b>Run a store?</b>See where your prices land out the door against the stores near you.</Link>
        <Link href="/developers"><b>Build with it</b>The open deal feed and AI data server include the {brand.otd.name}. Free to use with a link.</Link>
      </div>
    </GuideShell>
  );
}
