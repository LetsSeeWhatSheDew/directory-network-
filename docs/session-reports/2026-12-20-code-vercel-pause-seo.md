# 2026-12-20 — Vercel pause, CPU fix, outage alert, SEO pass (Code)

Branch: `claude/kind-archimedes-m7lcb0`. Nothing merged; nothing live.

## Why puffprice.com is down

- Every URL returns `402 DEPLOYMENT_DISABLED` (checked with curl Dec 20, including robots.txt).
- Vercel dashboard (Matthew's screenshots, Dec 20): Hobby account **paused since Dec 19 for Fluid Active CPU, 4h 1m of 4h**. Unpauses in about 29 days (~Jan 18) or on upgrade to Pro. Deployment storage 5.98/10 GB, ISR writes 99K/200K.
- The Fluid Active CPU chart (Nov 20–Dec 20) shows about 6–8 min/day until Dec 11, then 12–15 min/day from **Dec 12**.
- The likely cause is the Dec 12 change to `lib/priceBoard.ts` (commit `0d305ac`): the city price board reads every store's newest menu, one request per store with up to 1,000 rows each, and processes it on every city and store page rebuild, every 5 minutes. Vercel's per-route split was not checked; this is from the timing and the code.
- **Not the cause:** the daily scrape, Monday store emails and price check. They run on GitHub Actions and talk to Supabase directly.
- Matthew plans to upgrade on **Sat Dec 26**. No plan or billing change was made.

## Commits on the branch

1. `71d6472` **CPU cut.**
   - `getLivePriceBoard` is cached 1h per town (`unstable_cache`, tag `price-board`).
   - Public pages and data reads move from 60–900s revalidate to 3600s. `open-now` and `lib/confirmations.ts` are unchanged.
   - `/dispensaries` moves from force-dynamic to hourly.
2. `a726ed6` **Outage alert.** `scripts/ops-snapshot.mjs` now fails the run when the home page isn't 200. It had logged the 402 daily and stayed green.
3. **SEO pass** (this report's commit).

## SEO pass

Crawled all 148 sitemap URLs on a local production build with fixture data.

**Before the fixes**
- All 148 pages returned 200 and were indexable.
- Every page had a title, description and self-canonical; no image was missing alt text; no JSON-LD was broken.

**Fixed**
- 54 pages had no `og:image`: `answerMetadata` (cheapest, open-late, medical, drive-thru), `/route/*`, the tax pages, and the laws and first-time-guide pages. They now use `/og-image.png`.
- Nearby towns shared one meta description, e.g. 7 `/cheapest/*/eighth` pages all read "$29.38 out the door at NOXX…". The description now leads with "Cheapest eighth near Pekin: …".
- `/illinois-cannabis-tax-calculator` had 2 `<h1>`s. The sr-only one was removed, and the keyword moved to the band eyebrow.
- `/price-check` and `/price-check/2026-12` had the same title. The hub now reads "Central Illinois Cannabis Prices Now (December 2026 Price Check)".

After the fixes: 0 duplicate titles, 0 duplicate descriptions, 0 pages without exactly one h1, 0 pages without og:image.

**Left as is**
- 101 titles run past 60 characters, so Google truncates the " | PuffPrice" suffix. The keyword-first parts show, so this was not worth churning page titles while rankings were climbing.
- 23 pages have no JSON-LD, among them /dispensaries, /map, /medical, /open-late, /about and /alerts. An `ItemList` on /dispensaries is the best next candidate.

## For Matthew to decide

- **Crawler load.** `robots.txt` allows CCBot (Common Crawl), meta-externalagent and Amazonbot. Those crawl for AI training rather than search or citations. Blocking them would cut Vercel load without touching Google, Bing, ChatGPT, Claude or Perplexity search. This is a Zone 4 call, so it is unchanged.
- Vercel Hobby terms are non-commercial. Selling Market Reports likely needs Pro anyway.

## On Dec 26

1. Matthew upgrades.
2. Open a PR from this branch and merge it.
3. Watch the deploy go Ready, then check that puffprice.com loads.
4. Watch Fluid Active CPU for 2 days; it should be well under the pre-Dec-12 level.
