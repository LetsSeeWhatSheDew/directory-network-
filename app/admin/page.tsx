import { Metadata } from "next";
import Link from "next/link";
import { CollapsibleSection, StatusPill } from "./components";
import { getWeeklyNumber } from "../../lib/weeklyNumber";

export const metadata: Metadata = {
  title: "Admin",
  robots: "noindex, nofollow",
};

/* ─── Types ─── */

type Lead = {
  id: string;
  created_at: string;
  listing_id?: string;
  project_tag?: string;
  listing_name?: string;
  name: string;
  email: string;
  company?: string | null;
  message?: string | null;
  status?: string;
  source?: string;
};

type Listing = {
  id: string;
  created_at?: string;
  project_tag?: string;
  listing_name?: string;
  name?: string;
  listing_title?: string;
  city?: string | null;
  state?: string | null;
  short_description?: string | null;
  is_featured?: boolean;
  plan_tier?: string | null;
  claimed?: boolean;
  website?: string | null;
  phone?: string | null;
};

/* ─── Data fetching ─── */

function supabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;
  return { url, key };
}

async function fetchTable<T>(table: string, queryString?: string): Promise<T[]> {
  const { url, key } = supabase();
  if (!url || !key) return [];

  // master_listings has no created_at column — ordering by it 400s and
  // silently empties the admin dashboard. Each table supplies its own
  // query string; default stays created_at for other tables (leads).
  const qs = queryString ?? "select=*&order=created_at.desc";
  try {
    const res = await fetch(`${url}/rest/v1/${table}?${qs}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      next: { revalidate: 30 },
    });
    if (!res.ok) {
      console.error(`Failed to fetch ${table}:`, await res.text());
      return [];
    }
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (err) {
    console.error(`Error fetching ${table}:`, err);
    return [];
  }
}

/* ─── Helpers ─── */

function listingName(l: Listing) {
  return l.listing_name || l.name || l.listing_title || "Unnamed";
}

function fmt(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function fmtShort(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function daysAgo(dateStr: string) {
  return Math.floor(
    (Date.now() - new Date(dateStr).getTime()) / (1000 * 60 * 60 * 24)
  );
}

function cityFrom(lead: Lead): string {
  const src = lead.source || lead.company || "";
  const m = src.match(/city-page-(.+)/);
  if (m) return m[1].charAt(0).toUpperCase() + m[1].slice(1);
  return lead.company || "—";
}

/* ─── Constants ─── */

// Rough count of live routes. Counted from app directory:
// static pages (~30) + IL city/dispensary landing pages generated per
// green-tag master_listings row (82 total / 61 active IL) + category
// deal pages (5). Each dispensary spawns ~2 routes (/l/[slug] +
// /dispensary/[slug]) so listings contribute ~164. Adjust if route
// generators change.
// Exact number requires sitemap introspection — this is an approximation
// useful for dashboard sanity, not a reporting metric.
const PAGES_LIVE = 200;
const LAST_DEPLOY = new Date().toISOString(); // approximation for "today's focus"

/* ─── Page ─── */

export default async function AdminDashboard() {
  const [weekly, leads, listings] = await Promise.all([
    getWeeklyNumber(),
    fetchTable<Lead>("leads"),
    // master_listings: project_tag filter to scope to Green project, and
    // order by name (not created_at, which doesn't exist on this table).
    fetchTable<Listing>(
      "master_listings",
      "select=*&project_tag=eq.green&order=name.asc&limit=500"
    ),
  ]);

  const now = new Date();
  const weekAgo = new Date(now);
  weekAgo.setDate(weekAgo.getDate() - 7);

  const newLeadsThisWeek = leads.filter(
    (l) => new Date(l.created_at) >= weekAgo
  );
  const unreadLeads = leads.filter(
    (l) => !l.status || l.status === "new"
  );
  const listingsMissingDesc = listings.filter(
    (l) => !l.short_description || l.short_description.trim() === ""
  );

  /* ─── "Today's Focus" items ─── */
  const focusItems: { label: string; detail: string; severity: "high" | "med" | "low" }[] = [];

  if (unreadLeads.length > 0) {
    focusItems.push({
      label: `${unreadLeads.length} unread lead${unreadLeads.length > 1 ? "s" : ""}`,
      detail: unreadLeads
        .slice(0, 3)
        .map((l) => l.name)
        .join(", ") + (unreadLeads.length > 3 ? ` + ${unreadLeads.length - 3} more` : ""),
      severity: "high",
    });
  }

  if (listingsMissingDesc.length > 0) {
    focusItems.push({
      label: `${listingsMissingDesc.length} listing${listingsMissingDesc.length > 1 ? "s" : ""} missing descriptions`,
      detail: listingsMissingDesc
        .slice(0, 3)
        .map((l) => listingName(l))
        .join(", "),
      severity: "med",
    });
  }

  const daysSinceDeploy = daysAgo(LAST_DEPLOY);
  if (daysSinceDeploy > 3) {
    focusItems.push({
      label: `${daysSinceDeploy} days since last deploy`,
      detail: "Consider pushing recent changes",
      severity: "low",
    });
  }

  const SEVERITY_DOT: Record<string, string> = {
    high: "bg-red-400",
    med: "bg-amber-400",
    low: "bg-(--pp-muted)",
  };

  return (
    <div className="min-h-screen text-(--pp-ink)">
      {/* ── Header ── */}
      <header className="border-b border-(--pp-border)">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 md:px-8">
          <div>
            <Link
              href="/"
              className="text-[11px] uppercase tracking-widest text-(--pp-muted) hover:text-(--pp-mark)"
            >
              &larr; Site
            </Link>
            <h1 className="mt-1 text-lg font-semibold tracking-tight">
              Operator Dashboard
            </h1>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <Link
              href="/admin/deals/new"
              className="text-[11px] uppercase tracking-widest text-(--pp-muted) hover:text-(--pp-mark)"
            >
              + New deal
            </Link>
            <Link
              href="/admin/submissions"
              className="text-[11px] uppercase tracking-widest text-(--pp-muted) hover:text-(--pp-mark)"
            >
              Submissions →
            </Link>
            <Link
              href="/admin/reviews"
              className="text-[11px] uppercase tracking-widest text-(--pp-muted) hover:text-(--pp-mark)"
            >
              Reviews →
            </Link>
            <Link
              href="/admin/traffic"
              className="text-[11px] uppercase tracking-widest text-(--pp-muted) hover:text-(--pp-mark)"
            >
              Traffic →
            </Link>
            <Link
              href="/admin/store-links"
              className="text-[11px] uppercase tracking-widest text-(--pp-muted) hover:text-(--pp-mark)"
            >
              Store links →
            </Link>
            <Link
              href="/admin/brands"
              className="text-[11px] uppercase tracking-widest text-(--pp-muted) hover:text-(--pp-mark)"
            >
              Brands →
            </Link>
            <Link
              href="/admin/claims"
              className="text-[11px] uppercase tracking-widest text-(--pp-muted) hover:text-(--pp-mark)"
            >
              Claims →
            </Link>
            <Link
              href="/social"
              className="text-[11px] uppercase tracking-widest text-[#8a9490] transition-colors hover:text-[#2E7D32]"
            >
              Social →
            </Link>
            <div className="flex items-baseline gap-1.5">
              <span className="text-(--pp-muted)">Project</span>
              <span className="font-semibold text-(--pp-mark)">Green</span>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-10 px-5 py-10 md:px-8">
        {/* The weekly number (Dec 27, 2026): is PuffPrice growing? This week vs last week. */}
        <section aria-label="This week" className="rounded-xl border border-(--pp-border) p-5">
          <h2 className="text-sm font-semibold">This week vs last week</h2>
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[
              ["Visitors", weekly.thisWeek.visitors, weekly.lastWeek.visitors, null],
              ["New email subscribers", weekly.thisWeek.emailNew, weekly.lastWeek.emailNew, weekly.emailActive],
              ["New phone-alert subscribers", weekly.thisWeek.pushNew, weekly.lastWeek.pushNew, weekly.pushActive],
            ].map(([label, now, before, total]) => (
              <div key={String(label)}>
                <div className="text-xs text-(--pp-muted)">{label}</div>
                <div className="text-2xl font-semibold">{now ?? "?"}</div>
                <div className="text-xs text-(--pp-muted)">
                  last week {before ?? "?"}{total !== null ? ` · ${total ?? "?"} active in all` : ""}
                </div>
              </div>
            ))}
          </div>
          <h3 className="mt-5 text-sm font-semibold">Puff Price taps</h3>
          <div className="mt-2 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[
              ["Budget buttons ($20-$100)", weekly.thisWeek.puffBudget, weekly.lastWeek.puffBudget],
              ["Hub and box links", weekly.thisWeek.puffWay, weekly.lastWeek.puffWay],
              ["\u201cCheck your Puff Price\u201d on deals", weekly.thisWeek.puffCheck, weekly.lastWeek.puffCheck],
            ].map(([label, now, before]) => (
              <div key={String(label)}>
                <div className="text-xs text-(--pp-muted)">{label}</div>
                <div className="text-2xl font-semibold">{now ?? "?"}</div>
                <div className="text-xs text-(--pp-muted)">last week {before ?? "?"}</div>
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-(--pp-muted)">Taps since Dec 29, 2026, counted from the first-party events table; browsers with Do Not Track aren&apos;t counted.</p>
          <p className="mt-3 text-xs text-(--pp-muted)">Mid-January test: keep going if any one holds: 25+ subscribers, ~60 search clicks a month, or one store or brand pays.</p>
        </section>
        {/* ── 1. Stat cards ── */}
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <StatCard
            label="New Leads This Week"
            value={newLeadsThisWeek.length}
            accent={newLeadsThisWeek.length > 0}
          />
          <StatCard label="Total Listings" value={listings.length} />
          <StatCard label="Pages Live" value={PAGES_LIVE} />
          <StatCard label="MRR" value="$0" sub="Pre-revenue" />
        </div>

        {/* ── 2. Today's Focus ── */}
        <div className="rounded-2xl border border-(--pp-border) bg-(--pp-surface) p-6">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-widest text-(--pp-muted)">
            Today&apos;s Focus
          </h2>

          {focusItems.length === 0 ? (
            <p className="py-4 text-center text-sm text-(--pp-mark)">
              All clear — nothing needs your attention right now.
            </p>
          ) : (
            <div className="space-y-3">
              {focusItems.map((item, i) => (
                <div
                  key={i}
                  className="flex items-start gap-3 rounded-xl bg-(--pp-paper) px-4 py-3"
                >
                  <span
                    className={`mt-1.5 h-2 w-2 flex-shrink-0 rounded-full ${SEVERITY_DOT[item.severity]}`}
                  />
                  <div>
                    <p className="text-sm font-medium text-(--pp-ink)">
                      {item.label}
                    </p>
                    <p className="mt-0.5 text-xs text-(--pp-muted)">
                      {item.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── 3. Collapsible sections ── */}
        <div className="space-y-4">
          {/* Analytics */}
          <CollapsibleSection title="Analytics">
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-(--pp-paper) text-(--pp-muted)">
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
                </svg>
              </div>
              <p className="text-sm text-(--pp-muted)">
                Analytics integration coming soon.
              </p>
              <p className="mt-1 text-xs text-(--pp-muted)">
                Vercel Analytics + Supabase event tracking
              </p>
            </div>
          </CollapsibleSection>

          {/* Listings Manager */}
          <CollapsibleSection
            title="Listings Manager"
            count={listings.length}
            defaultOpen={false}
          >
            {listings.length === 0 ? (
              <p className="py-6 text-center text-sm text-(--pp-muted)">
                No listings in the database yet.
              </p>
            ) : (
              <div className="overflow-x-auto -mx-6 px-6">
                <table className="w-full min-w-[700px] text-sm">
                  <thead>
                    <tr className="border-b border-(--pp-border) text-[11px] uppercase tracking-widest text-(--pp-muted)">
                      <th className="pb-3 pr-4 text-left font-medium">Name</th>
                      <th className="pb-3 pr-4 text-left font-medium">City</th>
                      <th className="pb-3 pr-4 text-left font-medium">Tier</th>
                      <th className="pb-3 pr-4 text-left font-medium">Status</th>
                      <th className="pb-3 pr-4 text-left font-medium">Description</th>
                    </tr>
                  </thead>
                  <tbody>
                    {listings.map((l) => {
                      const hasDesc =
                        l.short_description &&
                        l.short_description.trim() !== "";
                      const isClaimed =
                        l.claimed || (l.plan_tier && l.plan_tier !== "free");
                      return (
                        <tr
                          key={l.id}
                          className="border-b border-(--pp-border) hover:bg-(--pp-paper)"
                        >
                          <td className="py-3 pr-4 font-medium">
                            {listingName(l)}
                            {l.is_featured && (
                              <span className="ml-2 text-[10px] text-(--pp-mark)">
                                ★
                              </span>
                            )}
                          </td>
                          <td className="py-3 pr-4 text-(--pp-muted)">
                            {l.city
                              ? `${l.city}${l.state ? `, ${l.state}` : ""}`
                              : "—"}
                          </td>
                          <td className="py-3 pr-4">
                            <span className="rounded bg-(--pp-paper) px-2 py-0.5 text-xs text-(--pp-muted)">
                              {l.plan_tier || "free"}
                            </span>
                          </td>
                          <td className="py-3 pr-4">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                isClaimed
                                  ? "bg-(--pp-best-tint) text-(--pp-mark)"
                                  : "bg-(--pp-paper) text-(--pp-muted)"
                              }`}
                            >
                              {isClaimed ? "Claimed" : "Unclaimed"}
                            </span>
                          </td>
                          <td className="py-3 pr-4">
                            {hasDesc ? (
                              <span className="text-xs text-(--pp-muted)">
                                {l.short_description!.slice(0, 60)}
                                {l.short_description!.length > 60 ? "…" : ""}
                              </span>
                            ) : (
                              <span className="text-xs text-red-400/70">
                                Missing
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CollapsibleSection>

          {/* Leads Pipeline */}
          <CollapsibleSection
            title="Leads Pipeline"
            count={leads.length}
            defaultOpen={leads.length > 0}
          >
            {leads.length === 0 ? (
              <p className="py-6 text-center text-sm text-(--pp-muted)">
                No leads yet. They&apos;ll show up here when someone submits a
                form.
              </p>
            ) : (
              <div className="space-y-6">
                {/* Pipeline summary */}
                <div className="flex flex-wrap gap-3">
                  {(
                    [
                      ["new", leads.filter((l) => !l.status || l.status === "new").length],
                      ["contacted", leads.filter((l) => l.status === "contacted").length],
                      ["converted", leads.filter((l) => l.status === "converted").length],
                      ["closed", leads.filter((l) => l.status === "closed").length],
                    ] as const
                  ).map(([label, count]) => (
                    <div
                      key={label}
                      className="flex items-center gap-2 rounded-lg bg-(--pp-paper) px-3 py-2"
                    >
                      <span className="text-xs capitalize text-(--pp-muted)">
                        {label}
                      </span>
                      <span className="text-sm font-semibold text-(--pp-ink)">
                        {count}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Leads table */}
                <div className="overflow-x-auto -mx-6 px-6">
                  <table className="w-full min-w-[800px] text-sm">
                    <thead>
                      <tr className="border-b border-(--pp-border) text-[11px] uppercase tracking-widest text-(--pp-muted)">
                        <th className="pb-3 pr-4 text-left font-medium">
                          Date
                        </th>
                        <th className="pb-3 pr-4 text-left font-medium">
                          Name
                        </th>
                        <th className="pb-3 pr-4 text-left font-medium">
                          Email
                        </th>
                        <th className="pb-3 pr-4 text-left font-medium">
                          Business
                        </th>
                        <th className="pb-3 pr-4 text-left font-medium">
                          City
                        </th>
                        <th className="pb-3 pr-4 text-left font-medium">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {leads.map((lead) => (
                        <tr
                          key={lead.id}
                          className="border-b border-(--pp-border) hover:bg-(--pp-paper)"
                        >
                          <td className="py-3 pr-4 text-(--pp-muted) whitespace-nowrap">
                            {fmtShort(lead.created_at)}
                          </td>
                          <td className="py-3 pr-4 font-medium">
                            {lead.name}
                          </td>
                          <td className="py-3 pr-4">
                            <a
                              href={`mailto:${lead.email}`}
                              className="text-(--pp-muted) hover:text-(--pp-mark)"
                            >
                              {lead.email}
                            </a>
                          </td>
                          <td className="py-3 pr-4 text-(--pp-muted)">
                            {lead.listing_name || "—"}
                          </td>
                          <td className="py-3 pr-4 text-(--pp-muted)">
                            {cityFrom(lead)}
                          </td>
                          <td className="py-3 pr-4">
                            <StatusPill
                              leadId={lead.id}
                              initialStatus={lead.status || "new"}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </CollapsibleSection>
        </div>
      </main>
    </div>
  );
}

/* ─── Stat Card (server) ─── */

function StatCard({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: number | string;
  sub?: string;
  accent?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-(--pp-border) bg-(--pp-surface) p-5">
      <p className="text-[11px] font-medium uppercase tracking-widest text-(--pp-muted)">
        {label}
      </p>
      <p
        className={`mt-2 text-2xl font-bold ${accent ? "text-(--pp-mark)" : "text-(--pp-ink)"}`}
      >
        {value}
      </p>
      {sub && <p className="mt-0.5 text-[11px] text-(--pp-muted)">{sub}</p>}
    </div>
  );
}
