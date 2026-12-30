# 2026-12-14 · Code · City pages + credit-card guide: on-page SEO

Goal (Matthew): get the city pages and the credit-card guide into Google's top 5.

## What Search Console says (Windsor `searchconsole`, Nov 15 – Dec 14)
- 23 clicks in 28 days: 14 in the first two weeks, 9 in the last two. Impressions rose from 2,494 to 3,438 (+38%); average position slipped from ~16 to ~21.
- City pages rank 8–17 for "[type] deals [town]" searches (vape cart, edibles, pre-roll, concentrate, flower) and 23–50 for "[town] il dispensary" / "[town] dispensaries".
- Springfield ranks 31–40 ("weed deals springfield"): the town name is ambiguous (Missouri, Massachusetts).
- Credit-card guide: 1,179 impressions, position 9.7, 1 click. Illinois-specific and store-name searches rank 8–13 ("does beyond hello take apple pay" 25 impr, pos 9.8; "does sunnyside dispensary take apple pay" pos 8.8); generic national ones ("do dispensaries take credit cards") rank 25–47.

## Changed
1. `lib/cityMeta.ts`: city titles lead with "[Town], IL Dispensary Deals Today", falling back to the old forms when the title would go over 60 characters.
2. `app/city/[city]/page.tsx`:
   - The H1 reads "[Town] dispensary deals today".
   - A new "[Town] deals by type" section links vape cart, edibles, pre-roll, flower and concentrate deals, with today's counts.
   - Two new FAQ answers, also in the FAQ schema: today's best deal, and whether stores take credit cards.
3. Credit-card guide:
   - Title and H1 now name Apple Pay, and there's a new "Apple Pay, Google Pay and CanPay" section.
   - Beyond Hello is labelled "now Bloom Wellness" with a confirm-at-the-counter note.
   - Two new FAQ answers: Beyond Hello and Apple Pay, and Sunnyside (we don't have its policy in writing).

Not changed: no new payment facts. risecannabis.com and sunnyside.shop aren't reachable from this cloud session, so Bloom's and Sunnyside's current policies are still unchecked.

Verified: typecheck, 280/283 unit tests passed (3 skipped, 0 failed; rebased on main after PR 39), lint ratchet, fixtures build, and the Playwright smoke + a11y suite (8 passed, 6 skipped). Served the fixtures build and checked titles, H1s, the by-type section and the FAQ schema on /city/peoria, /city/springfield, /city/pekin and the guide.

## Next
- Re-pull Search Console around Jan 4 (Google needs 2–3 weeks to re-rank).
- On-page work alone won't reach the top 5. City pages need links from local sites (Reddit, local news, the stores themselves).
- Someone with a browser should check Bloom Wellness's and Sunnyside's payment pages and update `CHAINS` in the guide.
