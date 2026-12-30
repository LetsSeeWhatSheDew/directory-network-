// app/for-dispensaries/[slug]/page.tsx — one store's private report (traffic,
// live deals, links to its market report). Opens only from a signed link
// (?k=…[&e=…], lib/storeLink.ts); anything else gets LockedReport and no data.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import GuideShell from "../../components/GuideShell";
import { brand } from "../../../lib/brand";
import { getRegionStores, getFeatureRows, FEATURE_LABEL, type Feature } from "../../../lib/waysToBuy";
import { getDealIndex } from "../../../lib/dealIndex";
import { getStoreTraffic } from "../../../lib/traffic";
import { COUNTING_SINCE, COUNTING_SINCE_LABEL } from "../../../lib/analyticsDb";
import { verifyStoreLink, storeLinkQuery, firstParam } from "../../../lib/storeLink";
import LockedReport from "../LockedReport";

// Per request: the page depends on the link's signature, so a verified render
// must never be cached and served for the bare path.
export const dynamic = "force-dynamic";
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hnbjufmtmrhexmdrfubw.supabase.co";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  return {
    title: "Store deal report",
    robots: { index: false, follow: false },
    // Keep the private link out of Referer headers on the way out.
    referrer: "same-origin",
    alternates: { canonical: `${brand.url}/for-dispensaries/${slug}` },
  };
}

type Obs = { deal_id: string; event: string; observed_day: string; title: string | null; discount_pct: number | null };

export default async function StoreReport({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const k = firstParam(sp.k);
  const e = firstParam(sp.e);
  const access = await verifyStoreLink(slug, k, e);
  if (access !== "ok") return <LockedReport slug={slug} result={access} />;
  const q = storeLinkQuery({ k: k!, e });
  const stores = await getRegionStores();
  const store = stores.find((s) => s.slug === slug);
  if (!store) notFound();
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  // eslint-disable-next-line react-hooks/purity -- server component; rendered per request, so "now" is the request time
  const since = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const [obsRes, liveRes, features, index, traffic] = await Promise.all([
    fetch(`${SUPABASE_URL}/rest/v1/deal_observations?select=deal_id,event,observed_day,title,discount_pct&project_tag=eq.green&listing_slug=eq.${slug}&observed_day=gte.${since}&limit=2000`, { headers: { apikey: anon, Authorization: `Bearer ${anon}` }, next: { revalidate: 3600 } }),
    fetch(`${SUPABASE_URL}/rest/v1/deals?select=id,title,discount_value,discount_unit,verified_at&project_tag=eq.green&is_active=eq.true&listing_slug=eq.${slug}`, { headers: { apikey: anon, Authorization: `Bearer ${anon}` }, next: { revalidate: 3600 } }),
    getFeatureRows(),
    getDealIndex(),
    getStoreTraffic(slug, 30),
  ]);
  const trafficTotal = traffic
    ? traffic.views + traffic.dealViews + traffic.directions + traffic.calls + traffic.websiteOrOrder + traffic.qrScans
    : 0;
  // eslint-disable-next-line react-hooks/purity -- server component; rendered per request, so "now" is the request time
  const windowDays = Math.max(1, Math.min(30, Math.ceil((Date.now() - new Date(`${COUNTING_SINCE}T00:00:00-05:00`).getTime()) / 86400000)));
  const obs: Obs[] = obsRes.ok ? await obsRes.json() : [];
  const live: Array<{ id: string; title: string; discount_value: number | null; discount_unit: string | null; verified_at: string | null }> = liveRes.ok ? await liveRes.json() : [];
  const distinct = new Map<string, Obs>();
  for (const o of obs) if (o.deal_id) distinct.set(o.deal_id, o);
  const pcts = live.filter((d) => d.discount_unit === "percent" && d.discount_value).map((d) => Number(d.discount_value));
  const myAvg = pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : null;
  const cityRow = index.latest.find((c) => c.city === store.city);
  const mine = features.filter((f) => f.listing_slug === slug);
  const all: Feature[] = ["drive_thru", "medical", "order_ahead", "curbside"];
  const missing = all.filter((f) => !mine.some((m) => m.feature === f));

  return (
    <GuideShell
      crumbs={[{ href: "/for-dispensaries", label: "For dispensaries" }]}
      eyebrow={`Store report · ${store.city}`}
      title={store.name}
      lede={<>Your deals on PuffPrice, and how shoppers used your page in the last 30 days. We read your deals from your own website. <Link href={`/dispensary/${slug}`}>Your public page →</Link> · <Link href={`/for-dispensaries/${slug}/market-report${q}`}>Your free market report →</Link> · <Link href={`/for-dispensaries/${slug}/card${q}`}>Your counter card →</Link></>}
    >
      <div className="gp-grid" style={{ marginTop: 22 }}>
        <div className="gp-card"><span>Your deals on PuffPrice now</span><span className="gp-big">{live.length}</span><span>{cityRow ? `All of ${store.city}: ${cityRow.deals_live} ${cityRow.deals_live === 1 ? "deal" : "deals"} at ${cityRow.stores_with_deals} ${cityRow.stores_with_deals === 1 ? "store" : "stores"}` : ""}</span></div>
        <div className="gp-card"><span>Your average discount</span><span className="gp-big">{myAvg != null ? `${myAvg}%` : "—"}</span><span>{cityRow?.avg_discount_pct != null ? `${store.city} average: ${cityRow.avg_discount_pct}%` : ""}</span></div>
        <div className="gp-card"><span>Deals in the last 30 days</span><span className="gp-big">{distinct.size}</span><span>different deals we listed for your store</span></div>
      </div>

      <h2 className="gp-h2">How shoppers used your page (last 30 days)</h2>
      {traffic && trafficTotal > 0 ? (
        <>
          <div className="gp-grid">
            <div className="gp-card"><span>Views of your store page</span><span className="gp-big">{traffic.views.toLocaleString("en-US")}</span><span>{traffic.dealViews > 0 ? `plus ${traffic.dealViews.toLocaleString("en-US")} ${traffic.dealViews === 1 ? "view" : "views"} of your deals` : ""}</span></div>
            <div className="gp-card"><span>Visitors (counted by browser)</span><span className="gp-big">{traffic.uniqueVisitors.toLocaleString("en-US")}</span><span>opened your store page or one of your deals</span></div>
            <div className="gp-card"><span>Taps for directions</span><span className="gp-big">{traffic.directions.toLocaleString("en-US")}</span><span /></div>
            <div className="gp-card"><span>Taps to call</span><span className="gp-big">{traffic.calls.toLocaleString("en-US")}</span><span /></div>
            <div className="gp-card"><span>Taps to your website or menu</span><span className="gp-big">{traffic.websiteOrOrder.toLocaleString("en-US")}</span><span /></div>
            <div className="gp-card"><span>Counter card QR scans</span><span className="gp-big">{traffic.qrScans.toLocaleString("en-US")}</span><span /></div>
          </div>
          <p className="gp-note">
            {windowDays < 30 ? `We started counting on ${COUNTING_SINCE_LABEL}, so this covers ${windowDays} day${windowDays === 1 ? "" : "s"}, not 30. ` : ""}
            We count these on our own servers and leave out bots and anyone with Do Not Track turned on. A tap shows interest; it isn&apos;t a store visit or a sale. Updated every hour.
          </p>
        </>
      ) : (
        <p className="gp-p">
          We started counting on {COUNTING_SINCE_LABEL}. {traffic ? "No visits to your page yet." : "These numbers aren't available right now."} Views, taps and counter card QR scans show up here as shoppers use your page.
        </p>
      )}

      <h2 className="gp-h2">Your deals we list now</h2>
      {live.length ? (
        <div className="gp-list">
          {live.map((d) => (
            <div key={d.id} className="gp-row"><span className="gp-row-main"><span className="gp-row-title">{d.title}</span><span className="gp-row-sub">{d.verified_at ? `Checked ${new Date(d.verified_at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/Chicago" })}` : ""}</span></span></div>
          ))}
        </div>
      ) : (
        <p className="gp-p">None right now. If you&apos;re running deals we don&apos;t show, they may be on a part of your site we can&apos;t read yet. Send us the link and we&apos;ll add them.</p>
      )}

      <h2 className="gp-h2">Counter card</h2>
      <p className="gp-p">A free 4×6 card for your store. It reads &ldquo;This store&apos;s posted deals, on your phone,&rdquo; and its QR code opens your PuffPrice page with your deals at the top. It prints two to a letter-size sheet.</p>
      <p className="gp-p">Before you print it: your compliance contact approves the card, where its QR code leads, and the spot in your store where it goes. Your store also sends the state written notice naming PuffPrice at least 3 business days before the card goes out.</p>
      <p className="gp-p"><Link href={`/for-dispensaries/${slug}/card${q}`} style={{ fontWeight: 700, color: "var(--pp-signal-ink)" }}>Print your counter card →</Link></p>

      <h2 className="gp-h2">How shoppers can buy from you</h2>
      <p className="gp-p">What we found on your website, with a link to where we saw it.</p>
      {mine.length ? (
        <ul className="gp-p" style={{ paddingLeft: 18 }}>
          {mine.map((m) => <li key={m.feature}><b>{FEATURE_LABEL[m.feature]}</b> — {m.status === "no" ? "your site says you don't offer it" : m.evidence} (<a href={m.source_url} target="_blank" rel="nofollow noopener noreferrer">where we saw it</a>)</li>)}
        </ul>
      ) : <p className="gp-p">We haven&apos;t found any on your website yet.</p>}
      {missing.length > 0 && <p className="gp-note">{missing.length === 1 ? `We didn't see ${FEATURE_LABEL[missing[0]].toLowerCase()} listed on your website. If you offer it, add it to your site and ` : `We didn't see these listed on your website: ${missing.map((m) => FEATURE_LABEL[m].toLowerCase()).join(", ")}. If you offer any of them, add them to your site and `}<Link href="/claim">let us know</Link>.</p>}
    </GuideShell>
  );
}
