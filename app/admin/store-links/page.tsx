// app/admin/store-links/page.tsx — make a store's private report link.
// Gated by middleware.ts and app/admin/layout.tsx (the admin session cookie).
// Links are signed on the server with STORE_LINK_SECRET (lib/storeLink.ts);
// only the finished link reaches the browser.
import type { Metadata } from "next";
import Link from "next/link";
import { getRegionStores } from "../../../lib/waysToBuy";
import { storeLinksConfigured, storeReportUrl } from "../../../lib/storeLink";
import CopyText from "../CopyText";

export const metadata: Metadata = { title: "Admin · Store links", robots: "noindex, nofollow" };
export const dynamic = "force-dynamic";

const EXPIRY_CHOICES = [
  { days: 0, label: "Never (until the secret changes)" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
  { days: 365, label: "1 year" },
];

const wrap: React.CSSProperties = { maxWidth: 1100, margin: "0 auto", padding: "32px 24px", fontFamily: "var(--font-body)", color: "var(--pp-ink)" };
const th: React.CSSProperties = { textAlign: "left", padding: "8px 10px", fontSize: "0.72rem", textTransform: "uppercase", letterSpacing: ".04em", color: "var(--pp-muted)" };
const td: React.CSSProperties = { padding: "8px 10px", borderTop: "1px solid var(--pp-border)", verticalAlign: "top", fontSize: "0.85rem" };

export default async function StoreLinksPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const sp = await searchParams;
  const days = EXPIRY_CHOICES.some((c) => String(c.days) === sp.days) ? Number(sp.days) : 0;
  const configured = storeLinksConfigured();
  const stores = await getRegionStores();
  const links = configured ? await Promise.all(stores.map((s) => storeReportUrl(s.slug, { days }))) : [];

  return (
    <main style={wrap}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, flexWrap: "wrap", marginBottom: 18 }}>
        <div>
          <h1 style={{ fontSize: "1.5rem", margin: 0 }}>Store links</h1>
          <p style={{ color: "var(--pp-muted)", margin: "4px 0 0", fontSize: "0.9rem", maxWidth: "70ch" }}>
            Each store&apos;s report and market report open only from its private link. Send a store its own link, nobody else&apos;s.
            Changing STORE_LINK_SECRET in Vercel turns off every link sent so far.
          </p>
        </div>
        <div style={{ display: "flex", gap: 14, fontSize: "0.875rem" }}>
          <Link href="/admin/claims" style={{ color: "var(--pp-mark)" }}>Claims →</Link>
          <Link href="/admin" style={{ color: "var(--pp-mark)" }}>← Admin</Link>
        </div>
      </div>

      {!configured ? (
        <div style={{ border: "1px dashed var(--pp-border-2)", borderRadius: 12, padding: 24 }}>
          <b>STORE_LINK_SECRET isn&apos;t set on this deployment.</b> Until it is, every store report shows &ldquo;ask PuffPrice for your
          private link&rdquo; and no links can be made. Add it in Vercel (Production and Preview): a random string of at least 16
          characters, for example the output of <code>openssl rand -base64 32</code>. Then redeploy.
        </div>
      ) : (
        <>
          <form method="get" style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 14, fontSize: "0.875rem" }}>
            <label htmlFor="days">Links expire:</label>
            <select id="days" name="days" defaultValue={String(days)} style={{ padding: "6px 8px", borderRadius: 6, border: "1px solid var(--pp-border-2)" }}>
              {EXPIRY_CHOICES.map((c) => <option key={c.days} value={c.days}>{c.label}</option>)}
            </select>
            <button type="submit" style={{ padding: "6px 12px", borderRadius: 6, border: "1px solid var(--pp-border-2)", cursor: "pointer" }}>Make links</button>
          </form>
          <div style={{ overflowX: "auto", border: "1px solid var(--pp-border)", borderRadius: 12 }}>
            <table style={{ borderCollapse: "collapse", width: "100%" }}>
              <thead><tr><th style={th}>Store</th><th style={th}>City</th><th style={th}>Private link</th><th style={th} /></tr></thead>
              <tbody>
                {stores.map((s, i) => {
                  const url = links[i];
                  return (
                    <tr key={s.slug} id={s.slug}>
                      <td style={td}><b>{s.name}</b><div style={{ color: "var(--pp-muted)", fontSize: "0.75rem" }}>{s.slug}</div></td>
                      <td style={td}>{s.city}</td>
                      <td style={{ ...td, wordBreak: "break-all", fontFamily: "var(--font-mono)", fontSize: "0.72rem" }}>
                        {url ? <a href={url} target="_blank" rel="noreferrer">{url}</a> : "—"}
                      </td>
                      <td style={td}>{url && <CopyText text={url} />}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {stores.length === 0 && <p style={{ color: "var(--pp-muted)" }}>No stores loaded (Supabase unreachable?).</p>}
        </>
      )}
    </main>
  );
}
