// Throwaway probe (read-only): what does SHARE Springfield's menu load?
// Opens the store's own site like a shopper (age gate included), finds the
// menu, and prints every admin-ajax / API request it makes with a sample of
// the response, so a menu reader can be written against the real calls.
import { chromium } from "playwright-core";

const START = ["https://everyoneshares.com/", "https://everyoneshares.com/menu/", "https://everyoneshares.com/shop/"];
const b = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, locale: "en-US", timezoneId: "America/Chicago" });
const p = await ctx.newPage();
const seen = [];
p.on("response", async (r) => {
  const u = r.url();
  if (!/admin-ajax|wp-json|leafbridge|api|graphql|products|menu/i.test(u)) return;
  if (/\.(js|css|png|jpg|svg|woff2?|gif|webp)(\?|$)/i.test(u)) return;
  let body = "";
  try { body = (await r.text()).slice(0, 1500); } catch {}
  const req = r.request();
  seen.push(u);
  console.log(`\n=== ${req.method()} ${r.status()} ${u.slice(0, 300)}`);
  if (req.postData()) console.log(`POST: ${req.postData().slice(0, 800)}`);
  console.log(`BODY: ${body.replace(/\s+/g, " ")}`);
});
for (const url of START) {
  try {
    console.log(`\n##### open ${url}`);
    await p.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
    for (const label of [/i('| a)?m 21|yes|enter|over 21|confirm/i]) {
      const btn = p.getByRole("button", { name: label }).or(p.getByRole("link", { name: label })).first();
      if (await btn.isVisible().catch(() => false)) { await btn.click().catch(() => {}); console.log("clicked age gate"); }
    }
    await p.waitForTimeout(8000);
    console.log(`title: ${await p.title()} · url now ${p.url()}`);
    const links = await p.$$eval("a[href]", (as) => as.map((a) => `${a.textContent?.trim().slice(0, 40)} -> ${a.href}`).filter((s) => /menu|shop|order|product|flower|rec/i.test(s)).slice(0, 25));
    console.log("menu-ish links:\n" + links.join("\n"));
    const text = (await p.evaluate(() => document.body.innerText)).replace(/\s+/g, " ").slice(0, 1200);
    console.log(`page text: ${text}`);
  } catch (e) { console.log(`ERR ${url}: ${e.message}`); }
}
await b.close();
console.log(`\napi-ish responses: ${seen.length}`);
