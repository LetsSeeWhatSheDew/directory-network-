// app/sale-days/page.tsx — one hub for every dispensary sale day PuffPrice
// tracks (lib/events.ts SALE_EVENTS): soonest first, then the ones already
// past with their next date. Date-aware on every render (Central Time).
import type { Metadata } from "next";
import Link from "next/link";
import GuideShell from "../components/GuideShell";
import { brand } from "../../lib/brand";
import { saleDaysByDate, nextOccurrence, dateLabelOf, type EventPhase } from "../../lib/events";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Dispensary Sale Days in Central Illinois: Dates and Deals",
  description:
    "New Year's, 4/20, 7/10 and Green Wednesday: when each dispensary sale day falls, and one page per day with every Central Illinois deal we find on the stores' own sites.",
  alternates: { canonical: `${brand.url}/sale-days` },
};

function status(phase: EventPhase, days: number): string {
  if (phase === "today") return "Today";
  if (phase === "upcoming") return days === 1 ? "Tomorrow" : `In ${days} days`;
  return "Passed";
}

export default function SaleDaysPage() {
  const rows = saleDaysByDate();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Central Illinois dispensary sale days",
    itemListElement: rows.map((r, i) => ({ "@type": "ListItem", position: i + 1, name: r.ev.name, url: `${brand.url}${r.ev.path}` })),
  };
  return (
    <GuideShell
      crumbs={[{ href: "/deals/all", label: "Deals" }]}
      eyebrow="Sale days"
      title="Dispensary sale days"
      lede={
        <>
          A few days a year, most stores run their biggest sales. Each one gets its own page: before the day, any deal a store has already posted for it;
          that morning, every deal we find on the stores&apos; own sites, biggest saving first.
        </>
      }
      jsonLd={jsonLd}
    >
      <style>{`
        .sd-list{display:grid;gap:12px;margin-top:8px}
        .sd-card{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 14px;align-items:center;padding:16px 18px;border:1px solid rgba(16,32,26,.14);border-radius:18px;background:#FFFAF0;color:inherit;text-decoration:none}
        a.sd-card:hover{border-color:#D9AC4F}
        .sd-card b{font-family:var(--font-gold-display),Georgia,serif;font-size:1.45rem;line-height:1.1;color:#1F4A33}
        .sd-card .sd-when{grid-column:1;font-size:.92rem;color:var(--pp-body)}
        .sd-card .sd-what{grid-column:1 / -1;font-size:.86rem;color:var(--pp-muted);line-height:1.45}
        .sd-tag{grid-row:1;grid-column:2;font-size:.78rem;font-weight:800;padding:5px 10px;border-radius:999px;background:#10291C;color:#F6DC8F;white-space:nowrap}
        .sd-tag.past{background:#EADCBD;color:#3C4A40}
      `}</style>
      <div className="sd-list">
        {rows.map(({ ev, phase, days }) => (
          <Link key={ev.id} href={ev.path} className="sd-card">
            <b>{ev.name}</b>
            <span className={`sd-tag${phase === "past" ? " past" : ""}`}>{status(phase, days)}</span>
            <span className="sd-when">
              {phase === "past" ? <>Was {ev.dateLabel}. Next: {dateLabelOf(nextOccurrence(ev))}</> : ev.dateLabel}
            </span>
            <span className="sd-what">{ev.what}</span>
          </Link>
        ))}
      </div>
      <h2 className="gp-h2">Every other day</h2>
      <p className="gp-p">
        Stores post deals all year. <Link href="/deals/all">Today&apos;s deals</Link> are re-checked every morning, and the{" "}
        <Link href="/price-check">monthly Price Check</Link> shows what an eighth, a cart and gummies cost in each town.
      </p>
      <p className="gp-note">Independent. Nobody pays us to rank. 21+.</p>
    </GuideShell>
  );
}
