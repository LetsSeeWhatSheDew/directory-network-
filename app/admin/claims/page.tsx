// app/admin/claims/page.tsx — the listing_claims queue (/claim writes it).
// Gated by middleware.ts and app/admin/layout.tsx. Newest first, with the
// store, who claimed, how to reach them, and that store's private report link
// ready to copy. Nothing is emailed from here: Matthew contacts them himself.
import type { Metadata } from "next";
import Link from "next/link";
import { getClaims, getClaimStores, GENERIC_CLAIM_SLUG } from "../../../lib/claims";
import { storeLinksConfigured, storeReportUrl } from "../../../lib/storeLink";
import CopyText from "../CopyText";
import ClaimStatusPicker from "./ClaimStatusPicker";

export const metadata: Metadata = { title: "Admin · Claims", robots: "noindex, nofollow" };
export const dynamic = "force-dynamic";

const wrap: React.CSSProperties = { maxWidth: 1280, margin: "0 auto", padding: "32px 24px", fontFamily: "var(--font-body)", color: "var(--pp-ink)" };
const th: React.CSSProperties = { textAlign: "left", padding: "8px 10px", fontSize: "0.72rem", textTransform: "uppercase", letterSpacing: ".04em", color: "var(--pp-muted)" };
const td: React.CSSProperties = { padding: "10px", borderTop: "1px solid var(--pp-border)", verticalAlign: "top", fontSize: "0.85rem" };
const sub: React.CSSProperties = { color: "var(--pp-muted)", fontSize: "0.75rem" };

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Chicago" });

export default async function ClaimsPage() {
  const { claims, error } = await getClaims();
  const stores = await getClaimStores(claims.map((c) => c.listing_slug));
  const configured = storeLinksConfigured();
  const links = new Map<string, string | null>();
  if (configured) {
    for (const slug of stores.keys()) links.set(slug, await storeReportUrl(slug));
  }
  const open = claims.filter((c) => !c.status || c.status === "pending").length;

  return (
    <main style={wrap}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, flexWrap: "wrap", marginBottom: 18 }}>
        <div>
          <h1 style={{ fontSize: "1.5rem", margin: 0 }}>Listing claims</h1>
          <p style={{ color: "var(--pp-muted)", margin: "4px 0 0", fontSize: "0.9rem" }}>
            {claims.length} total · {open} pending · newest first. Nothing here sends email; reach out yourself, then set the status.
          </p>
        </div>
        <div style={{ display: "flex", gap: 14, fontSize: "0.875rem" }}>
          <Link href="/admin/store-links" style={{ color: "var(--pp-mark)" }}>Store links →</Link>
          <Link href="/admin" style={{ color: "var(--pp-mark)" }}>← Admin</Link>
        </div>
      </div>

      {error && <p style={{ color: "#b91c1c" }}>{error}</p>}
      {!configured && (
        <p style={{ border: "1px dashed var(--pp-border-2)", borderRadius: 10, padding: 12 }}>
          STORE_LINK_SECRET isn&apos;t set, so private links can&apos;t be made yet. See <Link href="/admin/store-links">Store links</Link>.
        </p>
      )}

      {claims.length === 0 && !error ? (
        <div style={{ border: "1px dashed var(--pp-border-2)", borderRadius: 12, padding: "48px 24px", textAlign: "center", color: "var(--pp-muted)" }}>
          No claims yet.
        </div>
      ) : claims.length > 0 ? (
        <div style={{ overflowX: "auto", border: "1px solid var(--pp-border)", borderRadius: 12 }}>
          <table style={{ borderCollapse: "collapse", width: "100%" }}>
            <thead>
              <tr><th style={th}>Received</th><th style={th}>Store</th><th style={th}>Who</th><th style={th}>Contact</th><th style={th}>Message</th><th style={th}>Private link</th><th style={th}>Status</th></tr>
            </thead>
            <tbody>
              {claims.map((c) => {
                const store = stores.get(c.listing_slug);
                const generic = c.listing_slug === GENERIC_CLAIM_SLUG;
                const url = store ? links.get(store.slug) ?? null : null;
                return (
                  <tr key={c.id}>
                    <td style={{ ...td, whiteSpace: "nowrap" }}>{when(c.created_at)}</td>
                    <td style={td}>
                      {store ? (
                        <>
                          <b>{store.name}</b>
                          <div style={sub}>{store.city} · <Link href={`/dispensary/${store.slug}`}>{store.slug}</Link></div>
                        </>
                      ) : generic ? (
                        <><b>Not picked from the list</b><div style={sub}>see the message</div></>
                      ) : (
                        <><b>{c.listing_slug}</b><div style={sub}>no PuffPrice listing with this slug</div></>
                      )}
                    </td>
                    <td style={td}>{c.claimant_name || "—"}<div style={sub}>{c.claimant_role || ""}</div></td>
                    <td style={td}>
                      {c.claimant_email ? <a href={`mailto:${c.claimant_email}`}>{c.claimant_email}</a> : "—"}
                      {c.claimant_phone && <div><a href={`tel:${c.claimant_phone.replace(/[^\d+]/g, "")}`}>{c.claimant_phone}</a></div>}
                      {c.verification_method && <div style={sub}>verify by: {c.verification_method.replace(/_/g, " ")}</div>}
                    </td>
                    <td style={{ ...td, maxWidth: 320, whiteSpace: "pre-wrap" }}>{c.message || "—"}</td>
                    <td style={td}>
                      {url ? (
                        <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-start" }}>
                          <CopyText text={url} label="Copy link" />
                          <a href={url} target="_blank" rel="noreferrer" style={sub}>open</a>
                        </div>
                      ) : (
                        <span style={sub}>{store ? "no secret set" : "—"}</span>
                      )}
                    </td>
                    <td style={td}><ClaimStatusPicker id={c.id} status={c.status || "pending"} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </main>
  );
}
