// app/for-dispensaries/LockedReport.tsx — what /for-dispensaries/[slug] and
// its market report show without a valid private link (lib/storeLink.ts).
// Never shows store data; it only says how to get the link.
import Link from "next/link";
import GuideShell from "../components/GuideShell";
import type { StoreLinkResult } from "../../lib/storeLink";

export default function LockedReport({ slug, result }: { slug: string; result: StoreLinkResult }) {
  const expired = result === "expired";
  return (
    <GuideShell
      crumbs={[{ href: "/for-dispensaries", label: "For dispensaries" }]}
      eyebrow="Store report"
      title={expired ? "This link has expired" : "Ask PuffPrice for your private link"}
      lede={
        expired
          ? "Store reports open from a private link, and this one is past its date. Ask us for a fresh one."
          : "Each store's report (its traffic on PuffPrice and its market report) opens only from a private link we send to the store."
      }
    >
      <p className="gp-p" style={{ marginTop: 18 }}>
        Work at this store? Claim your listing and we&apos;ll send your link to the address you give us, usually within one business day.
        Or email <a href="mailto:hi@puffprice.com">hi@puffprice.com</a>.
      </p>
      <div className="gp-cta">
        <b>Get your store&apos;s link</b>
        <span>Being listed is free, and nobody can buy position. Your first market report is free too.</span>
        <Link
          href={`/claim/${encodeURIComponent(slug)}`}
          style={{ background: "var(--pp-btn)", color: "var(--pp-btn-fg)", border: "1px solid var(--pp-btn-border)", fontWeight: 700, padding: "10px 16px", borderRadius: 10, textDecoration: "none", alignSelf: "flex-start" }}
        >
          Claim your listing
        </Link>
      </div>
    </GuideShell>
  );
}
