// app/privacy/page.tsx
// Privacy Policy — PuffPrice
// Stripe Customer Portal links here; this page must not 404.
// Plain-language, under 800 words. Server component (no "use client").

import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "PuffPrice Privacy Policy — what we collect (email, phone, ZIP, anonymous location), who we share it with (Stripe, Twilio, Resend, Google Analytics), and how to request deletion.",
  alternates: { canonical: "https://www.puffprice.com/privacy" },
};

export default function PrivacyPage() {
  return (
    <div style={{ fontFamily: "var(--font-body)", background: "var(--pp-paper)", minHeight: "100vh", color: "var(--pp-ink)" }}>
      <div>
        <header style={{ color: "var(--pp-ink)", padding: "clamp(2rem, 5vw, 4rem) clamp(1rem, 4vw, 2rem)", textAlign: "center", position: "relative", zIndex: 2 }}>
          <p className="pp-eyebrow" style={{ color: "var(--pp-muted)", marginBottom: 10 }}>Legal</p>
          <h1 style={{ fontFamily: "var(--font-body)", fontWeight: 800, fontSize: "clamp(2rem, 5vw, 3rem)", letterSpacing: "-0.035em", lineHeight: 1.1, marginBottom: 12, color: "var(--pp-ink)" }}>
            Privacy Policy
          </h1>
          <p style={{ color: "var(--pp-muted)", fontFamily: "var(--font-body)", maxWidth: 520, margin: "0 auto", lineHeight: 1.6, fontSize: "1rem" }}>
            Last updated: November 19, 2026. Short and specific.
          </p>
        </header>
      </div>

      <section style={{ maxWidth: 720, margin: "-32px auto 0", padding: "0 28px 80px", position: "relative" }}>
        <article style={{ background: "var(--pp-surface)", border: "1px solid var(--pp-border)", borderRadius: 14, padding: "32px 28px", lineHeight: 1.7, fontSize: "1.02rem" }}>

          <h2 style={h2}>The short version</h2>
          <p>
            PuffPrice is free to browse without an account. When you share data with us — by signing up for alerts or emailing us — we only use it for what you asked. We don&apos;t sell your data, and we don&apos;t share it with advertisers.
          </p>

          <h2 style={h2}>What we collect</h2>
          <p>
            <strong>No name or email</strong> if you just browse. We count visits and taps (store and deal views, directions, calls, searches) with Google Analytics and our own counts, using a random browser ID, not your identity. A store can see totals for its own page, never who you are. Details under &ldquo;Cookies and analytics&rdquo; below.
          </p>
          <p>
            <strong>Email</strong> — if you sign up for alerts. We use it to send you the alerts you asked for.
          </p>
          <p>
            <strong>Phone number</strong> — we don&apos;t collect one for alerts. Phone carriers block cannabis-related text messages, so alerts go by email.
          </p>
          <p>
            <strong>ZIP code</strong> — if you set a preferred ZIP to filter deals, we store the 5-digit ZIP. No street address.
          </p>
          <p>
            <strong>Approximate location</strong> — if you allow browser geolocation, we read it in the browser to rank deals by proximity. Your precise GPS coordinates are not sent to our server.
          </p>
          <p>
            <strong>My savings</strong> — if you tap &ldquo;Add it to my savings&rdquo; on a deal, the deal, the store, the date and the dollar amount (or what you said you paid) are saved in your browser only, for the <Link href="/savings" style={link}>My savings</Link> page. None of it is sent to us. Clearing your site data deletes it.
          </p>
          <p>
            <strong>Payment information</strong> — none. Shoppers never pay PuffPrice, so we never ask for a card.
          </p>

          <h2 style={h2}>Who we share it with</h2>
          <p>
            Each third party gets data for one narrow purpose:
          </p>
          <ul style={ul}>
            <li>
              <strong>Resend</strong> — email delivery for the alerts and weekly report you sign up for. Your email is sent to Resend only for sending messages you requested. Resend&apos;s policy: <a href="https://resend.com/legal/privacy-policy" style={link}>resend.com/legal/privacy-policy</a>.
            </li>
          </ul>
          <p>
            We do not sell data. We do not share with advertisers or data brokers. We do not use retargeting pixels.
          </p>

          <h2 style={h2}>Cookies and analytics</h2>
          <p>
            We use <strong>Google Analytics 4</strong> to understand which pages and city queries are working. GA4 sets a few first-party cookies and may collect anonymous identifiers, approximate location (country/city level, not precise), and device information. You can opt out by installing the <a href="https://tools.google.com/dlpage/gaoptout" style={link}>Google Analytics opt-out browser add-on</a>.
          </p>
          <p>
            We also keep our own simple counts, so we can tell a dispensary how many people looked at its page. When you open a store or deal page, or tap Directions, Call, Website, Order, Share, or a deal, or run a search, your browser sends us the event type, the store and deal it was for, the city, your search words (for searches only), the website you came from (just its name, like google.com), any campaign tag in the link (such as a counter card QR code), whether you&apos;re on a phone or a computer, and a random ID saved in your browser so we can count unique visitors. That ID isn&apos;t linked to your name, email, account, or anything else. We don&apos;t store your IP address or your full browser details with these counts. If your browser sends Do Not Track or Global Privacy Control, we don&apos;t count you at all, and clearing your site data resets the random ID.
          </p>
          <p>
            Two small cookies make the site work for you, and neither is sent to anyone else: <strong>pp_loc</strong> remembers the town you picked or, if you allowed location, your approximate spot, so deals are sorted by distance; <strong>pp_stars</strong> remembers the stores you added to &quot;My stores&quot; on this device. Starring or un-starring a store is counted the same way as the taps above. Clear your cookies to remove both.
          </p>
          <p>
            We do not use Facebook Pixel, TikTok Pixel, or any third-party advertising or retargeting tags.
          </p>

          <h2 style={h2}>How long we keep data</h2>
          <p>
            Alert-subscription data (email, phone, ZIP) is kept while your subscription is active and for 30 days after you unsubscribe. Stripe billing records are kept per Stripe&apos;s and applicable accounting-law retention (typically 7 years). Analytics data is retained per Google Analytics default (14 months).
          </p>

          <h2 style={h2}>Your rights</h2>
          <p>
            You can <strong>ask us to delete everything we have on you</strong> at any time by emailing{" "}
            <a href="mailto:matthew@jacarandapeoria.com" style={link}>matthew@jacarandapeoria.com</a> from the address we have on file. We delete your alert subscriptions, ZIP, and any support tickets within 14 days. Stripe billing records have their own retention we can&apos;t override.
          </p>
          <p>
            You can also <strong>see or correct</strong> what we have on you by emailing the same address. No account required — we&apos;ll verify you via the contact channel you provided.
          </p>

          <h2 style={h2}>Security</h2>
          <p>
            Data in transit is encrypted (TLS). Credentials are stored in managed secret stores, not in code. Our database access requires service-role authentication. We do not have a dedicated CISO — we&apos;re a small operation — so if you spot a security issue please report it privately to the email below rather than publicly.
          </p>

          <h2 style={h2}>Children</h2>
          <p>
            PuffPrice is for adults 21+. We don&apos;t knowingly collect data from anyone under 21. If you believe a minor submitted information to us, email us and we&apos;ll delete it.
          </p>

          <h2 style={h2}>Changes</h2>
          <p>
            Material changes get posted here with a new &quot;Last updated&quot; date. We&apos;ll email alert subscribers about any change that reduces their privacy meaningfully.
          </p>

          <h2 style={h2}>Contact</h2>
          <p>
            Privacy questions, deletion requests, and security reports: <a href="mailto:matthew@jacarandapeoria.com" style={link}>matthew@jacarandapeoria.com</a>.
          </p>

        </article>

        <p style={{ textAlign: "center", marginTop: 28, fontSize: ".85rem", fontFamily: "var(--font-body)", color: "var(--color-gray-500, var(--pp-muted))" }}>
          See also: <Link href="/terms" style={link}>Terms of Service</Link>
        </p>
      </section>
    </div>
  );
}

const h2: React.CSSProperties = {
  fontFamily: "var(--font-body)",
  fontSize: "1.05rem",
  fontWeight: 700,
  marginTop: 28,
  marginBottom: 8,
  color: "var(--pp-ink)",
  letterSpacing: "-0.01em",
};

const ul: React.CSSProperties = {
  paddingLeft: 22,
  marginTop: 4,
  marginBottom: 12,
};

const link: React.CSSProperties = {
  color: "var(--pp-signal)",
  textDecoration: "underline",
};
