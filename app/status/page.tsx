// app/status/page.tsx — "Is PuffPrice up to date?" Every Central Illinois
// store, when we last saw a deal on its own site, how we read it, and what's
// live now. The banner tells the truth about freshness: if the morning check
// didn't run, this page says so. Data: master_listings, the live deals view,
// deal_observations (the daily log) and scraper_runs (every check, read
// server-side with the service key; the section hides if that key is
// missing). No invented timestamps, no raw error text.
import type { Metadata } from "next";
import Link from "next/link";
import GuideShell from "../components/GuideShell";
import StoreAvatar from "../components/StoreAvatar";
import { brand } from "../../lib/brand";
import { storeImageUrl } from "../../lib/storeImage";
import { getRegionStores } from "../../lib/waysToBuy";
import {
  getScraperRuns,
  checkerName,
  runStatusWords,
  publicPhrase,
  durationWords,
  storeOk,
  lastGoodCheckBySlug,
  latestGoodRun,
  noDealsReasonBySlug,
  type ScraperRun,
} from "../../lib/scraperRuns";
import { checkerFreshness } from "../../lib/scraperFreshness";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Status: Is PuffPrice Up to Date?",
  description:
    "When PuffPrice last checked each Central Illinois dispensary's own website for deals, how it reads each store, and how many deals are live right now.",
  alternates: { canonical: `${brand.url}/status` },
};

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hnbjufmtmrhexmdrfubw.supabase.co";
const ANON =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhuYmp1Zm10bXJoZXhtZHJmdWJ3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ3NzQ3MTksImV4cCI6MjA4MDM1MDcxOX0.-HzY9AayfTnAKAEwKNovWgFCxdYJkwEPptzR7DHj300";
const H = { apikey: ANON, Authorization: `Bearer ${ANON}` };

async function j<T>(path: string): Promise<T | null> {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: H, next: { revalidate: 3600 } });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

const fmt = (iso: string) =>
  new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));

function c_renderedNote(n: number): string {
  return n > 0
    ? `, so ${n} deal${n === 1 ? "" : "s"} from stores whose menus load with JavaScript may have changed since.`
    : ".";
}

const hoursSince = (iso: string) => (Date.now() - new Date(iso).getTime()) / 3600000;
const withinDays = (iso: string, days: number) => Date.now() - new Date(iso).getTime() <= days * 86400000;

function ago(iso: string): string {
  const h = (Date.now() - new Date(iso).getTime()) / 3600000;
  if (h < 1) return "under an hour ago";
  if (h < 36) return `${Math.round(h)} hour${Math.round(h) === 1 ? "" : "s"} ago`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? "" : "s"} ago`;
}

export default async function StatusPage() {
  const [stores, live, obs, runs] = await Promise.all([
    getRegionStores(),
    j<{ slug: string | null; listing_slug: string | null; source: string | null; verified_at: string | null }[]>(
      "active_deals_with_listings?select=slug,listing_slug,source,verified_at&limit=1000"
    ),
    j<{ listing_slug: string; observed_at: string }[]>("deal_observations?select=listing_slug,observed_at&project_tag=eq.green&order=observed_at.desc&limit=2000"),
    getScraperRuns(30),
  ]);

  const lastSeen = new Map<string, string>();
  for (const o of obs || []) if (!lastSeen.has(o.listing_slug)) lastSeen.set(o.listing_slug, o.observed_at);
  const liveBy = new Map<string, { n: number; rendered: boolean; site: boolean; verified: string | null }>();
  for (const d of live || []) {
    const k = String(d.slug || d.listing_slug);
    const cur = liveBy.get(k) || { n: 0, rendered: false, site: false, verified: null };
    cur.n += 1;
    if (d.source === "website_rendered") cur.rendered = true;
    if (d.source === "website") cur.site = true;
    if (d.verified_at && (!cur.verified || d.verified_at > cur.verified)) cur.verified = d.verified_at;
    liveBy.set(k, cur);
  }

  const latestDeal = [...(obs || []).map((o) => o.observed_at), ...(live || []).map((d) => d.verified_at || "")].filter(Boolean).sort().pop() || null;
  // The check log (scraper_runs) is the better clock: a check that ran and
  // found nothing new still counts as a check.
  const goodRun = runs ? latestGoodRun(runs) : null;
  const lastCheck = goodRun?.finished_at || null;
  const latest = [latestDeal, lastCheck].filter((x): x is string => !!x).sort((a, b) => +new Date(a) - +new Date(b)).pop() || null;
  const latestIsCheck = !!lastCheck && latest === lastCheck;
  const hours = latest ? hoursSince(latest) : null;
  const anyFresh = hours != null && hours <= 30;
  // Every checker has to be current for "Up to date". If the website check
  // ran this morning but the menu reader (stores whose menus load with
  // JavaScript, most of the deals) hasn't finished in days, say that.
  const behindCheckers = runs ? checkerFreshness(runs).filter((c) => !c.fresh) : [];
  const fresh = anyFresh && behindCheckers.length === 0;
  const partlyBehind = anyFresh && behindCheckers.length > 0;
  const renderedLive = (live || []).filter((d) => d.source === "website_rendered").length;
  // A newer check that stopped partway is worth saying out loud.
  const newestRun = runs && runs[0] ? runs[0] : null;
  const newerTrouble =
    newestRun && goodRun && newestRun.id !== goodRun.id && +new Date(newestRun.started_at) > +new Date(goodRun.started_at) && runStatusWords(newestRun).tone === "stop";
  const goodChecks = runs ? lastGoodCheckBySlug(runs) : null;
  const whyNone = runs ? noDealsReasonBySlug(runs) : null;
  const nameBySlug = new Map(stores.map((s) => [s.slug, s.name] as const));
  const storeLabel = (slug: string) =>
    nameBySlug.get(slug) || slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const weekRuns: ScraperRun[] = (runs || []).filter((r) => withinDays(r.started_at, 7));
  const liveCount = (live || []).length;
  const withDeals = stores.filter((s) => liveBy.has(s.slug)).length;

  const rows = stores
    .map((s) => {
      const l = liveBy.get(s.slug);
      const seen = [lastSeen.get(s.slug), l?.verified].filter(Boolean).sort().pop() || null;
      return { s, l, seen };
    })
    .sort((a, b) => (b.l?.n || 0) - (a.l?.n || 0) || String(b.seen || "").localeCompare(String(a.seen || "")));

  return (
    <GuideShell
      crumbs={[{ href: "/how-we-rank", label: "How we rank" }]}
      eyebrow="Status · how fresh is this"
      title="Is PuffPrice up to date?"
      lede={<>Every morning we check each Central Illinois store&apos;s own website for deals. Here&apos;s when we last saw one at each store, how we read its site, and what&apos;s live right now. If a check didn&apos;t run, this page says so.</>}
    >
      <style>{`
        .st-banner{display:flex;align-items:center;gap:14px;margin:22px 0 8px;padding:16px 18px;border-radius:20px;background:var(--pp-haze);border:1px solid var(--pp-haze-border)}
        .st-dot{flex:0 0 auto;width:12px;height:12px;border-radius:50%;background:var(--pp-mark);box-shadow:0 0 0 6px color-mix(in srgb, var(--pp-mark) 16%, transparent)}
        .st-dot.late{background:var(--pp-note-edge);box-shadow:0 0 0 6px color-mix(in srgb, var(--pp-note-edge) 20%, transparent)}
        @media (prefers-reduced-motion: no-preference){.st-dot{animation:pp-breath var(--breath) ease-in-out infinite}}
        .st-banner b{display:block;font-family:var(--font-breath);font-weight:400;font-size:1.45rem;line-height:1.1;color:var(--pp-ink)}
        .st-banner span{font-size:.9rem;color:var(--pp-body)}
        .st-nums{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:14px 0 6px}
        .st-nums div{padding:12px 14px;border:1px solid var(--pp-border);border-radius:16px;background:var(--pp-surface)}
        .st-nums b{display:block;font-family:var(--font-mono);font-weight:500;font-size:1.6rem;color:var(--pp-ink)}
        .st-nums span{font-size:.78rem;color:var(--pp-muted)}
        .st-how{font-size:.78rem;color:var(--pp-muted)}
        .st-run{align-items:flex-start}
        .st-rdot{flex:0 0 auto;width:9px;height:9px;margin-top:7px;border-radius:50%;background:var(--pp-mark)}
        .st-rdot.note{background:var(--pp-note-edge)}
        .st-rdot.stop{background:var(--pp-stop-edge)}
        .st-counts{font-family:var(--font-mono);font-size:.78rem;color:var(--pp-body)}
        .st-why{display:block;font-size:.72rem;font-weight:500;max-width:11em;text-align:right;line-height:1.25;color:var(--pp-muted)}
        .st-miss{font-size:.78rem;color:var(--pp-note-fg)}
      `}</style>

      <div className="st-banner" role="status">
        <span className={`st-dot${fresh ? "" : " late"}`} aria-hidden="true" />
        <div>
          <b>{latest == null ? "We couldn't read the check log just now." : fresh ? "Up to date." : partlyBehind ? "Partly behind." : "Running behind."}</b>
          <span>
            {partlyBehind ? (
              <>
                {behindCheckers
                  .map((c) =>
                    c.lastFinished
                      ? `The ${c.name.toLowerCase()} last finished ${ago(c.lastFinished)} (${fmt(c.lastFinished)} CT)`
                      : `The ${c.name.toLowerCase()} hasn't finished in 30 days`
                  )
                  .join(". ")}
                {c_renderedNote(renderedLive)}
                {lastCheck ? ` The morning website check is current (${ago(lastCheck)}).` : ""}
              </>
            ) : latest == null
              ? "Try again in a minute. Deals on the site are still the ones we last confirmed."
              : latestIsCheck
              ? fresh
                ? `Last check finished ${ago(latest)} (${fmt(latest)} CT)${goodRun?.dispensary_results?.length ? `, ${goodRun.dispensary_results.length} stores read` : ""}.`
                : `The last check that finished was ${ago(latest)} (${fmt(latest)} CT). Deals may have changed since; the counter always has the final word.`
              : fresh
              ? `Last check found deals ${ago(latest)} (${fmt(latest)} CT).`
              : `The last check that found deals was ${ago(latest)} (${fmt(latest)} CT). Deals may have changed since; the counter always has the final word.`}
            {newerTrouble ? " A later check stopped before finishing." : ""}
          </span>
        </div>
      </div>

      <div className="st-nums">
        <div><b>{live ? liveCount : "—"}</b><span>deals live now</span></div>
        <div><b>{stores.length}</b><span>stores we check</span></div>
        <div><b>{live ? withDeals : "—"}</b><span>with a deal today</span></div>
      </div>

      <h2 className="gp-h2">Every store</h2>
      <div className="gp-list">
        {rows.map(({ s, l, seen }) => (
          <Link key={s.slug} href={`/dispensary/${s.slug}`} className="gp-row">
            <StoreAvatar src={storeImageUrl(s.logo_url, s.slug)} name={s.name} size={40} />
            <span className="gp-row-main">
              <span className="gp-row-title">{s.name}</span>
              <span className="gp-row-sub">
                {s.city} · {seen ? `last deal seen ${ago(seen)}` : "no deal seen in our log yet"}
                {goodChecks ? (goodChecks.get(s.slug) ? ` · last good check ${ago(goodChecks.get(s.slug) as string)}` : " · no good check in 30 days") : null}
              </span>
            </span>
            <span className="gp-row-right" style={{ color: l ? "var(--pp-ink)" : "var(--pp-muted)" }}>
              {l ? `${l.n} live` : "none today"}
              {!l && (
                <span className="st-why">
                  {!s.website ? "no website to check" : whyNone?.get(s.slug)?.reason || (whyNone ? "not reached yet" : null)}
                </span>
              )}
            </span>
          </Link>
        ))}
      </div>

      {runs && (
        <>
          <h2 className="gp-h2">Every check, last 7 days</h2>
          <p className="gp-note">
            Every time a checker ran, including the ones that found nothing new. Times are Central.
          </p>
          {weekRuns.length === 0 ? (
            <p className="gp-p">No checks ran in the last 7 days. That&apos;s on us; deals below are the last ones we confirmed.</p>
          ) : (
            (() => {
              const runRows = (list: typeof weekRuns) => (
                <div className="gp-list">
              {list.map((r) => {
                const st = runStatusWords(r);
                const results = r.dispensary_results || [];
                const misses = results.filter((x) => x && !storeOk(x));
                const added = r.total_deals_added || 0;
                const updated = r.total_deals_updated || 0;
                const retired = r.total_deals_deactivated || 0;
                return (
                  <div key={r.id} className="gp-row st-run">
                    <span className={`st-rdot${st.tone === "ok" ? "" : ` ${st.tone}`}`} aria-hidden="true" />
                    <span className="gp-row-main">
                      <span className="gp-row-title">
                        {fmt(r.started_at)} · {checkerName(r.trigger)}
                      </span>
                      <span className="gp-row-sub">
                        {st.text}
                        {results.length > 0 ? ` · ${results.length} ${results.length === 1 ? "store" : "stores"} checked` : " · no stores read"}
                        {` · took ${durationWords(r.duration_ms, r)}`}
                      </span>
                      <span className="st-counts">
                        {added} new · {updated} re-confirmed · {retired} retired
                      </span>
                      {misses.length > 0 && (
                        <span className="st-miss">
                          Didn&apos;t read: {misses.map((m) => `${storeLabel(m.slug)} (${publicPhrase(m.error_message || m.status)})`).join(", ")}
                        </span>
                      )}
                    </span>
                  </div>
                );
              })}
                </div>
              );
              return (
                <>
                  {runRows(weekRuns.slice(0, 3))}
                  {weekRuns.length > 3 && (
                    <details style={{ marginTop: 10 }}>
                      <summary style={{ cursor: "pointer", fontWeight: 700, color: "#1F4A33", padding: "8px 0" }}>
                        {weekRuns.length - 3} earlier checks this week
                      </summary>
                      {runRows(weekRuns.slice(3))}
                    </details>
                  )}
                </>
              );
            })()
          )}
        </>
      )}

      <h2 className="gp-h2">How the check works</h2>
      <p className="gp-p">
        Every morning our checker visits each store&apos;s own website, never an aggregator. Stores whose menus load with JavaScript are read with a
        real browser. A deal that disappears from the store&apos;s site comes off PuffPrice at the next check. Nobody pays to be checked, listed or ranked.
      </p>
      <p className="gp-note">
        See a deal that&apos;s wrong? Tap &ldquo;Was this deal right?&rdquo; on any deal, or read <Link href="/how-we-rank">how we rank</Link>.
      </p>
    </GuideShell>
  );
}
