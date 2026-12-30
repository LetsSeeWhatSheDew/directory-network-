// tests/e2e/report.spec.ts
// =============================================================================
// The market report's letter pages (Dec 30, 2026). Pages 1 and 2 ran past 11in
// and print cut off the store table, the offer and both footers. Now: every
// page is 11in tall in the letter layout and in print, footers count 1..N, the
// fixture report fits its planned pages, and a store with more data than a page
// holds (here: 30 extra rows in the store table) gets a continuation page, with
// nothing lost. The phone still reflows as one column.
// =============================================================================
import { test, expect, type Page } from "@playwright/test";

const LETTER = 1056; // 11in in CSS px

async function open(page: Page) {
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (route) => route.fulfill({ status: 200, body: "" }));
  await page.goto("/for-dispensaries/sample-report");
  await expect(page.locator(".mr-root[data-paged]")).toHaveCount(1);
}

/** Each page in the letter layout (what print uses), on any screen: height, overflow, footer number. */
const letterPages = (page: Page) =>
  page.evaluate(() => {
    const root = document.querySelector<HTMLElement>(".mr-root")!;
    root.classList.add("mr-letter");
    const out = Array.from(root.querySelectorAll<HTMLElement>(":scope > .mr-page")).map((p) => ({
      h: p.getBoundingClientRect().height,
      over: p.scrollHeight - p.clientHeight,
      pn: p.querySelector(":scope > .mr-foot .mr-pn")?.textContent ?? "",
    }));
    root.classList.remove("mr-letter");
    return out;
  });

const STORES = 'table[aria-label^="Every store near you, last 30 days"]';

test("Market report: every letter page is whole and numbered, on screen and in print", async ({ page }) => {
  await open(page);
  const pages = await letterPages(page);
  expect(pages.length).toBeGreaterThanOrEqual(5);
  pages.forEach((p, i) => {
    expect(p.h, `page ${i + 1} height`).toBeLessThanOrEqual(LETTER + 0.5);
    expect(p.over, `page ${i + 1} overflow`).toBeLessThanOrEqual(0);
    expect(p.pn).toBe(`${i + 1} / ${pages.length}`);
  });
  // The fixture report fits its planned pages: no continuation needed.
  expect(await page.locator(".mr-cont").count()).toBe(0);
  // Every section a store pays for is on a page.
  for (const h of ["What stands out", "Every store near you, last 30 days", "Price moves near you this week", "Shelf prices near you, with tax", "Your page on PuffPrice, last 30 days", "Your listing, as shoppers see it today", "What PuffPrice showed up for on Google", "How this report was made"])
    await expect(page.locator(".mr-page h2", { hasText: h }).first()).toBeAttached();
  await page.emulateMedia({ media: "print" });
  const printed = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>(".mr-root > .mr-page")).map((p) => p.getBoundingClientRect().height));
  for (const h of printed) expect(h).toBeCloseTo(LETTER, 0);
});

test("Market report: a store table longer than a page continues on the next page", async ({ page }) => {
  await open(page);
  const added = 30;
  const before = await page.evaluate(
    ({ sel, n }) => {
      const tb = document.querySelector(`${sel} tbody`)!;
      const count = tb.children.length;
      for (let i = 0; i < n; i++) tb.append(tb.children[i % count].cloneNode(true));
      window.dispatchEvent(new Event("beforeprint")); // the pager fits the pages again before printing
      return count;
    },
    { sel: STORES, n: added },
  );
  const pages = await letterPages(page);
  pages.forEach((p, i) => {
    expect(p.h, `page ${i + 1} height`).toBeLessThanOrEqual(LETTER + 0.5);
    expect(p.pn).toBe(`${i + 1} / ${pages.length}`);
  });
  const got = await page.evaluate((sel) => {
    const tables = Array.from(document.querySelectorAll(sel));
    return {
      cont: document.querySelectorAll(".mr-cont").length,
      tables: tables.length,
      heads: tables.filter((t) => t.querySelector("thead tr")).length,
      rows: tables.reduce((n, t) => n + t.querySelectorAll("tbody tr").length, 0),
      heading: document.querySelector(".mr-cont h2")?.textContent ?? "",
      notes: document.querySelectorAll(".mr-page .mr-note").length,
    };
  }, STORES);
  expect(got.cont).toBeGreaterThan(0);
  expect(got.tables).toBeGreaterThan(1);
  expect(got.heads).toBe(got.tables); // each part keeps the header row
  expect(got.rows).toBe(before + added); // no row lost
  expect(got.heading).toMatch(/\(continued\)$/);
});

test("Market report: on a phone the pages reflow, with no sideways scroll", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phone only");
  await open(page);
  const r = await page.evaluate(() => ({
    sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    pages: Array.from(document.querySelectorAll<HTMLElement>(".mr-root > .mr-page")).map((p) => ({ w: p.getBoundingClientRect().width, minH: getComputedStyle(p).minHeight })),
  }));
  expect(r.sideways).toBeLessThanOrEqual(1);
  for (const p of r.pages) {
    expect(p.w).toBeLessThan(390);
    expect(p.minH).toBe("0px");
  }
});
