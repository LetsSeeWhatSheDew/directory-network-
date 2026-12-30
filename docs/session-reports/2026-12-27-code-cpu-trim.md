# 2026-12-27 — Site back up + CPU trim

## What happened
- puffprice.com, www and cleanlist.co answered `402 DEPLOYMENT_DISABLED` from about Dec 19.
- Vercel usage page: "Paused since Dec 19, 2026 for Fluid Active CPU. Your team exceeded the
  Hobby fair use limits. This pause ends on Jan 18, 2027." The Hobby plan allows about 4 hours of
  CPU in any 30 days; the site was using 7-15 minutes a day (3h 20m in the 30 days to Dec 27, even
  with 8 days paused).
- Matthew upgraded the team to Pro on Dec 27. The site answered 200 right after (home: 341 deals,
  20 stores).

## Why it used so much CPU
- `/city/[city]`, `/deal/[id]`, `/dispensary/[slug]` and `/brand/[slug]` had `revalidate` but no
  `generateStaticParams`, so Next built them as `ƒ` (rendered on every request). Every crawler hit
  was a full render. Use is ~52 browsers a month; function runs were ~66K a month, so nearly all of
  it was bots.
- The home page (dynamic, it reads the location cookie) re-ran `getCheapestBoard` on every visit:
  every fresh menu row (several pages of thousands of rows), parsed and reduced in JS.
- Deal reads refreshed every 60-300 s although deals change twice a day.

## What changed (branch `claude/cpu-trim-2026-12-27`)
1. `generateStaticParams() { return [] }` on the four pages above: built on first visit, then
   cached (ISR). Build now shows `●`; local check: first load MISS, second HIT.
2. `lib/menuPrices.ts`: the heavy read + per-store best price is cached for 15 min
   (`unstable_cache`, tag `menu-prices`); the distance filter per visitor stays live. Same output as
   before. `strict` reads (monthly Price Check) skip the cache. Scripts outside Next (store-monday,
   price-check) fall back to a direct read (unstable_cache throws there; caught).
3. Deal-data refresh 60/300 s -> 900 s (home deals, city, deal, store, brand, new deals, MCP data,
   price board, reviews, confirmations). Alerts and open-now left as they were.

## Checks (fixtures)
typecheck OK · unit 279/279 · lint ratchet OK · build:fixtures OK · e2e 428 passed, 10 skipped
(390px + 1440px) · Lighthouse budget OK (home 90, Peoria 92).

## Not done / next
- Watch Vercel usage (Fluid Active CPU) for a week after deploy; if it stays under ~8 min/day the
  team could go back to Hobby.
- `/deals/[category]`, `/dispensaries`, `/search` are still `force-dynamic`; `/deals/[category]`
  reads `?city=`. Next candidates if CPU stays high.
- Crawlers: robots.ts welcomes every AI crawler (Zone 4). Blocking training-only crawlers would cut
  load but is a business call.

## Part 2 (same day): the last three always-fresh pages
- `/deals/[category]`, `/search`: dropped `force-dynamic` (it also forced every data read on the
  page uncached, including the trend and listing reads that had their own cache times). Both
  still render per visit (they read `?city=` + the location cookie, or `?q=`); their reads are now
  cached 15 min. The deals view read is ~420 KB, under Vercel's 2 MB per-item cache limit.
- `/dispensaries`: same list for everyone, now built once and refreshed every 15 min (`○ 15m`).
- Checks: typecheck, unit 279/279, lint, build:fixtures, e2e 428 passed / 10 skipped, perf OK
  (home 92, Peoria 94).
