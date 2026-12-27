import type { NextConfig } from "next";

// ── Security headers ────────────────────────────────────────────────────
// Enforced CSP: only directives that can't break a page (no framing by other
// sites, no <base>/<object> injection, forms post only to us, http→https).
// Report-only CSP: the full allow-list. Browsers log violations to the
// console without blocking anything; once it's quiet in production, move it
// to the enforced header. Every third party the site uses today is listed:
//   scripts  Google Analytics (googletagmanager), Vercel toolbar on previews
//   connect  Supabase, GA collect, Sentry ingest, OSM Nominatim (LocationAware),
//            Vercel analytics (same origin: /_vercel/*)
//   images   any https (store logos live on each store's own site; Google
//            Places photos redirect to googleusercontent; OSM map tiles)
//   frames   Google Maps embed (was on /l/[id], removed 2026-12; allowance kept)
//   fonts    self-hosted next/font, plus Google Fonts on two /lab pages
const SUPABASE_ORIGIN = (process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hnbjufmtmrhexmdrfubw.supabase.co").replace(/\/$/, "");
const isDev = process.env.NODE_ENV !== "production";

const ENFORCED_CSP = [
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
  "form-action 'self'",
].join("; ");

const REPORT_ONLY_CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://www.googletagmanager.com https://vercel.live`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https://fonts.gstatic.com",
  `connect-src 'self' ${SUPABASE_ORIGIN} https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://nominatim.openstreetmap.org https://*.ingest.sentry.io https://*.ingest.us.sentry.io https://vercel.live wss://ws-us3.pusher.com`,
  "frame-src https://maps.google.com https://www.google.com https://vercel.live",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
  "form-action 'self'",
].join("; ");

const SECURITY_HEADERS = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  // Geolocation stays available to our own pages ("deals near me").
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=(), usb=(), browsing-topics=(), interest-cohort=()" },
  { key: "Content-Security-Policy", value: ENFORCED_CSP },
  { key: "Content-Security-Policy-Report-Only", value: REPORT_ONLY_CSP },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // `next dev` otherwise appends its own agent notes to CLAUDE.md on every run.
  agentRules: false,
  typescript: {
    ignoreBuildErrors: true,
  },
  // Share-image fonts are read from disk by the /og routes (app/og/shared.tsx).
  outputFileTracingIncludes: {
    "/og/**": ["./app/og/fonts/**", "./app/og/wink-seal.png", "./app/og/cast/**"],
  },
  // Next 16 removed the `eslint` key from NextConfig — ESLint flat
  // config (eslint.config.mjs) drives linting now. Build does not
  // run eslint automatically, so no opt-out needed here.
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  async redirects() {
    return [
      // SEO consolidation: /dispensary/[slug] is the canonical listing URL.
      // /l/[slug] was the legacy "GO HERE" surface; 308 keeps method/body
      // and tells crawlers the move is permanent.
      {
        source: "/l/:slug",
        destination: "/dispensary/:slug",
        permanent: true,
      },
      // Breathe consolidation (2026-09-23): legacy/off-scope pages.
      { source: "/cannabis", destination: "/", permanent: true },
      // Out of the Central IL scope: Missouri pages were removed 2026-11-11.
      { source: "/cannabis/missouri", destination: "/", permanent: true },
      { source: "/cannabis/missouri/:path*", destination: "/", permanent: true },
      { source: "/grow", destination: "/for-dispensaries", permanent: true },
      { source: "/early-access", destination: "/alerts", permanent: true },
      // Pro ($0.99/mo) dropped 2026-11-19: alerts are free; the pricing page is gone.
      { source: "/upgrade", destination: "/alerts", permanent: true },
      { source: "/upgrade/:path*", destination: "/alerts", permanent: true },
      // There's no /deals index; the list lives at /deals/all.
      { source: "/deals", destination: "/deals/all", permanent: true },
      // The savings "dashboard" counted deal clicks as savings; /savings now
      // adds up only deals the shopper marked used (Dec 12, 2026).
      { source: "/savings/dashboard", destination: "/savings", permanent: true },
      // /about/index described a statewide blended $/g "index" — against the
      // no-blended-price rule. The real index is the per-city Deal Index.
      { source: "/about/index", destination: "/deal-index", permanent: true },
      // Fewer, sharper pages (Dec 2026). /best-deals/:city answered the same
      // question as the city page ("best deals in Peoria today") and split its
      // search traffic. lib/answers keeps the answer text for llms-full.txt.
      // Storeless towns have no city page; send them to the nearest one
      // (lib/visibility EMPTY_CENTRAL_IL_CITIES). These must precede the catch-all.
      { source: "/best-deals/bartonville", destination: "/city/peoria", permanent: true },
      { source: "/best-deals/morton", destination: "/city/east-peoria", permanent: true },
      { source: "/best-deals/washington", destination: "/city/east-peoria", permanent: true },
      { source: "/best-deals/:city", destination: "/city/:city", permanent: true },
      // One deal-submission flow: /deals/submit → deal_submissions → the
      // /admin/submissions approve/reject queue. The old form wrote inactive
      // rows straight into deals, where no review screen ever showed them.
      { source: "/dispensary/submit-deal", destination: "/deals/submit", permanent: true },
      { source: "/dispensary/submit-deal/:path*", destination: "/deals/submit", permanent: true },
    ];
  },
};

export default nextConfig;
