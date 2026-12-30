// app/for-dispensaries/page.tsx — the pitch for store managers, plus the
// "Find your store" list. Each store's report is private (a signed link we
// send after a claim, lib/storeLink.ts), so the list leads to the claim form.
// Every number here is computed from the DB at render; nothing hardcoded.
import { getCheapestBoard } from "../../lib/menuPrices";
import type { Metadata } from "next";
import Link from "next/link";
import GuideShell from "../components/GuideShell";
import StoreAvatar from "../components/StoreAvatar";
import { brand } from "../../lib/brand";
import { storeImageUrl } from "../../lib/storeImage";
import { getRegionStores, REGION_CITIES } from "../../lib/waysToBuy";
import { PLANS, PLANS_FROM } from "../../lib/storePlans";

export const revalidate = 3600;

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hnbjufmtmrhexmdrfubw.supabase.co";

export const metadata: Metadata = {
  title: "For Dispensaries — See How Your Prices Compare Locally, First Report Free",
  description:
    "Central Illinois dispensaries: we list the deals we can check on your own site, free, link shoppers to your own menu, and fix mistakes fast. Nobody can pay to rank, including you.",
  alternates: { canonical: `${brand.url}/for-dispensaries` },
};

/** Live deals in the region right now (the same view shoppers' pages read). */
async function getLiveDeals(): Promise<Array<{ listing_slug: string | null; city: string | null }>> {
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  try {
    const r = await fetch(
      `${SUPABASE_URL}/rest/v1/active_deals_with_listings?select=listing_slug,city&limit=2000`,
      { headers: { apikey: anon, Authorization: `Bearer ${anon}` }, next: { revalidate: 3600, tags: ["deals"] } }
    );
    const rows = r.ok ? await r.json() : [];
    return Array.isArray(rows) ? rows.filter((d) => REGION_CITIES.includes(String(d.city || ""))) : [];
  } catch {
    return [];
  }
}

const FAQ: { q: string; a: string; link?: { href: string; label: string } }[] = [
  {
    q: "Where do your deals come from? Did we agree to this?",
    a: "We only read what you already publish for shoppers: the deals and specials pages and the online menu on your own website. We never use aggregators and never log in to anything. Every deal links back to your site. If we get something wrong, we fix it, usually within one business day. If you'd rather not be listed, email hi@puffprice.com and we'll take your deals down.",
  },
  {
    q: "Can we pay to rank higher?",
    a: "No. Not with money, ads or a partnership, and that includes you. Deals are ordered by the deal itself: the size of the saving, then freshness. Each list also shows only a few deals per store so a long specials page can't bury a smaller shop. Your store page always shows all of them.",
    link: { href: "/how-we-rank", label: "How we rank" },
  },
  {
    q: "How often do you check our site?",
    a: "Several times a day. A deal we can't find again shows as \"check pending\" after three days and comes down after seven, or as soon as we can check it once you tell us it's over.",
  },
  {
    q: "Something's wrong or missing. How do we fix it?",
    a: "Use the claim form or email hi@puffprice.com with the page on your site that shows the change. We check it and update it, usually within one business day.",
    link: { href: "/claim", label: "Claim your listing" },
  },
  {
    q: "How does PuffPrice make money?",
    a: `Shoppers never pay to see deals. Stores can buy a market report plan, from $${PLANS_FROM} a month: a private read on how your deals and prices stack up against the stores around you, with the first report free. Being listed stays free, and nobody can buy position, including you.`,
    link: { href: "/for-dispensaries/plans", label: "See the plans" },
  },
];

export default async function ForDispensariesPage() {
  const [stores, live, board] = await Promise.all([getRegionStores(), getLiveDeals(), getCheapestBoard()]);
  const menus = board.stores;
  const cities = new Set(stores.map((s) => s.city)).size;
  const storesWithDeals = new Set(live.map((d) => d.listing_slug).filter(Boolean)).size;
  const prices = PLANS.map((p) => `$${p.price}`);
  const priceWords = prices.length > 1 ? `${prices.slice(0, -1).join(", ")} or ${prices[prices.length - 1]}` : prices.join("");

  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };

  return (
    <GuideShell
      eyebrow="For dispensaries"
      title="See how your prices compare locally. First report free."
      lede={
        <>
          {/* Round 14 (Dec 29-30, 2026; GPT-1): lead with market intelligence; taps are supporting evidence. */}
          We compare the deals and shelf prices we can check on local dispensaries&apos; own websites, so you can see what nearby stores are
          running and how their prices compare. We can read shelf-price menus at {menus} of {stores.length} stores today, and every report names
          the ones it includes. Nobody pays to rank, including you. Your first report is free (one per owner); ongoing plans are {priceWords} a month.
        </>
      }
      jsonLd={faqLd}
    >
      <h2 className="gp-h2">What we read, and what shoppers see</h2>
      <div className="gp-grid">
        <div className="gp-card"><span>Stores tracked</span><span className="gp-big">{stores.length}</span><span>in {cities} Central Illinois cities, deals checked several times a day on their own sites</span></div>
        <div className="gp-card"><span>Stores with deals live</span><span className="gp-big">{storesWithDeals}</span><span>{live.length} deals right now</span></div>
        <div className="gp-card"><span>Menus we can read</span><span className="gp-big">{menus}</span><span>for shelf-price comparisons; the rest load in ways we can&apos;t read yet</span></div>
      </div>
      <p className="gp-p" style={{ marginTop: 14 }}>
        {/* Dec 30, 2026 (GPT-2): the first screen says the benefit; ranking detail lives in the FAQ and How We Rank. */}
        Your private report shows how your deals and listed prices compare with nearby stores. Shoppers see the deals we find on your own
        website, with the Puff Price (tax in) wherever we have a price to work it out. Every store follows the same ranking rules
        (<Link href="/how-we-rank">how we rank</Link>); nobody can buy a higher position. Menu links take shoppers to your own site
        (&ldquo;Order on their menu&rdquo;); PuffPrice never takes orders or payments.
        <b> Your private report also shows taps to your menu, directions and phone. We count taps, not confirmed store visits or sales.</b>
      </p>

      <h2 className="gp-h2">What&apos;s free, and what isn&apos;t</h2>
      <p className="gp-p">
        Being listed is free, and nobody can buy position. What stores can buy is a private market report: how your deals and
        shelf prices compare with the stores within 15 miles (prices only where we can read the menu). Two plans, each with a call with us every quarter, billed by invoice, month to month.
        Your first report is free. Find your store below and claim it; we&apos;ll send your private report link.
      </p>
      <div className="gp-grid">
        {PLANS.map((p) => (
          <Link key={p.id} href={`/for-dispensaries/plans#${p.id}`} className="gp-card">
            <span>{p.name}{p.pick ? " · our pick for one store" : ""}</span>
            <span className="gp-big">${p.price}<span style={{ fontSize: ".9rem" }}> a month</span></span>
            <b>{p.promise}</b>
            <span>{p.oneLine}</span>
          </Link>
        ))}
      </div>
      <p className="gp-p" style={{ marginTop: 12 }}>
        <Link href="/for-dispensaries/plans">Everything in each plan, side by side →</Link>
      </p>
      <p className="gp-p">
        <Link href="/for-dispensaries/sample-report">See a real sample report →</Link> A real report from public menu prices, store names hidden, with clearly labeled example numbers for visits and taps.
      </p>

      <h2 className="gp-h2">Four free things that help</h2>
      <div className="gp-grid">
        <div className="gp-card"><b>1. Keep deals current on your site</b><span>We check your deals page several times a day. When a change shows on your site and we can read it, it shows here after that read.</span></div>
        <div className="gp-card"><b>2. Tell us when you add something</b><span>Drive-thru, curbside or medical: <Link href="/claim">send us the page</Link> that says so and we&apos;ll list it, usually within one business day.</span></div>
        <div className="gp-card"><b>3. A counter card for your store</b><span>A free 4×6 card with a code to your own page, your deals first. Yours is on your private report, or print the <Link href="/for-dispensaries/card">general card</Link>. Your compliance contact approves the card and picks the spot in your public access area; under 68 Ill. Adm. Code 1291.335 the store gives the state written notice at least three business days before it goes up.</span></div>
        <div className="gp-card"><b>4. Run a two-week tally</b><span>Want proof beyond taps? Your staff ask &ldquo;Did you find us through Puff Price?&rdquo; and tick a <Link href="/for-dispensaries/tally">one-page tally sheet</Link>. We put it next to your taps.</span></div>
      </div>

      <h2 className="gp-h2" id="find-your-store">Find your store</h2>
      <p className="gp-note">
        Your first private market report is free: one report for one location of your choice, per owner group. It shows your deals and discounts against nearby stores, listed shelf prices where we can read the
        menus, and exactly which stores were included. It also shows your page on PuffPrice and taps to your menu, directions and phone (not
        confirmed visits or sales). Find your store below and claim your free report; ongoing reports are {priceWords} a month.
      </p>
      <div className="gp-list">
        {stores.map((s) => (
          <Link key={s.slug} href={`/claim/${s.slug}`} className="gp-row">
            <StoreAvatar src={storeImageUrl(s.logo_url, s.slug)} name={s.name} size={36} />
            <span className="gp-row-main"><span className="gp-row-title">{s.name}</span><span className="gp-row-sub">{s.city}</span></span>
            <span className="gp-src">Claim it, get your free report →</span>
          </Link>
        ))}
      </div>

      <h2 className="gp-h2">Questions stores ask</h2>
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

      <div className="gp-cta">
        <b>Something missing or wrong?</b>
        <span>Send us the page on your site that shows it (a new deal, a drive-thru, medical sales) and we&apos;ll check it and update it, usually within one business day. Or email hi@puffprice.com.</span>
        <Link href="/claim" style={{ background: "var(--pp-btn)", color: "var(--pp-btn-fg)", border: "1px solid var(--pp-btn-border)", fontWeight: 700, padding: "10px 16px", borderRadius: 10, textDecoration: "none", alignSelf: "flex-start" }}>Claim your listing</Link>
      </div>
    </GuideShell>
  );
}
