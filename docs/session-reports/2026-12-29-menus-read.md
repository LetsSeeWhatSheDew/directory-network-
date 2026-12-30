# Menus read: from 15 of 26 toward 20 (Dec 29, 2026, evening)

Live before this change: `/cheapest` said "read 15 of the 26 Central Illinois
stores' menus". Goal: read more stores honestly. Store's own site only, robots.txt
respected, bot checks never solved, no aggregators.

Evidence used: GitHub's own log of the 22:40 UTC scheduled run (run 52629422995,
job 162863710824), and local runs of the same `captureStoreMenu` from the Mac
(harness in the git-ignored `tmp/`, no database key). "Mac" below = read from
Matthew's Mac; "GitHub" = what the scheduled runner saw.

## The 11 stores not read before

| Store | Verdict | What was wrong / what changed |
|---|---|---|
| share-springfield | Fixed; provable after the next GitHub run | GitHub read it at 22:40 (72 items) but the save failed: the database's `menu_platform` list has no `leafbridge` (migration `2026-12-13-menu-platform-leafbridge.sql` never applied). New: a reader the list doesn't know is saved as `other`; `adapter_version` and each row's `raw_payload.platform` still say `leafbridge`. Mac: 72 items. |
| trinity-on-university | Fix written, NOT pushed (workflow file, see below) | Never got a turn on GitHub: the "tried longest ago goes first" memory is a file, and every GitHub runner starts empty, so the order never changed and Trinity on University stayed last in line; at 22:40 it missed the 11-minute menu deadline by about a second (22:51:38). Only that one run's log was read. Fix: the workflow keeps that file between runs (actions/cache) and gives menus 12.5 minutes on GitHub; that change is not on main yet (see "Not pushed"). Mac: 38 items, store check passed. |
| cloud-9-east-peoria | Fixed (verified on the Mac); GitHub UNVERIFIED until the next run | New `cresco` reader (Cresco Labs' ordering app on Cloud9's own site, store 974 = 406 W Camp St). Mac: 250 items (85 eighths, 70 carts, 95 gummies). The Sept cloud check saw 0 products; whether GitHub's runners get products is only provable on the next run. |
| shangri-la-springfield | Fixed (verified on the Mac); GitHub UNVERIFIED until the next run | Same reader. Its own domain shangrila-springfield.shop now redirects to Cloud9 Springfield, store 970 = 3128 S Dirksen Pkwy, the same address as the listing (already named "Cloud 9 Springfield" on PuffPrice). Mac: 247 items. |
| sunnyside-champaign | Fixed (verified on the Mac); GitHub UNVERIFIED until the next run | Same reader on sunnyside.shop, store 86. Mac: 196 items. |
| noxx-east-peoria | Can't from GitHub | Reads on the Mac (202 items) but Cloudflare answers GitHub's runners with a bot check. Not bypassed. Only a run from a home connection (the old Mac job) would read it. |
| ivy-hall-dispensary | Can't honestly | Its menu's data host (web-ui-production.sweedpos.com) robots.txt is `Disallow: /` (rechecked Dec 29). Respected. |
| beyond-hello-peoria | Can't honestly | Bloom Wellness on risecannabis.com shows Cloudflare's "Just a moment..." check even from the Mac (Dec 29). Never solved. |
| ayr-wellness-normal | Can't honestly | Same risecannabis.com site as Beyond Hello Peoria (Cloudflare check). Inferred: this store's own page was not loaded. |
| revolution-dispensary-normal | Can't honestly | Same risecannabis.com site as Beyond Hello Peoria (Cloudflare check). Inferred: this store's own page was not loaded. |
| the-dispensary-champaign | Can't honestly | No site of its own: thedispensarychampaign.com redirects to The Dispensary Fulton, whose site lists only Fulton and East Dubuque. Its menu appears only on aggregators (JointCommerce), which we don't use. |

Expected after the next GitHub run with this commit: 15 + SHARE = 16. The three
Cresco stores sit after Trinity on University in the menu list, so until the
workflow change lands they will very likely hit the same 11-minute cutoff
(inferred from the 22:40 log, UNVERIFIED). With the workflow change too: up to
20, if GitHub's runners get the three Cresco menus the Mac got. UNVERIFIED.

## Not pushed: the workflow change

GitHub refused the push (Dec 29, ~9:35 PM CT): the saved token has no
`workflow` scope, so it can't change `.github/workflows/rendered-scrape.yml`.
It waits until Matthew can push it from his own Terminal.
The change (restore + save `scrape-output/menu-order-state.json` with
actions/cache, and `MENU_DEADLINE_MS: '750000'` in the Scrape step) is commit
d1999a5 on branch `claude/menus-read-2026-12-29`; only its workflow file is
not on main.

## The Cresco reader (how it stays honest)

- Loads the store's own menu link (`/menu/<store>/products/flower`), which picks
  the store, and replays the page's own product call (`api.crescolabs.com/p/inventory/op/browse`)
  with only the category and offset changed.
- The app's public client headers (including an API key) are read from the
  page's own request at run time, never written in code (same rule as Jane's
  Algolia key).
- The store id the page asks for must equal the configured one (974 / 970 / 86),
  and every record must carry it, or nothing is read.
- A sale price counts only for a plain special on one item (percent off, dollar
  off, set price), no cart minimum, no bundle or "buy N", no promo code,
  audience or tier, running now, and the app's discounted price must equal the
  special's own math. Bundles ("Up to 35% off ... bundle", "1 for $12, 3 for $30")
  show the regular price. Example kept: "Almost Gone - 75% Off" on a Rythm 3.5g
  at Cloud 9 East Peoria ($55 → $13.75, 3 left), a real one-item clearance.
- Gummies must be 100mg THC only (any CBD/CBN/CBG in the app's totals or a ratio
  drops it).

## Other changes

- Aroma Hill Peoria duplicate deal: one promotion, shown twice. The store's own
  page lists one, "30% off Storewide" (promo 145914). Our storewide pattern
  rewrites that text to "30% off entire store" and the store's promo list adds
  "30% off Storewide", so both were saved. `normalizeTitle` now treats "off
  storewide / entire store / everything / sitewide / all products" as one; the
  next run keeps one row and retires the other. Provable after the next run.
- `MENU_NOT_COVERED` reasons rewritten with today's checks; the three Cresco
  stores moved into `MENU_SOURCES`.
- Fixed a type error the new branches caused on an existing line (same behavior).

## Matthew's steps (optional, nothing waits on them)

- `sql/migrations/2026-12-13-menu-platform-leafbridge.sql` and the new
  `sql/migrations/2026-12-29-menu-platform-cresco.sql` add the real labels.
  Until they run, those stores' rows say `other` in `menu_platform`. Written,
  NOT applied.
- The `other` value: the Nov 10 check (docs/brand-reset-2026-11-10/ASSESS-site.md)
  lists it in the enum. Not rechecked live today (no database access here).

## Notes for later

- Cloud9's own store list also has a Champaign store (store 973, 505 W Town
  Center Blvd). PuffPrice doesn't seem to list it (no match on /city/champaign
  or likely slugs). UNVERIFIED; a listings question, not a reader one.
- The workflow runs six times a day at :07 past 1, 5, 9, 13, 17, 21 UTC, not
  11:15 / 17:15.
- The dry run in the script (`--menus-only --slug=...`) needs a Supabase read
  key; this worktree has none, so the same capture function was run through a
  local harness instead.

## Checks before push

On this commit, rebased on main 4f08b28 (Dec 29, ~11:05 PM CT):
`npm run -s test:unit` 369 pass / 0 fail · `npm run -s lint:ci` ok (2
pre-existing) · `npx tsc --noEmit -p .` ok · `npm run -s build:fixtures` ok ·
`npx playwright test` 468 passed, 6 skipped.

## Dec 30 follow-up: run #219 read 0 menus; two fixes

GitHub run #219 (07:50-08:03 UTC Dec 30, on 17a627c, which includes this
report's commit) read 0 store menus. The deals pass took 12m21s, and the
11-minute menu deadline counted from the script start, so all 22 menu stores
logged `menu_deadline_reached`. Deals were fine: found 234, insert 1, update
233, retire 1.

1. **Menu clock** (`lib/scraper/menuClock.ts`, tests/unit/menuClock.test.ts).
   The menu phase now gets `MENU_DEADLINE_MS` from its OWN start, capped so the
   last store has its 90 s budget plus a 90 s margin before the hard deadline.
   `HARD_DEADLINE_MS` default 16 → 22 min (the job's limit is 25). A run like
   #219 now has 12m21s → 19m00s for menus, about 6.6 minutes. Each run logs a
   `menu clock:` line. Once the deals row is finished, the script forgets its
   id, so a late hard-deadline exit can't rewrite it as partial.
2. **No false "Checked today"** (`lib/scraper/dailyVerification.ts`,
   tests/unit/dailyVerification.test.ts). The daily sweep used to set
   `verified_at` = now on any deal the scraper had really seen in the last 48 h.
   The site shows `verified_at` as when a deal was checked, and the database
   trigger logs a 'seen' row for it. Now the sweep never moves `verified_at`.
   It marks `status_reason` once, and the 48 h-7 d hold, the 7-day retire and
   the 6 h skip are unchanged. The cron report's `verification.bumped` will
   read 0 from now on. The new count is `trusted`, which the route doesn't
   report yet (app/ is the other session's lane).

Not proven on GitHub yet: the next scheduled run is the test. Workflow change
d1999a5 (order memory + `MENU_DEADLINE_MS: '750000'`) is still Matthew's push.

## Dec 30, part 3: keep everything the readers load

Matthew, Dec 30: "shouldnt we be saving EVERYTHING, so we have all of the information somoeone might want?"
Checked in code: deals kept a percent and a name (often our own stock phrase), no reader ever wrote
sale_price/original_price, and the menu reader kept three product types (REF_UNITS: eighth, cart_1g,
gummies_100mg). Everything else a store published was read and thrown away.

Built (`lib/scraper/pageReads.ts`, tests/unit/pageReads.test.ts):
- Every page and data response the reader loads from a store's own site is kept as a dated gzip copy in a
  private Storage bucket `page-reads`, with one row per read in `store_page_reads` (store, URL, time, status,
  size, sha256, where the copy is). An unchanged page reuses its last copy, so only changes take space.
- Browser reader (scripts/scrape-rendered-deals.ts): deal pages and every menu data call (Dutchie, Jane,
  Sweed, Treez, LeafBridge, Cresco...), via a per-page response watch; uploads run in the background between
  stores; the final wait is capped before the hard deadline.
- Simple-site reader (lib/scraper/cil-deal-scraper.ts, the Vercel cron): each store page it reads; final wait
  capped at 15 s (the cron's limit is 300 s).
- Not kept: trackers, images, fonts, scripts, stylesheets, bot-check pages, redirects. Same source rules as
  before (own site, robots, no bot-check bypass). --apply only; dry runs keep nothing.

Needs `sql/migrations/2026-12-30-store-page-reads.sql` (written, NOT applied, Matthew's step). Until it runs,
each run logs one line ("page copies: not kept this run — ... not applied yet") and the readers work as before.

Next (not built): pull the store's own deal wording, stated prices, products and sizes, and every menu
product out of these copies into proper tables; then the cards and the store report show them (Claude 1).

## Dec 30, part 4: build 2 (the store's own words, every product, real cost)

Matthew, Dec 30: "...we need to use THEIR information/products/details....", "Do not drop the ball on this".
The Dec 30 audit of all 368 live deals against the stores' own pages (read-only): 295 same words, 51 lost
detail, 7 listed but sold out, 3 not on the page, 12 can't check (age gates that accept cookies/Terms).

**Deals in the store's own words** (`lib/scraper/dealDetail.ts`, simple-site reader):
- Each deal now carries the store's own line, verbatim; the short lines under it (fine print); every
  dollar amount in that line, with "was/now" only when the store says so; the end date only when the store
  writes one exactly ("until Jan 3", "1 day left"); the days; conditions ("Limit 2", "Excludes..."); sold
  out; and the link, only an `<a>` whose own text is the deal. Patterns still find deals and keep the title
  (it is the matching key, so no deal is retired and re-made); they never write the store's words.
- Saved to `deal_details` (one row per live deal id). Folded variants keep every store line.

**Every product on the menu, every size** (`lib/scraper/storeProducts.ts`, browser reader):
- One shape for all 7 menu types: brand, category, strain, size (grams/mg/pack from the menu's own words),
  THC/CBD as the menu writes it, regular/sale/medical price, the special's own name, stock, link, image,
  description, and the record's other small fields (the full answer is in the page copies).
- Phase A (no extra calls): every product and size in the answers the reader already gets.
- Phase B, "the rest of the menu": the other categories, only with time the run can spare
  (`fullMenuAllowance` in menuClock.ts: the stores still to read keep their average time; what's left is
  shared, up to 60 s a store). Saves run in a background queue so the next store never waits.
- Saved to `store_products` (one row per store + product + size; first/last seen) and
  `store_product_changes` (a row only when price or stock changes). Not in `menu_items`, so /cheapest, the
  price board and the 315k-row view are untouched.

Local check, no database, nothing saved (tmp/diag-products.ts, Dec 30 morning, before the 11:03 AM CT push), the whole menu each:
NOXX 1,015 product-sizes (9 categories, 10 pages, 20 s extra) · Aroma Hill 733 (9 of 9 categories, 1 s) ·
Cookies Peoria Heights 536 (whole menu, 1 s) · SHARE 840 (8 categories, 9 s) · Cloud 9 East Peoria 1,204
(5 s) · nuEra East Peoria 1,557 (8 kinds, 4 s) · Trinity on Glen 360 (9 categories, 42 s). High Haven
failed before the rest-of-menu step (its own reference read: "found an Algolia key in the page config but
no menu-products index name") — an existing reader problem, not build 2's; UNVERIFIED whether GitHub runs
see the same.

**Real cost** (`lib/scraper/dealCost.ts`, for Claude 1 to show): `dealCostFromMenu` gives an out-the-door
number only when the store's own menu lists exactly one in-stock item under the deal's own special name, or
the deal's own words name exactly one menu item and its price; never a percent worked out by us, never a
bundle, never when the tax rate isn't certain. On the Dec 30 menus: NOXX "50% off Dr. Greenthumb 3.5g
Flower" = Dr. Greenthumb's Pre-pack - LFG 1/8oz, $24.50, $30.86 out the door; Cookies Peoria Heights "40% off
Pumpkin Bites" = Bubby's Baked Pumpkin Bread Bites (5pk) 100mg, $15, $20.84 — the same items the audit found
by hand.

Needs `sql/migrations/2026-12-30-build2-store-details.sql` (written, NOT applied, Matthew's step): three new
tables, nothing existing changed. Until then each run logs "deal details: not saved — ..." / "store products:
not saved — ..." and works as before. Size on the free plan: about 20-25k product rows (estimate from the
local check, ~2-3 KB each), plus change rows. Check the database size after the first runs.

Checks: unit 430 (427 pass, 0 fail, 3 skipped), lint ok (2 pre-existing), tsc 0, build:fixtures 0,
Playwright 470 passed / 6 skipped, older reader tests 36/36. Not proven on a real GitHub run yet.

First real run: #222 (manual, 1492e67), 11:12-11:29 AM CT Dec 30, success. store products: 15,878
product-sizes at 19 stores, all saved; deal details: 93 saved (the rest come from the 3 AM simple-site run);
menu prices 19/22 stores (#221: 20/22; SHARE got Cloudflare's bot check on its menu page this run, read fine
in #220 and #221; build 2 adds nothing before that page load). High Haven read fine on GitHub.

## Dec 30, part 5: keep the history, drop the extra same-day copies

The database was at 440.79 MB of the free 500 MB (Supabase usage page, after run #222); menu_items alone
358 MB + 59 MB of its indexes, 607,725 rows back to Jul 9. The reader reads each menu 6 times a day (six
slots since GitHub started the old twice-daily runs 7-10 hours late, Nov 22-25), and every read was kept.
Matthew, Dec 30: "capture everything that we can ... keep less data or less history would be good".

What the site reads, checked in code: the newest good read per store within 36-72 h, and for the 30-day
usual-price lines one read per store per Central day (the newest good one; lib/menuHistory.ts).

Rule (`lib/scraper/menuTrim.ts`, tests/unit/menuTrim.test.ts): every read of the last 3 days stays whole;
before that, per store and Central day, the newest good read stays (a day with no good read keeps its
newest read); the other reads lose their menu_items rows. menu_snapshots rows stay. After each full run the
reader trims reads 3-33 days old (at most 60 s, never into the last 2.5 min); `--slug` runs don't trim.
The backlog: `sql/maintenance/2026-12-30-trim-menu-copies.sql` (same rule; Matthew runs it, then
`VACUUM FULL public.menu_items` gives the space back). Its read-only count on Dec 30: 430,033 rows go,
177,692 stay; 2,529 of 3,569 reads trimmed. Every price/stock change is also kept from Dec 30 on in
store_product_changes.

Checks: unit 473 (470 pass, 0 fail, 3 skipped), lint ok, tsc 0, build:fixtures 0, Playwright 478 passed /
6 skipped, older reader tests 36/36.

## Dec 30, part 6: money on the cards (~12:20-1:00 PM CT)

Matthew: "I do think it's also a disservice that there's no dollar amount on any other cards. It's just a percentage off." Then: "I htink this is a great start - whatever you can do to continue with progression...please do."

- A homepage round with GPT-1 (sales) and GPT-2 (QA), three rounds each, agreed on two money labels that never mix (SHELF PRICE · before tax; PUFF PRICE · tax in, only when the exact item and its tax type are known) and one table of cases. Write-up in the side-session notes (homepage-round-2026-12-30.md).
- `lib/scraper/dealMoney.ts`: that table as one pure function for the cards (Claude 1 wires it into the tickets). `dealCost.ts` now exports `BUNDLE` and gives `itemsUnderSpecial(...).items`.
- Today's 370 live deals through it, read-only: offer 78, shelf 99, same_price 12, range 14, puff 5, varies 161, none 1. 208 get a dollar figure; 16 a PUFF PRICE.
- Gap: NOXX (today's top pick) has no saved menu items. Its deals come from a Mac job (6:15 AM CT) that isn't on this Mac; it pulls main, so build 2's menu save should reach NOXX on its next run. UNVERIFIED until a NOXX row shows in store_products.
