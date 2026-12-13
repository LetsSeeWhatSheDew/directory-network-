// Throwaway probe (read-only): SHARE Springfield's LeafBridge product format.
// Loads the store's own home page like a shopper, captures its own
// wizard_show_products call, replays it from the page for FLOWER / VAPORIZERS /
// EDIBLES sorted by price, and prints the full first product of each, so a
// menu reader can be written against the real shape. Also prints robots.txt.
import { chromium } from "playwright-core";

const b = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, locale: "en-US", timezoneId: "America/Chicago" });
const p = await ctx.newPage();
let captured = null;
p.on("request", (r) => {
  if (!captured && r.method() === "POST" && /admin-ajax\.php/.test(r.url()) && /action=wizard_show_products/.test(r.postData() || "")) captured = r.postData();
});
const robots = await (await fetch("https://everyoneshares.com/robots.txt")).text().catch((e) => `ERR ${e.message}`);
console.log(`robots.txt:\n${robots}`);
const wait = p.waitForRequest((r) => r.method() === "POST" && /admin-ajax\.php/.test(r.url()) && /action=wizard_show_products/.test(r.postData() || ""), { timeout: 60000 }).catch(() => null);
await p.goto("https://everyoneshares.com/", { waitUntil: "domcontentloaded", timeout: 45000 });
const got = await wait;
if (got && !captured) captured = got.postData();
console.log(`title: ${await p.title()} · ajax calls seen: ${got ? "yes" : "no"}`);
if (!captured) { console.log("no wizard_show_products call seen"); await b.close(); process.exit(0); }
const params = new URLSearchParams(captured);
console.log("\nparam keys:", [...params.keys()].join(" | "));
for (const cat of ["FLOWER", "VAPORIZERS", "EDIBLES"]) {
  const q = new URLSearchParams(params);
  for (const k of [...q.keys()]) if (/^(prod_categories|filter_attributes)\[/.test(k)) q.delete(k);
  for (const g of ["prod_categories", "filter_attributes"]) {
    q.set(`${g}[fetch_prod_count]`, "52");
    q.set(`${g}[categories]`, cat);
    q.set(`${g}[sort_order]`, "PRICE_ASC");
    q.set(`${g}[prod_slider]`, "true");
    q.set(`${g}[today_specials_only]`, "false");
  }
  const res = await p.evaluate(async (body) => {
    const r = await fetch("/wp-admin/admin-ajax.php", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded; charset=UTF-8" }, body, credentials: "include" });
    return { s: r.status, t: await r.text() };
  }, q.toString());
  console.log(`\n##### ${cat}: HTTP ${res.s}, ${res.t.length} bytes`);
  try {
    const j = JSON.parse(res.t);
    const list = j?.data?.products_list || [];
    console.log(`products: ${list.length}; data keys: ${Object.keys(j?.data || {}).join(", ")}`);
    if (list[0]) {
      const x = { ...list[0] }; delete x.description; delete x.images; delete x.descriptionHtml; delete x.effects;
      console.log(`FIRST PRODUCT: ${JSON.stringify(x).slice(0, 3500)}`);
    }
    console.log("name | variants (option/price/special):");
    for (const it of list.slice(0, 12)) console.log(`- ${it.name} | ${JSON.stringify(it.variants || it.Options || it.prices || null).slice(0, 300)}`);
  } catch (e) { console.log(`not JSON: ${res.t.slice(0, 500)}`); }
}
await b.close();
