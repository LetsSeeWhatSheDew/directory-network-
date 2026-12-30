// Usage: node docs/sales-kit-2026-11-10/make-market-reports.mjs <outDir> <slug> [slug…]
// BASE (env) = the site to print from: default http://localhost:3100 (dev server);
// the "Market report PDFs" workflow sets https://www.puffprice.com.
// PW_CHANNEL=chrome uses the installed Google Chrome (GitHub runners have it).
// STORE_LINK_SECRET (env, same value as Vercel) signs each store's private
// link (lib/storeLink.ts); without it the live site prints the locked page,
// so the script refuses to print rather than hand out a blank report.
import { chromium } from "playwright-core";
import { createHmac } from "node:crypto";
const BASE = process.env.BASE || "http://localhost:3100";
const SECRET = process.env.STORE_LINK_SECRET || "";
const local = /localhost|127\.0\.0\.1/.test(BASE);
if (SECRET.length < 16 && !local) {
  console.error("STORE_LINK_SECRET is not set (or under 16 characters): the live report pages are locked without it. Add it as a GitHub Actions secret (same value as Vercel).");
  process.exit(1);
}
// Same signature as lib/storeLink.ts signStoreLink with no expiry: HMAC-SHA256
// of "puffprice-store-link:v1:<slug>:", base64url. Checked against the page: a locked page aborts.
const sign = (slug) => createHmac("sha256", SECRET).update(`puffprice-store-link:v1:${slug}:`).digest("base64url");
(async () => {
  const b = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {});
  const p = await b.newPage();
  for (const s of process.argv.slice(3)) {
    const q = SECRET ? `?k=${encodeURIComponent(sign(s))}` : "";
    await p.goto(`${BASE}/for-dispensaries/${s}/market-report${q}`, { waitUntil: "networkidle", timeout: 180000 });
    await p.evaluate(() => document.fonts.ready);
    // Dec 30, 2026: the report's pager (app/for-dispensaries/ReportPager.tsx) has fitted every page to 11in.
    await p.waitForSelector(".mr-root[data-paged]", { state: "attached", timeout: 15000 }).catch(() => console.warn(`${s}: page fitting not confirmed; printing anyway`));
    const text = await p.evaluate(() => document.body.innerText);
    if (/ask puffprice for your private link|this link has expired/i.test(text)) {
      console.error(`${s}: the page is still locked (link signature not accepted). Not printed.`);
      process.exitCode = 1;
      continue;
    }
    await p.pdf({ path: `${process.argv[2]}/market-report-${s}.pdf`, width: "8.5in", height: "11in", printBackground: true, preferCSSPageSize: true });
    console.log("pdf", s);
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
