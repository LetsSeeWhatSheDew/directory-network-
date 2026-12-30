// scripts/scrape-rendered-deals.ts
// =============================================================================
// Real-browser deal scrape for stores whose menus only exist after
// JavaScript runs (Dutchie / Jane / Sweed / Treez / LeafBridge embeds). Runs
// on Matthew's Mac (launchd, 06:15 + 12:15 via scripts/run-rendered-scrape.sh)
// because it needs a real Chrome; the Vercel cron keeps handling the static
// sites.
//
// Same rules as the static scraper: each store's OWN site only (never an
// aggregator), robots.txt respected, same extractor, same dedupe. Pages that
// answer with a bot challenge are skipped — we never try to solve them.
// Deals it writes carry source='website_rendered' so the two scrapers never
// retire each other's deals.
//
//   npx tsx scripts/scrape-rendered-deals.ts            # dry run, prints plan
//   npx tsx scripts/scrape-rendered-deals.ts --apply    # writes + logs scraper_runs
//   npx tsx scripts/scrape-rendered-deals.ts --slug=cloud-9
//   npx tsx scripts/scrape-rendered-deals.ts --slug=nuera,trinity   # several stores
//   npx tsx scripts/scrape-rendered-deals.ts --menus-only   # skip deals, menu prices only
//   npx tsx scripts/scrape-rendered-deals.ts --no-menus     # deals only (old behaviour)
//
// MENU PRICES (2026-09-25): after the deals pass, the same browser reads
// product-level shelf prices for an eighth, a 1g cart and 100mg gummies from
// each store's own online menu (lib/scraper/menuCapture.ts MENU_SOURCES):
// ONE page load per store plus the data calls that page itself makes when a
// shopper taps a category. Each store gets STORE_BUDGET_MS; no store starts
// after the menu clock's stop time (lib/scraper/menuClock.ts): MENU_DEADLINE_MS
// counted from the start of the MENU phase, capped so the last store finishes
// before HARD_DEADLINE_MS (2026-12-30: it used to count from the script start,
// so a long deals pass left 0 menus — GitHub run #219). --apply writes
// menu_snapshots + menu_items (the menu-baseline pipeline tables); a dry run
// prints a per-store summary.
// 2026-09-27: + Jane/Algolia (nuEra x4, High Haven) and Treez HTML (Trinity
// x2) readers; RISE's chain-wide IL deals page for the three Bloom stores.
//   npx tsx scripts/scrape-rendered-deals.ts --menus-only --slug=nuera
//   npx tsx scripts/scrape-rendered-deals.ts --no-menus --slug=beyond-hello-peoria
//
// Dry runs only READ, so they work with the public anon key.
// Optional env for non-Mac hosts: PW_EXECUTABLE_PATH (Chromium binary instead
// of the installed Chrome channel), PW_PROXY (browser proxy server URL).
//
// HANG PROTECTION (2026-09-25 — a run sat in status='running' for 11+ hours):
//   * every navigation / selector / evaluate has its own timeout, and each
//     page fetch is capped by PAGE_BUDGET_MS with Promise.race;
//   * each store gets STORE_BUDGET_MS (runCilScrape perListingTimeoutMs);
//   * no new store starts after SOFT_DEADLINE_MS (run finishes 'partial');
//   * HARD_DEADLINE_MS: a timer finalizes the scraper_runs row and calls
//     process.exit no matter what the event loop is stuck on;
//   * SIGTERM/SIGINT/uncaught errors finalize the row and exit;
//   * the browser is always closed in finally (itself time-boxed);
//   * on startup, this script's own 'running' rows older than 1 hour are
//     marked failed ("abandoned — process never finished").
// =============================================================================
import { readFileSync, mkdirSync, writeFileSync, renameSync } from "node:fs";
import { chromium, type Browser, type BrowserContext, type Frame, type Page } from "playwright-core";
import { runCilScrape, type HtmlFetcher, type ScraperSummary } from "../lib/scraper/cil-deal-scraper";
import { insertScraperRun, finishScraperRun, abortScraperRun, markAbandonedRuns } from "../lib/scraper/runLog";
import { isAllowedByRobots } from "../lib/scraper/cil-deal-scraper";
import {
  MENU_SOURCES, MENU_NOT_COVERED, captureStoreMenu, persistStoreMenu, otdPrice, orderMenuStores, parseMenuOrderState,
  type StoreMenuResult, type MenuOrderState,
} from "../lib/scraper/menuCapture";
import { REF_UNITS, REF_DEF } from "../lib/menuPrices";
import { menuStopAt, fmtMinSec, fullMenuAllowance } from "../lib/scraper/menuClock";
import { saveStoreProducts } from "../lib/scraper/storeProducts";
import { trimOldMenuItems, describeTrim } from "../lib/scraper/menuTrim";
import { PageReadRecorder, describeTotals, type PageReadKind } from "../lib/scraper/pageReads";
import {
  tidyPromoName, notACannabisDeal, namesPastDate, DEAL_SIGNAL, offerCatalog,
  RISE_IL_DEALS_URL, isRiseIlDealsUrl, pageSaysAllIllinois, parseRiseDealCards, BLOOM_IL_STORES, readDealCards,
} from "../lib/scraper/renderedDeals";

try {
  for (const line of readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
} catch {
  /* no .env.local — rely on the environment */
}
const SB = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hnbjufmtmrhexmdrfubw.supabase.co";
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;
const APPLY = process.argv.includes("--apply");
// Reads (listings, existing deals) work with the anon key; writes need the service key.
const READ_KEY = SERVICE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SLUG = process.argv.find((a) => a.startsWith("--slug="))?.split("=")[1];
// --slug=a,b,c matches any store whose slug contains one of the parts.
const SLUG_PARTS = (SLUG || "").split(",").map((x) => x.trim()).filter(Boolean);
const slugMatches = (slug: string) => SLUG_PARTS.some((p) => slug.includes(p));
const CIL = new Set(["peoria", "east peoria", "peoria heights", "pekin", "bloomington", "normal", "champaign", "urbana", "springfield"]);

// Time budgets. Each can be overridden with an env var of the same name
// (testing / ops). The Mac wrapper (run-rendered-scrape.sh) reads only NOXX
// under its own 300 s limit. GitHub Actions gives the job 25 min
// (timeout-minutes) with about a minute of setup, so HARD_DEADLINE_MS is 22 min.
// The deals pass stops starting stores at SOFT_DEADLINE_MS (from the script
// start); the menu phase gets MENU_DEADLINE_MS from its OWN start, capped by
// the hard deadline (lib/scraper/menuClock.ts).
const budget = (name: string, fallback: number) => Number(process.env[name]) || fallback;
const NAV_TIMEOUT_MS = budget("NAV_TIMEOUT_MS", 30_000);
const ACTION_TIMEOUT_MS = budget("ACTION_TIMEOUT_MS", 10_000);
const PAGE_BUDGET_MS = budget("PAGE_BUDGET_MS", 60_000);
const STORE_BUDGET_MS = budget("STORE_BUDGET_MS", 90_000);
const SOFT_DEADLINE_MS = budget("SOFT_DEADLINE_MS", 14 * 60_000);
const HARD_DEADLINE_MS = budget("HARD_DEADLINE_MS", 22 * 60_000);
// Removing old same-day menu copies after the run (menuTrim.ts): at most this long.
const TRIM_BUDGET_MS = budget("TRIM_BUDGET_MS", 60_000);
const MENU_DEADLINE_MS = budget("MENU_DEADLINE_MS", 11 * 60_000);
// Every page and data response the reader loads from a store's own site is
// kept as a dated copy (lib/scraper/pageReads.ts; Matthew Dec 30: "shouldnt we
// be saving EVERYTHING"). --apply only; dry runs keep nothing.
const pageReads = new PageReadRecorder(APPLY && SERVICE_KEY ? { supabaseUrl: SB, serviceKey: SERVICE_KEY } : null, "rendered");
const MENUS_ONLY = process.argv.includes("--menus-only");
// How long the end of the menu phase waits for background product saves.
const PRODUCT_SAVE_WAIT_MS = 90_000;
const NO_MENUS = process.argv.includes("--no-menus");
const TRIGGER = "manual" as const;

const TRACKER_FRAME = /doubleclick|googletagmanager|google-analytics|facebook|hotjar|mathtag|sitescout|stackadapt|nytrng|challenges\.cloudflare/;

function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  let t: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    p,
    new Promise<T>((_, reject) => {
      t = setTimeout(() => reject(new Error(`timeout after ${ms}ms: ${label}`)), ms);
    }),
  ]).finally(() => clearTimeout(t));
}

async function targets(): Promise<string[]> {
  const H = { apikey: READ_KEY!, Authorization: `Bearer ${READ_KEY}` };
  const listings: Array<{ slug: string; city: string; website: string | null }> = await (
    await fetch(`${SB}/rest/v1/master_listings?select=slug,city,website&project_tag=eq.green&is_active=eq.true&state=eq.IL`, {
      headers: H,
      signal: AbortSignal.timeout(20_000),
    })
  ).json();
  // Stores the static scraper covers are left alone: any store with a live
  // deal from source='website' is handled by the Vercel cron.
  const staticLive: Array<{ listing_slug: string }> = await (
    await fetch(`${SB}/rest/v1/deals?select=listing_slug&project_tag=eq.green&is_active=eq.true&source=eq.website`, {
      headers: H,
      signal: AbortSignal.timeout(20_000),
    })
  ).json();
  const covered = new Set(staticLive.map((d) => d.listing_slug));
  return listings
    // A store with a known deals page is a target even while its website
    // field is blank (see sql/migrations/2026-09-25-website-fixes.sql).
    .filter((l) => (l.website || RENDERED_URLS[l.slug]?.length) && CIL.has((l.city || "").toLowerCase()))
    .filter((l) => (SLUG ? slugMatches(l.slug) : !covered.has(l.slug)))
    .map((l) => l.slug);
}

// Where each JS-menu store publishes its deals on its OWN domain (embedded
// POS menus on the store's domain count as direct — docs/deal-data-policy.md).
// Found with scripts/probe-rendered-deals.ts + scripts/dump-rendered-text.ts;
// per-store evidence in docs/ops/2026-09-25-scraper-coverage.md. Stores not
// listed fall back to the static scraper's candidate URLs. An empty list
// means "no deals page of its own — do not guess".
export const RENDERED_URLS: Record<string, string[]> = {
  "aroma-hill-peoria": ["https://shop.aromahillcannabis.com/peoria/menu/discounts?promo=deals"],
  "maribis-springfield": ["https://maribisllc.com/springfield/"],
  // Dutchie-embedded specials lists on the store's own domain.
  "noxx-east-peoria": ["https://noxx.com/stores/noxx-peoria/specials"],
  "ascend-cannabis-horizon-drive": ["https://letsascend.com/stores/springfield-horizon-drive-illinois/specials"],
  "ascend-cannabis-downtown-springfield": ["https://letsascend.com/stores/springfield-adams-street-illinois/specials"],
  "high-profile-cannabis-springfield": ["https://highprofilecannabis.com/stores/il-springfield-hp/specials"],
  // LeafBridge (WordPress) specials grid fed by the store's Dutchie POS.
  "share-springfield": ["https://everyoneshares.com/specials/"],
  // Treez/GapCommerce storefront. Store-level promotions are the per-store
  // "Hot $90 Ounce" product groups; the promotion cards on /deals are empty.
  // group_id values come from the homepage "$90 Ounces" carousel and change
  // when Trinity rebuilds the group — re-probe if these stop matching.
  "trinity-on-glen": ["https://www.trinitydispensaries.com/product-group/glen-hot-90-ounce-deals?group_id=7131514f-d658-4463-8d49-96b145531732"],
  "trinity-on-university": ["https://www.trinitydispensaries.com/product-group/university-hot-90-oz-deals?group_id=b2b9a4c4-7638-4856-aee8-b05e0dbcdfec"],
  // Cresco/Sunnyside platform (store transitioned in 2026).
  "shangri-la-springfield": ["https://www.shangrila-springfield.shop/page/specials-shangri-la"],
  // Now Green Thumb "Bloom Wellness" stores on risecannabis.com (Cloudflare
  // Turnstile — blocked from datacenter IPs; may load from the Mac). RISE
  // posts its IL promotions on one chain-wide page, not the store pages; the
  // fetcher reads it once per run and keeps only the cards that name this
  // store or say "all Illinois locations" (lib/scraper/renderedDeals.ts).
  "beyond-hello-peoria": ["https://risecannabis.com/dispensaries/illinois/bloom-wellness-peoria/", RISE_IL_DEALS_URL],
  "ayr-wellness-normal": ["https://risecannabis.com/dispensaries/illinois/bloom-wellness-normal-bradford/", RISE_IL_DEALS_URL],
  "revolution-dispensary-normal": ["https://risecannabis.com/dispensaries/illinois/bloom-wellness-normal-northbrook/", RISE_IL_DEALS_URL],
  // Website on file is The Dispensary FULTON; the chain lists no Champaign
  // store and thedispensarychampaign.com redirects to the Fulton site.
  "the-dispensary-champaign": [],
};

// Structured, store-published specials lists. When one of these is present
// it is the complete promotion list for the store, so the page's product
// cards ("40% off" badges on individual items) are NOT run through the text
// patterns.
async function structuredSpecials(f: Frame): Promise<string[]> {
  return withTimeout(
    f.evaluate(() => {
      const out: string[] = [];
      // Dutchie embedded menus (store domain /stores/<slug>/specials):
      // each special is a link to …/specials/sale/<id> or …/specials/offer/<id>.
      // A special can appear twice (promo carousel + the list); keyed by its
      // id, the list's name — which comes later in the page — wins.
      const byId = new Map<string, string>();
      for (const a of Array.from(document.querySelectorAll('a[href*="/specials/sale/"], a[href*="/specials/offer/"]'))) {
        const t = ((a as HTMLElement).innerText || "").split("\n").map((x) => x.trim()).find((x) => x.length > 3 && !/^shop$/i.test(x));
        if (t) byId.set((a as HTMLAnchorElement).pathname.replace(/\/+$/, ""), t);
      }
      out.push(...byId.values());
      // LeafBridge specials grid: hidden .special_title inside each tab.
      for (const el of Array.from(document.querySelectorAll(".specials_tab .special_title"))) {
        const t = (el.textContent || "").trim();
        if (t) out.push(t);
      }
      return out;
    }),
    ACTION_TIMEOUT_MS,
    "structured specials"
  ).catch(() => [] as string[]);
}

// Store-named product groups where every item carries the price the group
// is named for: "Glen Hot 90 Ounce Deals" with ≥3 items at "$90 / 28g" →
// "$90 ounces (select strains)". The group name has to state the price, so
// generic product grids never qualify.
async function uniformPriceGroup(page: Page): Promise<string | null> {
  const info = await withTimeout(
    page.evaluate(() => ({
      names: [document.title, ...Array.from(document.querySelectorAll("h1, h2, [aria-current=page]")).map((h) => (h as HTMLElement).innerText || "")],
      text: document.body?.innerText || "",
    })),
    ACTION_TIMEOUT_MS,
    "uniform price group"
  ).catch(() => null);
  if (!info) return null;
  const SIZE_WORD: Record<string, string> = { "28g": "ounces", "14g": "half ounces", "7g": "quarters", "3.5g": "eighths" };
  for (const name of info.names) {
    if (!/\bdeals?\b|\bspecials?\b/i.test(name)) continue;
    const price = name.match(/\$?\b(\d{2,3})\b/)?.[1];
    if (!price) continue;
    const re = new RegExp(`(?:^|\\n)\\$${price}(?:\\.00)?\\s*\\n\\s*\\/\\s*\\n?\\s*(28g|14g|7g|3\\.5g)\\b`, "gi");
    const sizes = [...info.text.matchAll(re)].map((m) => m[1].toLowerCase());
    if (sizes.length >= 3 && sizes.every((s) => s === sizes[0])) {
      return `$${price} ${SIZE_WORD[sizes[0]]} (select strains)`;
    }
  }
  return null;
}

const GATE_BUTTON = /^(yes|i am 21|i'm 21|i am over 21|i'm over 21|enter|yes, i am 21\+?|i'?m at least 21|i am at least 21)/i;

async function passAgeGate(page: Page): Promise<boolean> {
  for (const role of ["button", "link"] as const) {
    const gate = page.getByRole(role, { name: GATE_BUTTON }).first();
    if (await gate.isVisible({ timeout: 1000 }).catch(() => false)) {
      await gate.click({ timeout: ACTION_TIMEOUT_MS }).catch(() => {});
      return true;
    }
  }
  return false;
}

function makeFetcher(ctx: BrowserContext): HtmlFetcher {
  // Loads a page, clicks through an age gate and returns false on a bot
  // challenge (skipped, never solved).
  const openPage = async (url: string, page: Page): Promise<boolean> => {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: NAV_TIMEOUT_MS });
    // Age gate: click through a visible "Yes / I'm 21" control if present.
    if (await passAgeGate(page)) {
      await page.waitForLoadState("domcontentloaded", { timeout: NAV_TIMEOUT_MS }).catch(() => {});
      await page.waitForTimeout(1500);
      // Some gates (Trinity) drop the return path and land on "/" — go back
      // to the page we were asked for.
      const want = new URL(url);
      const got = new URL(page.url());
      if (got.host !== want.host || got.pathname.replace(/\/+$/, "") !== want.pathname.replace(/\/+$/, "")) {
        await page.goto(url, { waitUntil: "domcontentloaded", timeout: NAV_TIMEOUT_MS });
      }
    }
    await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(2500);
    const title = (await withTimeout(page.title(), ACTION_TIMEOUT_MS, "title")).toLowerCase();
    return !/just a moment|attention required|access denied|verify you are human/.test(title);
  };

  const fetchOnce = async (url: string, page: Page): Promise<string[] | null> => {
    if (!(await openPage(url, page))) return null;

    // Structured specials lists (Dutchie embeds, LeafBridge) and store-named
    // uniform-price groups (Treez) — complete, store-published lists.
    const structured: string[] = [];
    for (const f of page.frames()) {
      if (TRACKER_FRAME.test(f.url())) continue;
      structured.push(...(await structuredSpecials(f)));
    }
    const group = await uniformPriceGroup(page);
    if (group) structured.push(group);
    const cleanStructured = [
      ...new Set(
        structured
          .map(tidyPromoName)
          .filter((t) => t.length > 4 && t.length < 90 && DEAL_SIGNAL.test(t) && !namesPastDate(t) && !notACannabisDeal(t))
      ),
    ];
    if (cleanStructured.length) return [offerCatalog(cleanStructured)];

    // Rendered menus carry per-PRODUCT JSON-LD offers — never treat those
    // as deals. Strip them; the store's own promotion list (below) is the
    // only structured source we trust here.
    const stripLd = (h: string) => h.replace(/<script\s+[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi, "");
    const out = [stripLd(await withTimeout(page.content(), ACTION_TIMEOUT_MS, "content"))];
    const promos: string[] = [];
    for (const f of page.frames()) {
      if (TRACKER_FRAME.test(f.url())) continue;
      if (f !== page.mainFrame()) {
        try { out.push(stripLd(await withTimeout(f.content(), ACTION_TIMEOUT_MS, "frame content"))); } catch {}
      }
      // Sweed storefronts list each promotion as a link to
      // /menu/discounts/<name>-<id>; its text is the store's own deal name.
      try {
        const names = await withTimeout(
          f.$$eval('a[href*="/menu/discounts/"]', (as) =>
            as.map((a) => {
              const t = ((a as HTMLElement).innerText || "").split("\n").map((x) => x.trim()).find((x) => x.length > 3) || "";
              const slug = ((a as HTMLAnchorElement).pathname.split("/").pop() || "").replace(/-\d+$/, "");
              return t || slug.replace(/-/g, " ");
            })
          ),
          ACTION_TIMEOUT_MS,
          "sweed discounts"
        );
        promos.push(...names);
      } catch {}
    }
    // Bundle deals written as lines on the store's own page:
    // "One Gram Joints – 3 for $27", "2 for $60 – One Gram Cured Concentrate".
    for (const f of page.frames()) {
      if (TRACKER_FRAME.test(f.url())) continue;
      try {
        const text: string = await withTimeout(f.evaluate(() => document.body?.innerText || ""), ACTION_TIMEOUT_MS, "frame text");
        for (const raw of text.split("\n")) {
          const line = raw.replace(/\s*[–—-]?\s*(?:Shop|Order|View) (?:Now|Deals?)[\s\u200b]*$/i, "").replace(/\s+/g, " ").trim();
          if (line.length >= 8 && line.length <= 80 && /\b\d+\s+for\s+\$\d{1,4}\b/i.test(line) && !/\?|sign up|subscribe/i.test(line)) promos.push(line);
        }
      } catch {}
    }
    const clean = [...new Set(promos.map((t) => t.replace(/\s+/g, " ").replace(/[\s\u200b—–-]+$/, "").trim()).filter((t) => t.length > 4 && t.length < 90 && /\d|bogo|free/i.test(t) && !namesPastDate(t)))];
    if (clean.length) out.push(offerCatalog(clean));
    return out;
  };

  const withPage = async <T,>(url: string, fn: (page: Page) => Promise<T | null>, keep?: { slug: string; kind: PageReadKind }): Promise<T | null> => {
    let page: Page | null = null;
    try {
      page = await withTimeout(ctx.newPage(), ACTION_TIMEOUT_MS, "newPage");
      page.setDefaultTimeout(ACTION_TIMEOUT_MS);
      page.setDefaultNavigationTimeout(NAV_TIMEOUT_MS);
      if (keep) pageReads.watch(page, keep.slug, keep.kind);
      return await withTimeout(fn(page), PAGE_BUDGET_MS, `page ${url}`);
    } catch (err) {
      console.log(`  · ${url}: ${(err as Error).message.slice(0, 120)}`);
      return null;
    } finally {
      if (page) {
        if (keep) await pageReads.settle(3000);
        await withTimeout(page.close(), 5000, "page.close").catch(() => {});
      }
    }
  };

  // RISE's chain-wide Illinois deals page: read ONCE per run and shared by the
  // three Bloom stores. Each store gets only the cards that name it or say
  // "all Illinois locations"; everything skipped is printed with its reason.
  const chainPages = new Map<string, Promise<{ cards: string[][]; pageLines: string[] } | null>>();
  const riseDealsFor = async (url: string, listingSlug?: string): Promise<string[] | null> => {
    let pending = chainPages.get(url);
    if (!pending) {
      pending = withPage(
        url,
        async (page) => ((await openPage(url, page)) ? readDealCards(page, ACTION_TIMEOUT_MS) : null),
        listingSlug ? { slug: listingSlug, kind: "deals_page" } : undefined
      );
      chainPages.set(url, pending);
      const got = await pending;
      if (!got) console.log(`  · ${url}: not read (bot challenge or load failure) — no Bloom deals this run`);
      else {
        const parsed = parseRiseDealCards(got.cards, { pageAllIllinois: pageSaysAllIllinois(got.pageLines) });
        console.log(`  · RISE IL deals page: ${got.cards.length} cards → ${parsed.deals.length} deals mapped, ${parsed.skipped.length} skipped`);
        for (const d of parsed.deals) console.log(`      ✓ ${d.title} → ${d.stores.map((s) => BLOOM_IL_STORES[s].label).join(", ")}`);
        for (const k of parsed.skipped) console.log(`      ✗ ${k.card} — ${k.reason}`);
      }
    }
    const got = await pending;
    if (!got) return null;
    if (!listingSlug || !BLOOM_IL_STORES[listingSlug]) return [];
    const { deals } = parseRiseDealCards(got.cards, { pageAllIllinois: pageSaysAllIllinois(got.pageLines) });
    const mine = deals.filter((d) => d.stores.includes(listingSlug)).map((d) => d.title);
    return mine.length ? [offerCatalog(mine)] : [];
  };

  return async (url, listingSlug) => {
    if (isRiseIlDealsUrl(url)) return riseDealsFor(url, listingSlug);
    return withPage(url, (page) => fetchOnce(url, page), listingSlug ? { slug: listingSlug, kind: "deals_page" } : undefined);
  };
}

// ---------------------------------------------------------------------------
// Menu prices: one page per store, bounded, after the deals pass.
// ---------------------------------------------------------------------------

// Least-recently-attempted-first order for the menu phase (see
// orderMenuStores). Kept next to the run output; scrape-output/ is
// gitignored, so it survives the launchd clone's git pull.
const MENU_ORDER_STATE = "scrape-output/menu-order-state.json";

function readMenuOrderState(): MenuOrderState {
  try {
    return parseMenuOrderState(readFileSync(MENU_ORDER_STATE, "utf8"));
  } catch {
    return {};
  }
}

function markMenuAttempted(state: MenuOrderState, slug: string): void {
  state[slug] = new Date().toISOString();
  try {
    mkdirSync("scrape-output", { recursive: true });
    // Write-then-rename, after every store, so a hard-deadline exit keeps it.
    writeFileSync(`${MENU_ORDER_STATE}.tmp`, JSON.stringify(state, null, 2));
    renameSync(`${MENU_ORDER_STATE}.tmp`, MENU_ORDER_STATE);
  } catch (e) {
    console.log(`    (could not save menu order state: ${(e as Error).message.slice(0, 80)})`);
  }
}

// Jane's embedded menus (High Haven, Beyond Hello) run no product search when
// the browser calls itself "HeadlessChrome". Matthew decided on 2026-11-10 to
// read those menus with the same Chrome's ordinary browser ID: the real
// version string with only the word "Headless" removed. Nothing else is
// disguised, and pages that show a bot challenge are still skipped.
async function janeContext(ctx: BrowserContext): Promise<BrowserContext> {
  const browser = ctx.browser();
  if (!browser) return ctx;
  const probe = await ctx.newPage();
  const ua = (await probe.evaluate(() => navigator.userAgent)).replace("HeadlessChrome", "Chrome");
  await probe.close();
  const jctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "en-US", timezoneId: "America/Chicago", userAgent: ua });
  jctx.setDefaultTimeout(ACTION_TIMEOUT_MS);
  jctx.setDefaultNavigationTimeout(NAV_TIMEOUT_MS);
  return jctx;
}

async function menuPhase(ctx: BrowserContext): Promise<void> {
  let jctx: BrowserContext | null = null;
  try {
    await menuPhaseInner(ctx, async () => (jctx ??= await janeContext(ctx)));
  } finally {
    if (jctx) await (jctx as BrowserContext).close().catch(() => {});
  }
}

async function menuPhaseInner(ctx: BrowserContext, getJaneCtx: () => Promise<BrowserContext>): Promise<void> {
  const phaseStart = Date.now();
  const clock = menuStopAt({
    runStart: start, menuStart: phaseStart, windowMs: MENU_DEADLINE_MS,
    hardDeadlineMs: HARD_DEADLINE_MS, storeBudgetMs: STORE_BUDGET_MS,
  });
  const orderState = readMenuOrderState();
  const slugs = orderMenuStores(Object.keys(MENU_SOURCES).filter((s) => (SLUG ? slugMatches(s) : true)), orderState);
  if (!slugs.length) return;
  const H = { apikey: READ_KEY!, Authorization: `Bearer ${READ_KEY}` };
  const raw: Array<{ slug: string; name: string; city: string; address1: string | null }> = await (
    await fetch(
      `${SB}/rest/v1/master_listings?select=slug,name,city,address1&project_tag=eq.green&is_active=eq.true&slug=in.(${slugs.join(",")})`,
      { headers: H, signal: AbortSignal.timeout(20_000) }
    )
  ).json();
  if (!Array.isArray(raw)) throw new Error(`listings read failed: ${JSON.stringify(raw).slice(0, 160)}`);
  const bySlug = new Map(raw.map((l) => [l.slug, { slug: l.slug, name: l.name, city: l.city, address: l.address1 }]));
  console.log(`\nmenu prices: ${slugs.length} stores ${APPLY ? "(APPLY)" : "(dry run)"} · order (least recently attempted first): ${slugs.join(", ")}`);
  console.log(`menu clock: phase started at ${fmtMinSec(phaseStart - start)} · new stores start until ${fmtMinSec(clock.stopAt - start)} (${fmtMinSec(clock.stopAt - phaseStart)} for menus; set by the ${clock.limit === "window" ? `${fmtMinSec(MENU_DEADLINE_MS)} menu window` : `${fmtMinSec(HARD_DEADLINE_MS)} hard deadline`})`);
  const results: StoreMenuResult[] = [];
  const refMs: number[] = []; // each store's reference-read time this run (for the rest-of-menu share)
  const productTotals = { stores: 0, products: 0, saved: 0, added: 0, changed: 0, skipped: [] as string[] };
  let productSaves: Promise<void> = Promise.resolve();
  for (const [index, slug] of slugs.entries()) {
    const listing = bySlug.get(slug);
    if (!listing) { console.log(`  ? ${slug}: not an active green listing — skipped`); continue; }
    if (Date.now() > clock.stopAt) { console.log(`  ~ ${slug}: menu_deadline_reached (${clock.limit}) — skipped this run (goes first next run)`); continue; }
    let page: Page | null = null;
    let r: StoreMenuResult;
    const storeStart = Date.now();
    const fullMenuMs = fullMenuAllowance({ now: storeStart, stopAt: clock.stopAt, storesAfter: slugs.length - index - 1, refMsSoFar: refMs });
    try {
      const pageCtx = MENU_SOURCES[slug].platform === "jane" ? await getJaneCtx() : ctx;
      page = await withTimeout(pageCtx.newPage(), ACTION_TIMEOUT_MS, "newPage");
      page.setDefaultTimeout(ACTION_TIMEOUT_MS);
      page.setDefaultNavigationTimeout(NAV_TIMEOUT_MS);
      pageReads.watch(page, slug, "menu");
      r = await withTimeout(
        captureStoreMenu({
          page, slug, source: MENU_SOURCES[slug], budgetMs: STORE_BUDGET_MS - 5000, navTimeoutMs: NAV_TIMEOUT_MS,
          passAgeGate, isAllowed: isAllowedByRobots, fullMenuMs,
        }),
        STORE_BUDGET_MS,
        `menu ${slug}`
      );
    } catch (e) {
      r = { slug, platform: MENU_SOURCES[slug].platform, status: "error", items: [], dropped: [], error: (e as Error).message.slice(0, 160), pageLoads: 1, dataCalls: 0, durationMs: STORE_BUDGET_MS, sourceUrl: MENU_SOURCES[slug].url };
    } finally {
      if (page) {
        await pageReads.settle(3000);
        await withTimeout(page.close(), 5000, "page.close").catch(() => {});
      }
    }
    // Upload this store's copies in the background while the next store reads.
    void pageReads.flush({ waitMs: 3000 });
    refMs.push(Math.max(0, Date.now() - storeStart - (r.restMs || 0)));
    results.push(r);
    markMenuAttempted(orderState, slug);
    printMenuResult(r, listing.city);
    const cats = new Set((r.products || []).map((p) => p.category).filter(Boolean));
    console.log(`      products: ${r.products?.length ?? 0} product-sizes in ${cats.size} categor${cats.size === 1 ? "y" : "ies"} · rest of the menu (${fmtMinSec(fullMenuMs)} allowed): ${r.productsNote ?? "—"}`);
    if (APPLY && SERVICE_KEY) {
      try {
        const w = await persistStoreMenu({ supabaseUrl: SB, serviceKey: SERVICE_KEY }, listing, MENU_SOURCES[slug], r);
        console.log(`    wrote snapshot ${w.snapshotId} · ${w.inserted} menu_items${w.storedAs !== r.platform ? ` · saved as menu_platform '${w.storedAs}' (the database has no '${r.platform}' yet${w.migration ? `; ${w.migration} adds it` : ""})` : ""}`);
      } catch (e) {
        console.log(`    ! write failed: ${(e as Error).message.slice(0, 200)}`);
      }
      if (r.products?.length) {
        // Saved in the background, one store at a time, so the next store's menu read never waits on it.
        const products = r.products;
        const platform = r.platform;
        const key = SERVICE_KEY;
        productSaves = productSaves.then(async () => {
          const sp = await saveStoreProducts({ supabaseUrl: SB, serviceKey: key }, slug, platform, products);
          productTotals.stores++;
          productTotals.products += products.length;
          productTotals.saved += sp.saved;
          productTotals.added += sp.added;
          productTotals.changed += sp.changed;
          if (sp.skipped) productTotals.skipped.push(sp.skipped);
          console.log(sp.skipped ? `    ${slug} store products: not saved — ${sp.skipped}` : `    ${slug} store products: ${sp.saved} saved · ${sp.added} new · ${sp.changed} price/stock changes`);
        });
      }
    }
  }
  if (!SLUG) for (const [slug, why] of Object.entries(MENU_NOT_COVERED)) console.log(`  - ${slug}: no menu reader · ${why}`);
  const ok = results.filter((r) => r.items.length).length;
  console.log(`menu prices: ${ok}/${results.length} stores with prices · ${results.reduce((a, r) => a + r.items.length, 0)} items kept · ${results.reduce((a, r) => a + r.dropped.length, 0)} dropped`);
  // Let the background product saves finish (bounded: the run must still end on time).
  let savesDone = true;
  if (APPLY) {
    // Never into the last 2 minutes before the hard deadline (the run still has to log and close).
    const waitMs = Math.max(5000, Math.min(PRODUCT_SAVE_WAIT_MS, start + HARD_DEADLINE_MS - Date.now() - 120_000));
    savesDone = await Promise.race([productSaves.then(() => true), new Promise<boolean>((res) => setTimeout(() => res(false), waitMs))]);
    if (!savesDone) productTotals.skipped.push(`still saving after ${fmtMinSec(waitMs)} — the rest wait for the next run`);
  }
  const allProducts = results.reduce((a, r) => a + (r.products?.length ?? 0), 0);
  console.log(`store products: ${allProducts} product-sizes read at ${results.filter((r) => r.products?.length).length} stores${APPLY ? ` · ${productTotals.saved} saved, ${productTotals.added} new, ${productTotals.changed} changed${productTotals.skipped.length ? ` · not saved at ${productTotals.skipped.length} store(s): ${[...new Set(productTotals.skipped)].join("; ").slice(0, 200)}` : ""}` : " (dry run: nothing saved)"}`);
  mkdirSync("scrape-output", { recursive: true });
  // The product lists are in store_products (and the page copies); the file keeps their count.
  const slim = results.map(({ products, ...rest }) => ({ ...rest, productCount: products?.length ?? 0 }));
  writeFileSync(`scrape-output/menu-prices-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(slim, null, 2));
}

function printMenuResult(r: StoreMenuResult, city: string) {
  const secs = (r.durationMs / 1000).toFixed(1);
  console.log(`  ${r.status === "error" ? "!" : r.items.length ? "+" : "0"} ${r.slug} [${r.platform}] ${r.status} · ${r.items.length} items · ${r.dropped.length} dropped · ${r.pageLoads} page load, ${r.dataCalls} data calls · ${secs}s${r.error ? ` · ${r.error}` : ""}`);
  for (const ref of REF_UNITS) {
    const rows = r.items.filter((i) => i.ref === ref);
    if (!rows.length) { console.log(`      ${REF_DEF[ref].short.padEnd(8)} none found`); continue; }
    const best = rows.reduce((a, b) => ((b.sale ?? b.regular) < (a.sale ?? a.regular) ? b : a));
    const pre = best.sale ?? best.regular;
    const otd = otdPrice(pre, ref, city, r.slug);
    console.log(
      `      ${REF_DEF[ref].short.padEnd(8)} ${String(rows.length).padStart(3)} found · cheapest $${pre.toFixed(2)}${best.sale != null ? ` (reg $${best.regular.toFixed(2)})` : ""} → $${otd != null ? otd.toFixed(2) : "?"} out the door · ${best.brand ? best.brand + " · " : ""}${best.name} [${best.weight}]`
    );
  }
  const reasons = new Map<string, number>();
  for (const d of r.dropped) {
    const k = `${d.ref}: ${d.reason.replace(/\$[\d.]+/g, "$x")}`;
    reasons.set(k, (reasons.get(k) || 0) + 1);
  }
  for (const [k, n] of reasons) console.log(`      dropped ${n} × ${k}`);
  for (const d of r.dropped.filter((x) => /sanity band|implausible|not below/.test(x.reason)).slice(0, 8)) console.log(`        · ${d.ref} ${d.name}: ${d.reason}`);
}

// ---------------------------------------------------------------------------
// Run with a guaranteed end.
// ---------------------------------------------------------------------------

const start = Date.now();
let runId: string | null = null;
let browser: Browser | null = null;
let lastSummary: ScraperSummary | null = null;
let finalizing = false;

async function closeBrowser() {
  if (!browser) return;
  const b = browser;
  browser = null;
  await withTimeout(b.close(), 10_000, "browser.close").catch(async () => {
    // Chrome ignored close — kill the process outright.
    try { (b as unknown as { process?: () => { kill: (s: string) => void } | null }).process?.()?.kill("SIGKILL"); } catch {}
  });
}

async function bail(reason: string, code: number): Promise<never> {
  if (finalizing) process.exit(code);
  finalizing = true;
  console.error(`rendered scrape aborted: ${reason}`);
  // Nothing below may block the exit for long.
  const killSwitch = setTimeout(() => process.exit(code), 30_000);
  try {
    if (runId && SERVICE_KEY) await abortScraperRun(SB, SERVICE_KEY, runId, start, reason, lastSummary);
  } catch {}
  try { await closeBrowser(); } catch {}
  clearTimeout(killSwitch);
  process.exit(code);
}

const hardDeadline = setTimeout(
  () => void bail(`hard deadline: run exceeded ${HARD_DEADLINE_MS / 60000} min — finalized and exited`, 2),
  HARD_DEADLINE_MS
);
for (const sig of ["SIGTERM", "SIGINT", "SIGHUP"] as const) {
  process.on(sig, () => void bail(`received ${sig} (killed by wrapper timeout or operator)`, 143));
}
process.on("uncaughtException", (e) => void bail(`uncaught exception: ${e?.message ?? e}`, 1));
process.on("unhandledRejection", (e) => void bail(`unhandled rejection: ${(e as Error)?.message ?? e}`, 1));

(async () => {
  if (APPLY && !SERVICE_KEY) { console.error("--apply needs SUPABASE_SERVICE_ROLE_KEY"); process.exit(1); }
  if (!READ_KEY) { console.error("missing Supabase key (service or anon)"); process.exit(1); }

  if (APPLY) {
    const stale = await markAbandonedRuns(SB, SERVICE_KEY!, TRIGGER);
    if (stale) console.log(`marked ${stale} abandoned scraper_runs row(s) as failed`);
  }
  const slugs = MENUS_ONLY ? [] : await targets();
  if (!MENUS_ONLY) console.log(`rendered scrape: ${slugs.length} stores ${APPLY ? "(APPLY)" : "(dry run)"}`);
  const executablePath = process.env.PW_EXECUTABLE_PATH;
  browser = await withTimeout(
    chromium.launch({
      ...(executablePath ? { executablePath } : { channel: "chrome" }),
      headless: true,
      ...(process.env.PW_PROXY ? { proxy: { server: process.env.PW_PROXY } } : {}),
    }),
    60_000,
    "browser launch"
  );
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "en-US", timezoneId: "America/Chicago" });
  ctx.setDefaultTimeout(ACTION_TIMEOUT_MS);
  ctx.setDefaultNavigationTimeout(NAV_TIMEOUT_MS);
  runId = APPLY && !MENUS_ONLY ? await insertScraperRun(SB, SERVICE_KEY!, TRIGGER) : null;
  try {
    if (!MENUS_ONLY) {
    const summary = await runCilScrape({
      supabaseUrl: SB,
      serviceKey: APPLY ? SERVICE_KEY : READ_KEY,
      mode: "live",
      apply: APPLY,
      maxListings: 40,
      fetcher: makeFetcher(ctx),
      onlySlugs: slugs,
      urlOverrides: RENDERED_URLS,
      perListingTimeoutMs: STORE_BUDGET_MS,
      deadlineAt: start + SOFT_DEADLINE_MS,
      onListingDone: (s) => { lastSummary = s; },
    });
    lastSummary = summary;
    // bail() already finalized the row and owns the exit — don't race it.
    if (finalizing) return;
    if (runId) {
      await finishScraperRun(SB, SERVICE_KEY!, runId, summary, start);
      // The deals row is final. The menu phase now runs close to the hard
      // deadline; a late bail() must not rewrite this row as partial/failed.
      runId = null;
    }
    // Upload the deals pages' copies in the background while menus read.
    void pageReads.flush({ waitMs: 3000 });
    mkdirSync("scrape-output", { recursive: true });
    writeFileSync(`scrape-output/rendered-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(summary, null, 2));
    console.log(`found ${summary.deals_found.length} · insert ${summary.deals_inserted.length} · update ${summary.deals_updated.length} · retire ${summary.deals_aged.length}`);
    for (const d of summary.deals_inserted) console.log(`  + ${d.slug}: ${d.title}`);
    for (const d of summary.deals_updated) console.log(`  = ${d.slug}: ${d.title}`);
    for (const d of summary.deals_aged) console.log(`  - ${d.slug}: ${d.title}`);
    for (const e of summary.fetch_errors) console.log(`  ! ${e.slug}: ${e.error}`);
    const seen = new Set(summary.deals_found.map((d) => d.listing_slug));
    for (const s of slugs) if (!seen.has(s) && !summary.fetch_errors.some((e) => e.slug === s)) console.log(`  0 ${s}: no deals found`);
    }
    // Menu prices ride on the same browser. A failure here never touches the
    // deals result above (already finalized in scraper_runs).
    if (!NO_MENUS && !finalizing) {
      try {
        await menuPhase(ctx);
      } catch (e) {
        console.log(`menu prices aborted: ${(e as Error).message.slice(0, 200)}`);
      }
    }
    // Old same-day menu copies (lib/scraper/menuTrim.ts): trimmed alongside the
    // last page copies, never into the last 2.5 minutes before the hard deadline.
    // Whole-run only: a --slug test run leaves history alone.
    let trimming: Promise<string | null> = Promise.resolve(null);
    if (!finalizing && !SLUG) {
      const trimBudget = Math.min(TRIM_BUDGET_MS, start + HARD_DEADLINE_MS - Date.now() - 150_000);
      if (!APPLY || !SERVICE_KEY) trimming = Promise.resolve("old menu copies: dry run — nothing removed");
      else if (trimBudget < 5000) trimming = Promise.resolve("old menu copies: not trimmed this run — no time left before the deadline");
      else trimming = trimOldMenuItems({ supabaseUrl: SB, serviceKey: SERVICE_KEY }, { budgetMs: trimBudget }).then(describeTrim);
    }
    // Last copies: wait for them, but never past the hard deadline.
    if (!finalizing) {
      await Promise.race([
        pageReads.flush({ waitMs: 5000, deadlineAt: start + HARD_DEADLINE_MS - 20_000 }),
        new Promise((r) => setTimeout(r, 60_000)),
      ]);
      if (pageReads.enabled || pageReads.totals.disabled) console.log(describeTotals(pageReads.totals));
      const trimLine = await trimming;
      if (trimLine) console.log(trimLine);
    }
  } finally {
    if (!finalizing) await closeBrowser();
  }
  if (finalizing) return;
  clearTimeout(hardDeadline);
  // Nothing may keep the process alive after the run is done.
  process.exit(0);
})().catch((e) => void bail(`fatal: ${(e as Error)?.message ?? e}`, 1));
