// app/admin/brands/page.tsx: the brand demo list (Dec 29, 2026). Every brand
// on the store menus we read, most stores first, with its report and (when
// STORE_LINK_SECRET is set) a private link to send the brand.
// Gated by middleware.ts and app/admin/layout.tsx.
import type { Metadata } from "next";
import Link from "next/link";
import { getShelf, brandReportUrl } from "../../../lib/brandShelf";
import { tallyBrands } from "../../../lib/brandReport";
import { storeLinksConfigured } from "../../../lib/storeLink";
import CopyText from "../CopyText";

export const metadata: Metadata = { title: "Admin · Brands", robots: "noindex, nofollow" };
export const dynamic = "force-dynamic";

const wrap: React.CSSProperties = { maxWidth: 1100, margin: "0 auto", padding: "32px 24px", fontFamily: "var(--font-body)", color: "var(--pp-ink)" };
const th: React.CSSProperties = { textAlign: "left", padding: "8px 10px", fontSize: "0.72rem", textTransform: "uppercase", letterSpacing: ".04em", color: "var(--pp-muted)" };
const td: React.CSSProperties = { padding: "8px 10px", borderTop: "1px solid var(--pp-border)", verticalAlign: "top", fontSize: "0.85rem" };
const num: React.CSSProperties = { ...td, textAlign: "right", fontVariantNumeric: "tabular-nums" };

export default async function BrandsAdminPage() {
  const shelf = await getShelf();
  const brands = tallyBrands(shelf.rows);
  const configured = storeLinksConfigured();
  const top = brands.slice(0, 80);
  const links = configured ? await Promise.all(top.map((b) => brandReportUrl(b.brandId, { days: 90 }))) : [];

  return (
    <main style={wrap}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, flexWrap: "wrap", marginBottom: 18 }}>
        <div>
          <h1 style={{ fontSize: "1.5rem", margin: 0 }}>Brands on the menus we read</h1>
          <p style={{ color: "var(--pp-muted)", margin: "4px 0 0", fontSize: "0.9rem", maxWidth: "75ch" }}>
            {shelf.stores.length} store menus read in the last 36 hours, {brands.length} brands (eighths, 1g carts and 100mg gummies only).
            Open a brand&apos;s report to show it in a meeting, or print it (Save as PDF). The private link opens the same report for the
            brand for 90 days; send a brand only its own link. Good first brands: on 4 to 10 menus, with 3 or more products matched
            across 3 or more stores (the Matched 3+ column), so the report has real comparisons in it.
          </p>
        </div>
        <Link href="/admin" style={{ color: "var(--pp-mark)", fontSize: "0.875rem" }}>← Admin</Link>
      </div>
      {!configured && (
        <p style={{ border: "1px dashed var(--pp-border-2)", borderRadius: 12, padding: 14, fontSize: "0.85rem" }}>
          Private links are off: STORE_LINK_SECRET isn&apos;t set in Vercel (see Store links). The reports below still open here.
        </p>
      )}
      {brands.length === 0 ? (
        <p style={{ color: "var(--pp-muted)" }}>No menu reads in the last 36 hours (or the service key is missing).</p>
      ) : (
        <div style={{ overflowX: "auto", border: "1px solid var(--pp-border)", borderRadius: 12 }}>
          <table style={{ borderCollapse: "collapse", width: "100%" }}>
            <thead>
              <tr><th style={th}>Brand</th><th style={{ ...th, textAlign: "right" }}>Menus</th><th style={{ ...th, textAlign: "right" }}>Products</th><th style={{ ...th, textAlign: "right" }}>Listings</th><th style={{ ...th, textAlign: "right" }}>On sale</th><th style={{ ...th, textAlign: "right" }} title="Exact products listed on 2+ / 3+ menus">Matched 2+ / 3+</th><th style={{ ...th, textAlign: "right" }}>Widest gap</th><th style={th}>Private link (90 days)</th></tr>
            </thead>
            <tbody>
              {top.map((b, i) => (
                <tr key={b.brandId}>
                  <td style={td}><Link href={`/admin/brands/${encodeURIComponent(b.brandId)}`} style={{ color: "var(--pp-mark)", fontWeight: 700 }}>{b.brand}</Link></td>
                  <td style={num}>{b.stores} of {shelf.stores.length}</td>
                  <td style={num}>{b.products}</td>
                  <td style={num}>{b.items}</td>
                  <td style={num}>{b.onSale}</td>
                  <td style={num}>{b.matched2} / {b.matched3}</td>
                  <td style={num}>{b.maxGap ? `$${b.maxGap.toFixed(2)}` : "—"}</td>
                  <td style={td}>{links[i] ? <CopyText text={links[i]!} /> : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {brands.length > top.length ? <p style={{ color: "var(--pp-muted)", fontSize: "0.8rem" }}>Showing the {top.length} brands on the most menus of {brands.length}. Any brand opens at /admin/brands/&lt;brand&gt;.</p> : null}
    </main>
  );
}
