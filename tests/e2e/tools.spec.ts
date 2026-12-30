// tests/e2e/tools.spec.ts
// =============================================================================
// The free tools after a tap, not just on load (smoke.spec.ts covers load).
// One stop (Dec 29, 2026): picking all three sizes must give a whole-list total
// or the plain "no store lists all of that" line, never NaN / undefined /
// $0.00, and never scroll sideways on a 390px phone. The coverage line must say
// how many read menus list the whole list (round 13).
// =============================================================================
import { test, expect } from "@playwright/test";

test("One stop: tapping all three sizes gives a whole-list answer that fits the screen", async ({ page }) => {
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (route) => route.fulfill({ status: 200, body: "" }));
  await page.goto("/one-stop");
  for (const name of [/1g cart/i, /100mg gummies/i]) {
    const b = page.getByRole("button", { name });
    if ((await b.getAttribute("aria-pressed")) !== "true") await b.click();
  }
  const win = page.locator(".ost-win");
  await expect(win).toContainText(/(\$\d+\.\d\d)|(lists all of that)/);
  const text = await win.innerText();
  for (const bad of [/\bNaN\b/, /\bundefined\b/, /\$0\.00\b/]) expect(text).not.toMatch(bad);
  const cover = await page.locator(".ost-cover").innerText();
  expect(cover).toMatch(/Comparing \d+/);
  if (/\$\d+\.\d\d/.test(text)) expect(cover).toMatch(/list everything on your list|lists everything on your list/);
  const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(sideways).toBeLessThanOrEqual(1);
});

// Is this a good price? (round 14, GPT-2): a typed shelf price gives a Puff Price total and a
// verdict; when a store lists it for less, the answer ends in a store tap (its own menu or
// directions), and the coverage line never says "N of the N" when more stores are nearby.
test("Good price: a typed shelf price gives a total, a verdict and a store to go to", async ({ page }) => {
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (route) => route.fulfill({ status: 200, body: "" }));
  await page.goto("/good-price");
  await page.getByLabel("Price on the shelf").fill("60");
  const out = page.locator(".gpt-out");
  await expect(out).toContainText(/\$\d+\.\d\d/);
  const text = await out.innerText();
  for (const bad of [/\bNaN\b/, /\bundefined\b/, /\$0\.00\b/, /\bnull\b/]) expect(text).not.toMatch(bad);
  if (/for less \(any brand or strain\)/.test(text)) {
    const go = page.locator(".gpt-go a");
    expect(await go.count()).toBeGreaterThan(0);
    for (const href of await go.evaluateAll((as) => as.map((a) => a.getAttribute("href") || ""))) expect(href).toMatch(/^https:\/\//);
  }
  const m = text.match(/We read (\d+) of the (\d+) store menus/);
  if (m) expect(Number(m[2])).toBeGreaterThan(Number(m[1]));
  const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(sideways).toBeLessThanOrEqual(1);
});

// Find this product (Dec 30, 2026; GPT-1's pick): the first screen compares the same product
// across menus near the town, every price is a real amount, a search narrows it, and nothing
// scrolls sideways on a phone.
test("Find this product: same product, different prices, searchable, fits the screen", async ({ page }) => {
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (route) => route.fulfill({ status: 200, body: "" }));
  await page.goto("/find-product");
  const res = page.locator(".fpt-res");
  await expect(res).toContainText(/Same menu-listed product, different prices near|nothing to compare/);
  const text = await page.locator("main").innerText();
  for (const bad of [/\bNaN\b/, /\bundefined\b/, /\$0\.00\b/, /\bnull\b/]) expect(text).not.toMatch(bad);
  const cards = page.locator(".fpt-card");
  if ((await cards.count()) > 0) {
    await expect(cards.first()).toContainText(/\$\d+\.\d\d/);
    await expect(page.locator(".fpt-cover")).toContainText(/We read the online menus of \d+/);
    const brandWord = ((await cards.first().locator(".fpt-name").innerText()).split(/\s+/)[0] || "").replace(/[^A-Za-z0-9]/g, "");
    await page.getByLabel("Brand or product").fill(brandWord);
    await expect(res).toContainText(/match(es)? “/);
    await page.getByLabel("Brand or product").fill("zzqx-no-such-product");
    await expect(res).toContainText(/Nothing near .* matches/);
  }
  const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(sideways).toBeLessThanOrEqual(1);
});

// Dec 30, 2026 (Matthew: "click here to find out exactly what you'll pay when you walk out the door"): the
// homepage Puff Price receipt opens in place, the tax lines add up, and it fits a 390px phone.
test("Homepage Puff Price receipt: opens in place, $40 flower in Peoria = $50.00, fits the screen", async ({ page }) => {
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (route) => route.fulfill({ status: 200, body: "" }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const close = page.getByRole("button", { name: /close/i });
  if (await close.isVisible().catch(() => false)) await close.click();
  await page.getByRole("link", { name: /walking out the door/i }).click();
  const rcpt = page.locator(".g-rcpt");
  await expect(rcpt).toBeVisible();
  await rcpt.getByRole("combobox").selectOption("Peoria");
  await expect(rcpt.locator(".g-rcpt-total")).toContainText("$50.00");
  // Every tax named in plain sight (Matthew read "$50" as "$40 plus the 10% tax").
  await expect(rcpt.locator(".g-rcpt-taxes")).toHaveText("$10.00 in tax: cannabis $4.00 · state $2.50 · local $1.10 · county $1.20 · city $1.20");
  await rcpt.locator("summary").click();
  await expect(rcpt.locator(".g-rcpt-math")).toContainText("Illinois cannabis tax, 10%");
  await rcpt.getByRole("radio", { name: /edible/i }).click();
  await expect(rcpt.locator(".g-rcpt-total")).not.toContainText("$50.00");
  // East Peoria: NOXX and nuEra pay 2.25% local sales tax, not the 3.25% at Cloud 9's address.
  await rcpt.getByRole("radio", { name: /pre-roll/i }).click();
  await rcpt.getByRole("combobox").selectOption({ label: "East Peoria: NOXX, nuEra" });
  await expect(rcpt.locator(".g-rcpt-math")).toContainText("East Peoria sales tax, 2.25%");
  await rcpt.getByRole("combobox").selectOption({ label: "Springfield: SHARE (Southern View)" });
  await expect(rcpt.locator(".g-rcpt-math")).toContainText("Southern View sales tax, 1.5%");
  const text = await rcpt.innerText();
  expect(text).not.toMatch(/NaN|undefined/);
  const sideways = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  expect(sideways).toBe(false);
});

// A ticket's "Check your Puff Price" link opens the receipt filled in: $32 vape cart at nuEra East Peoria
// (2.25% local) = $32 x (1 + 25% + 6.25% + 2.25% + 3% + 3%) = $44.64.
test("Homepage receipt opens filled in from a ticket link", async ({ page }) => {
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (route) => route.fulfill({ status: 200, body: "" }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#pp=32~concentrate~East%20Peoria~nuera-east-peoria");
  const rcpt = page.locator(".g-rcpt");
  await expect(rcpt).toBeVisible();
  await expect(rcpt.getByRole("combobox")).toHaveValue("East Peoria|noxx-east-peoria,nuera-east-peoria");
  await expect(rcpt.locator(".g-rcpt-total")).toContainText("$44.64");
});

// The cheapest board's bundle line (Dec 30, 2026, Matthew): the list still ranks one pack per store; a store's own
// bundle on the same size that comes to less each sits under its price, tax in, with the offer before tax, and
// links to the deal. Fixture: nuEra East Peoria's one pack is $20 ($26.90 tax in); "3 for $45 Wana 100mg Gummies"
// is $15 each, $20.18 each tax in (34.5% at nuEra's address).
test("Cheapest board: a cheaper-each bundle shows under the store's one-pack price and fits the screen", async ({ page }) => {
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (route) => route.fulfill({ status: 200, body: "" }));
  await page.goto("/cheapest/east-peoria");
  const sec = page.locator("section", { has: page.locator("#cp-gummies_100mg") });
  const row = sec.locator(".cp-row", { hasText: "nuEra East Peoria" });
  await expect(row.locator(".cp-r b")).toHaveText("$26.90");
  await expect(row.locator("a.cp-bundle")).toHaveText("or $20.18 each in a bundle");
  await expect(row.locator(".cp-bundle-s")).toHaveText("3 for $45 + tax");
  expect(await row.locator("a.cp-bundle").getAttribute("href")).toMatch(/^\/deal\/[0-9a-f-]+$/);
  // Ranking unchanged: one pack decides the order.
  await expect(sec.locator(".cp-row").first()).toContainText("Cookies Peoria Heights");
  const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(sideways).toBeLessThanOrEqual(1);
});
