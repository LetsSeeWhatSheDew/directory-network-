import { Metadata } from "next";
import Link from "next/link";
import { SubmissionsTable, type Submission } from "./SubmissionsTable";

export const metadata: Metadata = {
  title: "Admin · Submissions",
  robots: "noindex, nofollow",
};

export const dynamic = "force-dynamic";

function supabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;
  return { url, key };
}

async function fetchPending(): Promise<Submission[]> {
  const { url, key } = supabase();
  if (!url || !key) return [];
  try {
    const res = await fetch(
      `${url}/rest/v1/deal_submissions_pending?select=*&order=submitted_at.desc`,
      {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
        cache: "no-store",
      }
    );
    if (!res.ok) {
      console.error("Failed to fetch submissions:", await res.text());
      return [];
    }
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (err) {
    console.error("Error fetching submissions:", err);
    return [];
  }
}

export default async function SubmissionsPage() {
  const pending = await fetchPending();

  return (
    <main style={{ maxWidth: 1280, margin: "0 auto", padding: "32px 24px", fontFamily: "var(--font-body)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: "1.5rem", margin: 0 }}>Deal submissions</h1>
          <p style={{ color: "var(--pp-muted)", margin: "4px 0 0", fontSize: "0.9rem" }}>
            {pending.length} pending review · Target SLA: p95 ≤ 24h · Approve publishes the deal now, labelled
            source=store_submitted; nothing is public before that. Approve works only with a link on the
            store&apos;s own website that you opened and ticked (Matthew, Dec 29, 2026).
          </p>
        </div>
        <Link href="/admin" style={{ fontSize: "0.875rem", color: "var(--pp-mark)" }}>
          ← Back to admin
        </Link>
      </div>

      {pending.length === 0 ? (
        <div
          style={{
            border: "1px dashed var(--pp-border-2)",
            borderRadius: 12,
            padding: "48px 24px",
            textAlign: "center",
            color: "var(--pp-muted)",
          }}
        >
          No pending submissions — fresh slate.
        </div>
      ) : (
        <SubmissionsTable rows={pending} />
      )}
    </main>
  );
}
