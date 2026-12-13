# 2026-12-13 · Code · Store test kit, SHARE menu, honest numbers

Matthew asked whether PuffPrice is worth it, after two outside critiques (GPT, Grok). The answer we landed on: stop adding shopper features and test whether stores or brands will pay. This session built the tools for that test and fixed what the test depends on.

## Numbers (checked Dec 12–13)

- **Search Console** (Windsor `searchconsole`, Nov 14 – Dec 10): 24 clicks in 27 days. Impressions grew from ~130/day to ~300/day; average position ~20 (page 2).
- **Site use** (`events` table, new ops-snapshot section): 52 browsers and 84 events in 30 days; 20 browsers in the last 7.
- **Alert subscribers:** 1 active. **deal_clicks:** 14 rows all-time. Real taps go to `events` (`website_tap`, `call_tap`), not `deal_clicks`.
- **Deals:** 90 at 14 stores (Dec 12 snapshot), down from 337 at 20 in mid-November.
- **Menus:** 17 stores read Dec 12–13 (3,201 items, 165 brands). SHARE added this session.
- **Illinois:** ~291 licensed adult-use dispensaries (IDFPR / cannabis.illinois.gov, Nov 1, 2026). Our 26 are ~9%.

## Shipped to main

- LetsSeeWhatSheDew/directory-network-#35: **Monday store emails** (`scripts/store-monday.ts`, `.github/workflows/store-monday.yml`). Mondays 7:20 AM CT. Drafts one email per store with its out-the-door eighth/cart/gummies rank vs every store within 15 miles; ties share a rank. Sends nothing: Matthew sends from his own email. Also: **brand tally** in the ops snapshot, the **price-check step gets the service key** (it printed "0 fresh menus" without it), and `docs/strategy/2026-12-13-brand-calls-DRAFT.md`.
- LetsSeeWhatSheDew/directory-network-#36:
  - City store cards say **"Couldn't check"** or **"No deals today"** (the latter only after a clean read in the last 48h), via `noDealsState` in `lib/storeReadStatus.ts`.
  - **About page** drops the Weedmaps/Leafly claims.
  - **Ops snapshot counts site use** from `events`.
  - **Price check prints same-cent ties.** The Dec 13 ties were real: the same Graffiti "Black Velvet Cookies" eighth at $22.77 at Aroma Hill and both Trinity stores.
- LetsSeeWhatSheDew/directory-network-#37:
  - **SHARE Springfield menu reader** (LeafBridge, admin-ajax `wizard_show_products`). Dry run: 73 items, eighth $25.58, cart $34.88, gummies $13.95 out the door.
  - **robots.txt checker honors Allow lines** (RFC 9309, longest match wins). Before, WordPress's standard `Allow: /wp-admin/admin-ajax.php` was ignored.
- On the branch after #37: `make-market-reports.mjs` signs each store's private link (same HMAC as `lib/storeLink.ts`) and refuses to print a locked page.

## Needs Matthew

1. **`STORE_LINK_SECRET` as a GitHub Actions secret** (same value as Vercel). Without it, the Monday emails say "paste the link from /admin/store-links", and the Market report PDF workflow refuses to print. The Dec 13 PDFs (820 KB, two the same size) were almost certainly the locked page.
2. Store visits: Trinity on Glen, SHARE, Maribis, nuEra East Peoria. Script: the conversation's "what to say" plus `docs/sales-kit-2026-11-10/PITCH.md`.
3. Brand calls: 93 Boyz, Daze Off, Aeriz, Ogeez! (ownership UNVERIFIED).

## Open

- Ivy Hall: not read by design. Its menu host's robots.txt disallows everything; ask the store for permission.
- Trinity's cheapest 1g cart is $57.50 (Joos, both stores). The read is real; check it on their menu before quoting it to a manager.
- Decision date in the plan: mid-January. Pass if any one holds: 25+ subscribers, search clicks ~60/month, or one store or brand says yes to paying.
