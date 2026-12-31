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

// The top pick in dollars (Dec 30, 2026; lib/cheapestDeal, the four-way team's rule A). The test data has one
// priced eighth deal near Peoria (Trinity on University, "Rythm 3.5g Flower $35") and a percent deal with a bigger
// number (NOXX, 25% off all flower). The ticket leads with the priced eighth, says "deal", gives its Puff Price and
// shelf price, says how many it was compared with, and names the lower eighth any menu we read lists.
test("Top pick in dollars: the flower page leads with the cheapest eighth deal, not the biggest percent", async ({ page }) => {
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (route) => route.fulfill({ status: 200, body: "" }));
  await page.goto("/deals/flower?city=Peoria");
  const ticket = page.locator(".g-ticket").first();
  await expect(ticket).toContainText(/Cheapest eighth deal near Peoria/i);
  await expect(ticket).toContainText("$43.75");
  await expect(ticket).toContainText(/Puff Price · tax in/i);
  await expect(ticket).toContainText(/Shelf price · \$35 · before tax/i);
  await expect(ticket).not.toContainText(/25\s*% off/);
  const notes = page.locator(".g-pick-note");
  await expect(notes.first()).toHaveText("The one eighth deal near Peoria with a price we can check.");
  await expect(notes.nth(1)).toContainText(/Lowest eighth on any menu we read near Peoria: \$\d+\.\d\d tax in at /);
  // A page with no priced deal at its size keeps the older pick and never says "cheapest".
  await page.goto("/deals/concentrates?city=Peoria");
  const other = page.locator(".g-ticket").first();
  if (await other.count()) await expect(other).not.toContainText(/cheapest/i);
});

// One dollar pick on every surface (Dec 31, 2026; Matthew: "Match every surface"). With no location, Deal of the
// Day, the homepage ticket and /deals/flower name the same deal (the test data's one priced eighth deal), and the
// share images built from it answer as images.
test("Deal of the Day, the homepage and /deals/flower name the same dollar pick; its images render", async ({ page, request }) => {
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (route) => route.fulfill({ status: 200, body: "" }));
  await page.goto("/deal-of-the-day");
  const hero = page.locator(".dt-hero");
  await expect(hero).toContainText(/Cheapest eighth deal · Central IL/i);
  await expect(hero).toContainText("$43.75");
  await expect(hero).toContainText(/Shelf price · \$35 · before tax/i);
  await expect(hero).toContainText("Trinity on University");
  await expect(hero).toContainText("The one eighth deal in Central IL with a price we can check.");
  await expect(page.locator("h1")).toContainText("Today's cheapest eighth deal");
  await page.goto("/");
  await expect(page.locator(".g-ticket").first()).toContainText(/Cheapest eighth deal · Central IL/i);
  await expect(page.locator(".g-ticket").first()).toContainText("$43.75");
  await page.goto("/deals/flower");
  await expect(page.locator(".g-ticket").first()).toContainText("$43.75");
  // Search titles name the ticket's deal by its shelf price (Dec 31, 2026); a town with no priced eighth keeps its
  // biggest-percent title.
  await page.goto("/city/peoria");
  await expect(page).toHaveTitle(/^Peoria, IL Dispensary Deals Today: \$35 Eighth Before Tax/);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /^Cheapest eighth deal in Peoria with a price we can check: Rythm 3\.5g Flower \$35 at Trinity on University, \$43\.75 tax in \(35% THC or under\), from a \$35 shelf price\./);
  await page.goto("/dispensary/trinity-on-university");
  await expect(page).toHaveTitle(/: \$35 Eighth Before Tax/);
  await page.goto("/city/east-peoria");
  await expect(page).toHaveTitle(/^East Peoria, IL Dispensary Deals Today: 25% Off/);
  for (const path of ["/og/deal-of-the-day?size=og", "/og/deal-of-the-day?size=post", "/og/today?size=post", "/og/today?size=og", "/og/city/peoria"]) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(200);
    expect(res.headers()["content-type"], path).toContain("image/png");
  }
});

// The 1g cart and 100mg edible rows (Dec 31, 2026; Matthew: "Cart + gummy cards / Add cheapest 1g cart and 100mg gummy
// deal cards on mixed pages"). Mixed pages (homepage, /deals/all, town, store) show each size's cheapest priced deal
// under the eighth ticket, labeled with its size and reach; a size with no priced deal has no row; single-type pages
// have none. Test data: nuEra East Peoria's "1g carts now $32" ($44.64), Wana 100mg $18 at Beyond / Hello Peoria
// ($24.30), Kiva 100mg $22 at Trinity on University ($29.70).
test("Cart and edible rows: mixed pages show each size's cheapest deal under the ticket, single-type pages don't", async ({ page }) => {
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (route) => route.fulfill({ status: 200, body: "" }));
  await page.goto("/");
  const rows = page.locator(".g-sizes .g-size");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText(/Cheapest 1g cart deal · Central IL/i);
  await expect(rows.nth(0)).toContainText("$44.64");
  await expect(rows.nth(0)).toContainText(/Puff Price · tax in/i);
  await expect(rows.nth(0)).toContainText("The one 1g cart deal in Central IL with a price we can check.");
  // "20% off vapes" names no product: the row names the size it was priced at (GPT-2, Dec 31).
  await expect(rows.nth(0)).toContainText("1g carts · 20% off · nuEra East Peoria");
  await expect(rows.nth(0)).toContainText("See the deal →");
  await expect(rows.nth(1)).toContainText(/Cheapest 100mg edible deal · Central IL/i);
  await expect(rows.nth(1)).toContainText("$24.30");
  await expect(rows.nth(1)).toContainText("Wana 100mg Gummies");
  // The shelf price is labeled, never a bare number beside the Puff Price (GPT-2, Dec 31).
  await expect(rows.nth(1)).toContainText(/SHELF PRICE · \$18 · BEFORE TAX/i);
  await expect(rows.nth(1)).toContainText("Lowest of 2 priced 100mg edible deals at 2 stores in Central IL.");
  await expect(rows.nth(1)).toHaveAttribute("href", /^\/deal\/[0-9a-f-]{36}$/);
  // Homepage only: the rows sit below the "What's your PUFF PRICE?" box, so the first phone screen stays the ticket
  // and the box (GPT-1, Dec 31).
  const pp = await page.locator("section.g-pp").first().boundingBox();
  const r = await rows.nth(0).boundingBox();
  expect(pp && r && r.y > pp.y + pp.height - 1).toBeTruthy();
  await page.goto("/deals/all?city=Peoria");
  await expect(rows.nth(0)).toContainText(/Cheapest 1g cart deal near Peoria/i);
  await expect(rows.nth(1)).toContainText(/Cheapest 100mg edible deal near Peoria/i);
  for (const path of ["/deals/flower", "/deals/edibles", "/deals/vapes"]) {
    await page.goto(path);
    await expect(page.locator(".g-size"), path).toHaveCount(0);
  }
  // A town with no priced eighth keeps its labeled percent ticket; the cart row still shows the town's priced cart.
  await page.goto("/city/east-peoria");
  await expect(page.locator(".g-ticket").first()).toContainText(/Biggest advertised discount in East Peoria/i);
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText(/Cheapest 1g cart deal in East Peoria/i);
  // A store page: its own price at each other size, no overall winner.
  await page.goto("/dispensary/trinity-on-university");
  // "at this store", not "here": "Cheapest ... here" can read as the area's cheapest (GPT-1, GPT-2, Dec 31).
  await expect(page.locator(".g-ticket").first()).toContainText(/Cheapest eighth deal at this store/i);
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText(/Cheapest 100mg edible deal at this store/i);
  await expect(rows.first()).toContainText("$29.70");
  await expect(rows.first()).toContainText("The one 100mg edible deal at this store with a price we can check.");
  // How we rank names the rows and who isn't in the comparison (GPT-1, Dec 31).
  await page.goto("/how-we-rank");
  await expect(page.locator("main")).toContainText("doesn't mean it costs more");
});

test("Cart and edible rows fit a 375px phone", async ({ page }) => {
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (route) => route.fulfill({ status: 200, body: "" }));
  await page.setViewportSize({ width: 375, height: 812 });
  for (const path of ["/", "/deals/all", "/city/peoria", "/dispensary/trinity-on-university"]) {
    await page.goto(path);
    await expect(page.locator(".g-size").first(), path).toBeVisible();
    const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(sideways, path).toBeLessThanOrEqual(1);
    // "See the deal →" stays on the label's first line, never a line of its own (Dec 31 live check).
    const label = await page.locator(".g-size .g-size-label").first().boundingBox();
    const go = await page.locator(".g-size .g-size-go").first().boundingBox();
    expect(label && go && Math.abs(go.y - label.y) < 6, path).toBeTruthy();
  }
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
