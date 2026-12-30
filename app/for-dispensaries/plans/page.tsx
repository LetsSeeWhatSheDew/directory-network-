// app/for-dispensaries/plans/page.tsx: the three paid plans, simple on top,
// every detail below (Matthew, Dec 29, 2026: "simplistic, but heavily
// detailed information on what each Tier is"). The words live in
// lib/storePlans.ts so this page, /for-dispensaries and the report agree.
import type { Metadata } from "next";
import Link from "next/link";
import GuideShell from "../../components/GuideShell";
import { GUIDE_EXTRA_CSS } from "../../guides/GuideParts";
import { brand } from "../../../lib/brand";
import { PLANS, PLAN_TABLE, PLAN_TABLE_NOTE, EVERY_PLAN, NO_PLAN, PLANS_FROM, COMING, COMING_NOTE } from "../../../lib/storePlans";

export const metadata: Metadata = {
  title: `Market Report Plans for Dispensaries — From $${PLANS_FROM} a Month`,
  description:
    `Two plans for Central Illinois dispensaries: ${PLANS[0].name} ($${PLANS[0].price}/mo, one store) and ${PLANS[1].name} ($${PLANS[1].price}/mo, up to 3 stores), each with a quarterly call. First report free. Nobody pays to rank, including subscribers.`,
  alternates: { canonical: `${brand.url}/for-dispensaries/plans` },
};

const FAQ: { q: string; a: string; link?: { href: string; label: string } }[] = [
  {
    q: "Which plan is right for us?",
    a: "One store: Market Watch. Two or three stores, or one store that wants its own question answered every month: Market Intelligence. Start with the free report either way.",
  },
  {
    q: "What does a report look like?",
    a: "Like the sample: one real Peoria-area store's report, with every store name hidden. Yours names the stores.",
    link: { href: "/for-dispensaries/sample-report", label: "See the sample report" },
  },
  { q: "Can we switch plans?", a: "Yes. A change starts with the next month." },
  { q: "How do we pay?", a: "By invoice, once a month, paid by ACH or business check through your usual vendor setup (we send a W-9 and fill in your vendor forms). No card on file and no long-term contract: a short service agreement, signed before the first invoice, month to month. Cancel any time with the notice the agreement sets." },
  { q: "We have more than three stores.", a: "Email hi@puffprice.com and we'll quote it." },
  {
    q: "Do you need our sales data or a login to our system?",
    a: "No. Everything comes from what stores post publicly: their own websites and menus. Nothing to install, nothing to connect.",
  },
  {
    q: "Will subscribing get our deals seen more?",
    a: "No. Nobody pays to rank, including subscribers. Your deals show up exactly where they would anyway, and so does everyone else's.",
    link: { href: "/how-we-rank", label: "How we rank" },
  },
];

const CSS = `
.pl-free{margin:14px 0 4px;padding:12px 14px;border:1px solid var(--pp-border,#e4d9c3);border-left:4px solid #C9A24A;border-radius:10px;background:var(--pp-surface,#fffaf0);font-size:15px;line-height:1.5}
.pl-inbox{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;margin:8px 0 4px}
.pl-mail{border:1px solid var(--pp-border,#e4d9c3);border-radius:12px;background:var(--pp-surface,#fffaf0);padding:12px 14px}
.pl-mail h3{margin:0 0 2px;font-size:16px}
.pl-mail .pl-when{margin:0 0 8px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--pp-muted,#6b6455)}
.pl-mail ul{margin:0;padding-left:18px;font-size:14.5px;line-height:1.5}
.pl-mail li{margin:3px 0}
.pl-sample{display:inline-block;font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;padding:2px 8px;border-radius:999px;background:#10291C;color:#F3E9CF;margin-bottom:6px}
.pl-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:14px;margin:6px 0 4px}
.pl-card{display:flex;flex-direction:column;gap:8px;border:1px solid rgba(16,32,26,.14);border-radius:20px;padding:20px;background:#FFFAF0}
.pl-card.pick{border:2px solid #D9AC4F;background:#FFF5DC}
.pl-name{font-size:.75rem;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#7A5214;margin:0}
.pl-price{font-family:var(--font-gold-display),Georgia,serif;font-size:2.4rem;line-height:1;font-weight:700;color:#10291C;margin:0}
.pl-price small{font-family:var(--font-body),sans-serif;font-size:.9rem;font-weight:600;color:var(--pp-muted)}
.pl-promise{font-family:var(--font-gold-display),Georgia,serif;font-size:1.25rem;line-height:1.2;color:#1F4A33;margin:0}
.pl-one{margin:0;font-size:.95rem;line-height:1.45;color:var(--pp-ink)}
.pl-best{margin:0;font-size:.86rem;line-height:1.45;color:var(--pp-muted)}
.pl-more{margin-top:auto;padding-top:4px;font-weight:700;font-size:.92rem}
.pl-tag{align-self:flex-start}
.pl-detail{margin-top:30px;padding-top:6px;border-top:1px solid var(--pp-border)}
.pl-detail .gp-h2{margin-top:14px}
.pl-k{font-weight:700;color:var(--pp-ink)}
.pl-detail .gp-ul{list-style:disc}
.pl-detail .pl-promise{margin-bottom:8px}
.pl-table td,.pl-table th{text-align:center}
.pl-table td:first-child,.pl-table th:first-child{text-align:left}
.pl-yes{color:#1F4A33;font-weight:800}
.pl-no{color:var(--pp-muted)}
.pl-pickcol{background:#FFF5DC}
@media (max-width:520px){.pl-table{font-size:.8rem}.pl-table th,.pl-table td{padding:8px 4px}}
@media print{.pl-card,.pl-detail{break-inside:avoid}}
`;

function Cell({ v }: { v: boolean | string }) {
  if (v === true) return <span className="pl-yes" aria-label="Included">✓</span>;
  if (v === false) return <span className="pl-no" aria-label="Not included">—</span>;
  return <>{v}</>;
}

export default function PlansPage() {
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
  const pickIdx = PLANS.findIndex((p) => p.pick);

  return (
    <GuideShell
      crumbs={[{ href: "/for-dispensaries", label: "For dispensaries" }]}
      eyebrow="Plans"
      title="Market reports, two ways."
      lede={<>Start with one free report for one store of your choice (one per owner group), whichever plan you pick later. Paying never changes where anyone&apos;s deals show up, including yours.</>}
      jsonLd={faqLd}
    >
      <style>{GUIDE_EXTRA_CSS + CSS}</style>

      <div className="pl-cards">
        {PLANS.map((p) => (
          <div key={p.id} className={`pl-card${p.pick ? " pick" : ""}`}>
            {p.pick ? <span className="gp-pill pl-tag">Our pick for one store</span> : null}
            <p className="pl-name">{p.name}</p>
            <p className="pl-price">${p.price}<small> a month</small></p>
            <p className="pl-promise">{p.promise}</p>
            <p className="pl-one">{p.oneLine}</p>
            <p className="pl-best">Best for: {p.bestFor}</p>
            <a className="pl-more" href={`#${p.id}`}>What&apos;s in it ↓</a>
          </div>
        ))}
      </div>
      <p className="gp-note">Billed by invoice, month to month. More than three stores? Email hi@puffprice.com.</p>
      <p className="pl-free">
        <b>Your first store report is free: one report, once, for the store you pick</b> (one per owner, however many stores you run). It&apos;s built like a {PLANS[0].name} report. A plan keeps it coming every month, with a Monday briefing on up to five nearby stores you choose to watch and a call with us every quarter.
      </p>

      {/* Round 13 (Dec 29, 2026; GPT-1's mock-ups, all four agreed): show what arrives, with made-up stores and numbers, labeled. */}
      <h2 className="gp-h2">What lands in your inbox</h2>
      <div className="pl-inbox">
        <div className="pl-mail">
          <span className="pl-sample">Sample · made-up stores and numbers</span>
          <h3>The monthly report</h3>
          <p className="pl-when">The first week of each month · prices tax in</p>
          <ul>
            <li>Your cheapest eighth, tax in: $24.10. 3rd lowest of the 9 store menus we read within 15 miles.</li>
            <li>Store B&apos;s cheapest 1g cart went to $31.40 tax in, from $35.90.</li>
            <li>Your page on PuffPrice: 31 visitors, 4 taps to open your menu, 4 for directions.</li>
          </ul>
        </div>
        <div className="pl-mail">
          <span className="pl-sample">Sample · made-up stores and numbers</span>
          <h3>The Monday briefing</h3>
          <p className="pl-when">Every Monday · prices tax in</p>
          <ul>
            <li>Store C&apos;s &ldquo;25% off all flower&rdquo;: we first saw it on its own site Friday, and it was still there when we checked Monday at 9 AM.</li>
            <li>Store A&apos;s 100mg gummies: $9.94, the lowest near you again this week.</li>
            <li>Your 5 watched stores: 2 changed a shelf price on the same product this week; 1 deal wasn&apos;t seen this week.</li>
          </ul>
        </div>
      </div>
      <p className="gp-note">
        Want to see a real one? The <Link href="/for-dispensaries/sample-report">public sample report</Link> is built from a real menu read, names hidden, and ends with a real Monday briefing.
      </p>

      <h2 className="gp-h2">Side by side</h2>
      <div className="gp-table-wrap">
        <table className="gp-table pl-table">
          <thead>
            <tr>
              <th scope="col">What you get</th>
              {PLANS.map((p, i) => (
                <th key={p.id} scope="col" className={i === pickIdx ? "pl-pickcol" : undefined}>{p.name.replace("Market ", "")}<br />${p.price}/mo</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PLAN_TABLE.map((r) => (
              <tr key={r.row}>
                <td>{r.row}</td>
                {r.cells.map((c, i) => (
                  <td key={i} className={i === pickIdx ? "pl-pickcol" : undefined}><Cell v={c} /></td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="gp-note">{PLAN_TABLE_NOTE}</p>

      {PLANS.map((p) => (
        <section key={p.id} id={p.id} className="pl-detail" aria-labelledby={`${p.id}-h`}>
          <h2 className="gp-h2" id={`${p.id}-h`}>{p.name}: ${p.price} a month</h2>
          <p className="pl-promise">{p.promise}</p>
          <p className="gp-p"><span className="pl-k">Best for:</span> {p.bestFor} <span className="pl-k">Covers:</span> {p.locations}.</p>
          {p.plus ? <p className="gp-p pl-k">{p.plus}</p> : <p className="gp-p pl-k">What you get:</p>}
          <ul className="gp-ul">
            {p.includes.map((x) => <li key={x}>{x}</li>)}
          </ul>
          <p className="gp-p"><span className="pl-k">What you&apos;ll know:</span> {p.know}</p>
          <p className="gp-p"><span className="pl-k">How it arrives:</span> {p.delivery}</p>
        </section>
      ))}

      <section className="pl-detail" aria-labelledby="coming-h">
        <h2 className="gp-h2" id="coming-h">Coming to both plans</h2>
        <p className="gp-p">We started reading every product on the menus we can read on December 30, 2026. From that, we&apos;re building:</p>
        <ul className="gp-ul">
          {COMING.map((c) => <li key={c.what}><b>{c.what}.</b> {c.detail}</li>)}
        </ul>
        <p className="gp-note">{COMING_NOTE}</p>
      </section>

      <section className="pl-detail" aria-labelledby="every-h">
        <h2 className="gp-h2" id="every-h">In every plan</h2>
        <ul className="gp-ul">
          {EVERY_PLAN.map((x) => <li key={x}>{x}</li>)}
        </ul>
      </section>

      <section className="pl-detail" aria-labelledby="none-h">
        <h2 className="gp-h2" id="none-h">What no plan includes</h2>
        <p className="gp-p">So nobody pays for the wrong thing:</p>
        <div className="gp-table-wrap">
          <table className="gp-table">
            <tbody>
              {NO_PLAN.map((n) => (
                <tr key={n.what}><td className="pl-k">{n.what}</td><td>{n.why}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="pl-detail" aria-labelledby="faq-h">
        <h2 className="gp-h2" id="faq-h">Questions stores ask</h2>
        <div className="gp-list">
          {FAQ.map((f) => (
            <details key={f.q} className="gp-row" style={{ display: "block" }}>
              <summary className="gp-row-title" style={{ cursor: "pointer" }}>{f.q}</summary>
              <p className="gp-p" style={{ margin: "8px 0 0" }}>
                {f.a}
                {f.link && <> <Link href={f.link.href}>{f.link.label} →</Link></>}
              </p>
            </details>
          ))}
        </div>
      </section>

      <div className="gp-cta">
        <b>Start with the free report.</b>
        <span>Find your store and claim it, and we&apos;ll send your private report link. Rather talk first? We&apos;ll walk you through the sample report in 15 minutes, no commitment: email hi@puffprice.com.</span>
        <Link href="/for-dispensaries#find-your-store" style={{ background: "var(--pp-btn)", color: "var(--pp-btn-fg)", border: "1px solid var(--pp-btn-border)", fontWeight: 700, padding: "10px 16px", borderRadius: 10, textDecoration: "none", alignSelf: "flex-start" }}>Find your store</Link>
      </div>
    </GuideShell>
  );
}
