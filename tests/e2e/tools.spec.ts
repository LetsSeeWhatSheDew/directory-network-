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
