# CLAUDE.md — PuffPrice Project Context
> Read automatically by Claude Code at session start.

## What This Is
PuffPrice — Central Illinois cannabis deal intelligence.
GPS-aware deal finder. Built for a real person in a parking lot who wants to save money on weed.

Live at puffprice.com.

**Scope (hard lock, April 24, 2026):** Public surface is Central Illinois only — 12 cities, 9 currently with licensed dispensaries. Non-Central-IL listings remain in the DB but are hidden at the app level. See `docs/central-illinois-scope.md`.

**Deal data policy (April 26, 2026):** Deals are pulled from direct dispensary websites and official social only — never Leafly, Weedmaps, or other aggregators. Re-verified daily (Vercel Hobby cron limit; was originally specced every 6 hours, see `docs/session-reports/2026-04-26-code-ci-fix.md`). Legacy aggregator-sourced deals were deactivated April 26 in a single cutover. See `docs/deal-data-policy.md`.

**URL canonical (April 26, 2026):** `/city/[city]` is the canonical city URL pattern; `/dispensary/[slug]` is the canonical listing URL pattern; `/cannabis/illinois/*` is deprecated except for content pages (`first-time-guide`, `laws`, `open-now`). See `docs/url-canonical-decisions-20260426.md` (v2 addendum dated 2026-04-27 covers the open `/l/[id]` vs `/dispensary/[slug]` question and the `/deal/[uuid]` GSC canonical warning).

**DB scope discipline (April 27, 2026):** `master_listings` is multi-tenant — it serves PuffPrice (`project_tag='green'`), an apartment-rentals project (`'rent'`), a public-works bidding directory (`'bid'`), wellness practitioners (`'heal'`), women's-health clinics (`'her'`), and an AI-tools directory (`'machine'`). **Every public query touching `master_listings` MUST include `.eq('project_tag', 'green')`. No exceptions.** Required reading for any session that adds or modifies a query touching this table: `docs/architecture/db-scope-discipline.md`. The 2026-04-27 audit caught apartment rentals and a public-works bid rendering as PuffPrice dispensaries on `/l/ivy-hall-dispensary` because the related-listings widget was missing this filter (`docs/site-audits/2026-04-27-claude-audit.md`).

**Look: Gold Leaf (November 11, 2026) — current, supersedes Breathe and the April identity package below.** Taken from the three Nov 10 flyers Matthew approved and is using (Gold Leaf, Big Leaf, Leaf Code). Deep forest + cream + gold; the mark is an unlit pre-roll with gold deal rays (Dec 12, 2026: `app/components/gold/Mark.tsx`, `public/puffprice-mark.svg`; the leaf was retired because Illinois bars leaf images in cannabis ads, 410 ILCS 705/55-20(a)(6); never draw it lit, smoking, or as a leaf); Fraunces (self-hosted soft-display cut) for display, Instrument Sans for everything else; the best deal as a cream coupon; hand-drawn category pictures; "Best Bud For Your Buck$" voice. One theme (no day/night). Header and footer render once in `app/layout.tsx`; pages compose `app/components/gold/Kit.tsx`; the `--pp-*` tokens in `app/globals.css` are remapped to this palette. Design system of record: https://claude.ai/artifact/C2wPEV9q47JsdxUhWpe7uy (updated Nov 11). Matthew rejected Breathe, Best Bud, Scout, Vault, Gallery and Instrument as cheap/generic; the brief is "not generic, not cookie-cutter, not AI-looking, not a data dump, visual for a stoned audience but not overwhelming." Don't start another reskin without his ask; extend Gold Leaf. Session report: `docs/session-reports/2026-11-11-code-gold-leaf.md`.

**Brand identity locked (April 28, 2026), superseded by Gold Leaf above:** Wordmark + color palette + typography + photography + icon system + voice guidelines locked in `docs/brand/2026-04-28-identity-package.md`. Code's visual upgrade session implements against this. About-page draft and the Illinois cannabis tax explainer + calculator spec are in `docs/content/`. Prior brand exploration deck (referenced as "Concept 02 wordmark, Concept 03 pin mark") is **not in the repo** — the identity package is a fresh-recommendation pass; if Matthew's deck surfaces later, it overrides.

## Stack
- Frontend: Next.js 16 (App Router, Turbopack)
- Database: Supabase — project ref: hnbjufmtmrhexmdrfubw
- Hosting: Vercel
- Repo: LetsSeeWhatSheDew/directory-network-
- Error monitoring: Sentry (scaffolded with env-var gating, DSN pending)
- Brand config: lib/brand.ts — one string change renames entire site

## Update 2026-12-29
- **Four-chat night (Matthew "Urgent for 5 hours", Dec 29 ~7 PM: 2 Claudes + 2 GPTs, Claude has the final say, ties go to Matthew):**
  - **Puff Price is the name on every total** (Matthew: "This is supposed to be 'Puff Price' not... 'Out the door price'"). The tag lives in `app/components/gold/PuffTag.tsx` (Kit re-exports it; label from `lib/brand.ts`); budget rows show the stacked stub, the deal-page calculator's total wears the tag; the tax page, tax calculator, price watch, share images and quick answers say Puff Price. The open feed, MCP and code keep "out the door"/otd. Calculator tax line = total minus price, so rows add up to the cent. Brand sheet artifact updated (no more "per $10 tag").
  - **Brand shelf report (private):** `/admin/brands` (menus, products, on sale, matched 2+/3+, widest gap, 90-day private links), `/admin/brands/[id]`, `/for-brands/[id]?k=` (signed, noindex). Shelf price before tax only (tax isn't a retailer's choice). Method line on page one, every store's price per exact product, an "On sale now" list. `lib/brandReport.ts` (pure, tested), `lib/brandShelf.ts` (server). Seen with sample data only; no real brand report checked yet.
  - **Brand pilot price: $400 for 30 days** (Matthew: "I like $400"). In the talk prep and the one-page offer only, not on the site; no invoice before the lawyer's agreement. Talk prep: `docs/strategy/2026-12-29-store-and-brand-talks.md` + `2026-12-29-talks-tracker.csv`.
  - **Live-site QA fixes (GPT-2):** plans say "no long-term contract: a short service agreement" (not "no contract"); homepage source line names store-posted deals; "Claim it, get your free report →" and a line on the claim page saying what happens; About explains "we don't resell menus"; the sample report labels the site-wide search list; the false "official social accounts" source claim is gone.
  - **Second round (GPT-1 round 3 + GPT-2 QA round 2):** the public sample report now ends with a real Monday briefing (Market Watch's add-on) from the same read, names hidden; its price lines live in `lib/mondayBriefing.ts`, shared with `scripts/store-monday.ts`. The Google block moved below the listing check (it's about PuffPrice, not the store). Report wording: rank says "tied for #N ... yours included"; the shelf-price note says each store's own town taxes (it said one town's); the visitor line names each tap (order / directions / call / site). Tax pages: the calculator no longer says "THC decides the rate" (infused products are a flat 20%); the explainer's local rates come from the rate table (it still said Springfield 3.50%; the table has 4.00% since the Sangamon County +0.50% of July 1, 2026); the worked example's rows add up, with a rounding note; the medical banner matches the deal page. Objections, answers and follow-up emails are in the talk prep. Every store's rate was then checked by street address (see "Town tax, checked by street address" below).
  - **Third round (GPT-1 round 4 + GPT-2 QA round 3):** brand report leads with the denominator ("5 of the 6 store menus we read list X. We read 6 of the 17..."), keeps "report made" apart from "menus read", a facts-only "What stands out" box, the same-product table first with "N stores compared", any price difference counted (no $1 threshold), "Median", and says we don't check maker SKU codes. /cheapest's usual-price line says "down from / up from $X with tax" (it sat beside the before-tax price and read as one). /out-the-door excise wording goes by THC (infused 20%), not "25% vapes and concentrates". "Official posts" is gone from How We Rank and the event pages: no reader reads social posts (the April policy line above allowed it; nothing does it). Alerts headline: "Know the best deal before you go." Not changed: carts at 35% THC or under stay out of the cart comparison (disclosed on the page).
  - **Town tax, checked by street address (Dec 29 night; Matthew "Look up all 16" then "Download both files"):** MyTax's Rate Finder needs an hCaptcha per search (not done), so the check used IDOR's own small address files for Jan 1, 2027 and Aug 1, 2026 (mrfcannabisaddress, mrfcannabis, ordmacha, ordmache), then the 1.05 GB statewide Jan 2027 address file as a cross-check, plus the US Census geocoder for city limits. Result: every store matches our table except **SHARE, which is in the Village of Southern View** (3600 S 6th St, Springfield mail): 7.75% general / 13.75% cannabis vs Springfield's 10.25 / 16.25 (store override `share-springfield` in `lib/taxRates.ts`, its tax lines say "Southern View"). District stores (already right): Cloud 9 East Peoria 9.50, Cookies Peoria Heights 9.75, nuEra Pekin 9.50. Peoria: the Glen Hollow Business District (IDOR spells it "Glen Hallow"; 10% from July 1, 2026) is the Glen Hollow Shopping Center, 5001 N Big Hollow Rd, bounded by N Big Hollow Rd, W Glen Ave and N Farrelly Ct; Aroma Hill and Trinity on Glen are outside it (R00, 9.00%, in both the addendum and the statewide file). The statewide address file (AllAddressRatesJan2027, 1.05 GB, searched then deleted) agrees with every store except SHARE, which it codes as Springfield; it flips address by address along S 6th, so SHARE stays Southern View on five other sources (Census, SHARE's own page, an IDOT record, SBJ/SJ-R). What SHARE's register charges is UNVERIFIED: ask them. No rate for our stores changes Jan 1, 2027. Bloomington/Normal/Champaign/Urbana have one rate town-wide. Beyond Hello Bloomington, nuEra Champaign and The Dispensary Champaign have no street address in our database (town-wide rate applies). Brand report store names open the store's own menu page we read (`menuUrl`, `lib/brandShelf.ts`).
  - **Settled in round 5:** first store report stays free, and every free report gets a follow-up talk ending with the paid ask (GPT-1 came round: "willing to test your approach first"). Day-90 scorecard (three numbers, stores and brands apart) is in the talk prep, section 6.
  - **Round 8 (Matthew Dec 29 ~9:20 PM: "have you all reassessed... how are we bringing in foot traffic... does it feel safe... do people understand the VALUE"):** all four re-graded the site (GPT-1 and GPT-2 grades: foot traffic 1-2/10, pull-in 4-5, relatable 7, safe 7-8, shopper value 7, owner value 5). Built from the overlap: a home-hero trust line ("Free, no account · 21+ · Nobody pays to rank · Orders and payment go straight to the store"; round 9 GPT-2 thought "You buy at the store, not here" read defensive); "Where are you shopping today?" town buttons when the visitor's town is unknown; the home price board says "Same size, different brands: up to $X apart", how many store menus it covers and that blocked stores aren't in it, plus "Send this to a friend"; "Share today's [town] deals" on town pages (`app/components/ShareLink.tsx`, counted as share_tap); town "cheapest eighth/cart" answers name their coverage from that day's reads ("The lowest price on the East Peoria menus we read today: 1 of 3 stores (not read: ...)"); "the biggest discount any adult can get" became "open to every adult among the deals we found"; For Dispensaries says the report counts taps, "not store visits or sales". Round 9 added `/for-dispensaries/tally` (printable two-week "Did you find us through Puff Price?" sheet, noindex, linked as the 4th free thing on For Dispensaries). Meeting brief for Dec 30: `docs/strategy/2026-12-30-meeting-brief.md` (round 9: no "every deal with the real price" claim; ask which three stores they watch; GPT-1's two-week ask). Matthew's calls: tools vs two weeks of proof (GPT-1), "Best Bud For Your Buck$" (GPT-2 thinks it reads novelty). /cheapest's town table says "N of M read" per town and "(under half)" when fewer than half its stores' menus were read (Claude 2's idea; we label instead of hiding).
  - **Next two weeks: split evenly (Matthew Dec 29, 10:25 PM: "Split it evenly / Half on the store test, half on one new free tool a week"):** plan `docs/strategy/2026-12-30-two-week-plan.md` (Dec 30 to Jan 12; every new tool ends in a store tap or a share). Week 1's tool is live: `/good-price` "Is this a good price?" (`lib/goodPrice.ts` pure + `tests/unit/goodPrice.test.ts`, `app/good-price/`): shelf price + size + town → total with that town's tax, how many stores within 15 miles list that size for less today, the cheapest store (link) and the median; counted as `puff_check` from `good_price_<size>`; the typed price isn't sent. Linked as the 4th way on /puff-price, in the menu, and from the tax calculator. Week 2's tool "One stop" went live early (see the next bullet); week 2's freed time went to the store test (the tally section in the store report, round 13 below). GPT-2 round 10 fixes applied before it went live: "N of the M store menus we read", THC label wording without "most carts are", "$X less" computed from the totals as shown (`cents` = toFixed), and "for each store whose menu we can read".
  - **One stop, live Dec 29 night (Matthew: "Build it now"; 4f08b28 + round 12 acf31de):** `/one-stop`: pick eighth / 1g cart / 100mg gummies (any mix) + town; the one store within 15 miles with the lowest Puff Price for the whole list (each store's cheapest per size, any brand, its town tax), each line, "Take me there" (`directions_tap` from `one_stop`), up to 3 other stores ("$Y more"), "Comparing N of the M stores within 15 miles" (M = licensed stores, board's city-center rule, `getRegionStoreCountsByCity`), each menu's read time in Central time, stores missing an item counted apart. `lib/oneStop.ts` (pure, `tests/unit/oneStop.test.ts`), `getOneStopTowns` in `lib/goodPriceTowns.ts`, `app/one-stop/`. Uses = `puff_check` from `one_stop_<sizes>`. Linked first in the /puff-price "Or:" row, the menu, the sitemap. First live try: all three near Peoria = $68.94 at Aroma Hill, $11.79 under the next store. Round 12: all four said yes; kept "Puff Price" over GPT-2's "menu-listed total".
  - **Working rule (Matthew Dec 29 ~11:10 PM):** every PuffPrice round runs with several Claudes + both GPT chats, and all agree the work meets his goals (looks right, depth, easy to understand, user friendly, smooth, a benefit to shoppers, stores and brands, monthly income over time). Claude 1 decides; ties go to him. Don't ask him what Claude can settle (Matthew: "Move forward, You have my permission... if it gets to that point... let me know").
  - **The big pre-roll: rare, human, playful (Matthew Dec 29 ~11 PM, on the /deals header):** "fucking LOVE the background logo of the rolled joint...GREAT fucking touch - THAT's the shit we need, from the perspective of Branding." Then: "But you can't do THAT on every page... it has to feel natural - it has to feel HUMAN - playful on some level..." Where it is today: the big gold one on the `/deals/*` headers and `/alerts` (Kit `Band` draws it when a band has no spot picture), and a faint ghost one in the footer corner of every page (`g-alert-leaf`, 25%). Rule: keep the bold one to a few signature moments; never wallpaper it across pages; a new use has to feel playful or tied to a moment; never lit, never a leaf (410 ILCS 705/55-20).
  - **Round 11: /puff-price is the tool now (Matthew Dec 29 ~11:20 PM: "there's nothing on that tab that's interactive - it's SIMPLY information/data transfer... that's not 'IT'"; all four agreed, GPT-1: "Stop making the Puff Price page explain why PuffPrice exists. Make it demonstrate why"):** the hub opens with the /good-price tool ("What's your Puff Price?"; kept over GPT-2's "What will you actually pay?" because Puff Price is the name), then one quiet "Or:" row (budget, compare, any product's tax), then "How it works" (the example, today's lowest, where the number comes from). Town data for both pages: `lib/goodPriceTowns.ts`. Claude 2: thinnest towns are Champaign/Urbana (2 menus, both nuEra), "today" means reads up to 36 h old; its "(any brand or strain)" wording is in.
  - **Tax shown line by line (Matthew: "hard for me to believe that the Illinois AND Peoria tax on $18 is $4.77... The taxes here are significantly higher"):** the math is right for flower (Peoria: 10% cannabis + 9% sales on price plus that tax + 3% county + 3% city cannabis = 26.5%); carts are 43.75% and gummies 38% at the same price. The hub example now shows each tax line and what the same shelf price costs as a cart and as gummies (only when the town table rebuilds the menu total to the cent). What a real register charges is UNVERIFIED: compare with a real Peoria receipt.
  - **/good-price carts:** no "THC over 35%?" box (Matthew Dec 29: "35%+/- is a HUGE leap"): carts get the 25% tax, with one line sending a cart labeled 35% or under to the shelf-price calculator.
  - **Store-posted deals need the store's own page (Matthew Dec 29: "Yes, require it / A posted deal shows only after the store's own site shows it too"):** the submit form requires the link to the deal on the store's own website; `/admin/submissions` Approve stays off until the admin ticks "Their site shows it", and the approve route refuses without that tick or when the link isn't on the store's website domain (`master_listings.website`; there is no `menu_url` column) (`storeSiteProof` in `lib/storeDeals.ts`; marketplaces and social pages refused; a store with no website on file can't be approved). The deal page links to that page. 0 store-posted deals were live when this landed. Wording on /how-we-rank, /claim, the homepage and deal cards says so.
  - **Menus session, pushed Dec 29 ~11:55 PM (927c2bf, Matthew typed "urgent" there):** Aroma Hill's one promotion saved twice is fixed in `normalizeTitle` (the duplicate retires on the next read); a Cresco reader for Cloud 9 East Peoria, Cloud 9 Springfield and Sunnyside Champaign; SHARE saves as menu_platform "other" (rendered-leafbridge); the Trinity on University fix. The workflow file (`.github/workflows/rendered-scrape.yml`) still needs a push from Matthew's own Terminal: this computer's saved GitHub login can't change workflow files. Until then the three Cresco stores may hit the run deadline (UNVERIFIED). Report: `docs/session-reports/2026-12-29-menus-read.md` on that branch.
  - **The nightly job pulled ~180 good deals (found Dec 29 ~11:55 PM, fixed 800ea01, live 36e2484):** `mark-stale-deals` (04:00 UTC = 10 PM CT) retired every active deal with no end date first created over 30 days ago, ignoring that the reader had re-confirmed them at 7:50 PM (188 re-confirmed, 0 retired), and stamped `verified_at` = now on what it retired. Homepage 276 deals / 21 stores -> 94 / 12. Now (`lib/staleRule.ts`, tested): retired only when older than 7 days AND not seen in 7 days, and retiring never writes `verified_at`, so "Seen ... at" times and /status are real sightings again. The retired rows come back by themselves: the reader reactivates the newest inactive row with the same store + title + discount (Claude 2: `pickMatchingExisting`, lib/scraper/cil-deal-scraper.ts) on its next good read of each store. Re-count the live homepage before quoting a number.
  - **Round 13 (Dec 29 night; all four agreed, live 36e2484 / 56fdbdb / 4dc6302):** the public sample report keeps real public menu prices, says a local reader may recognize the store, and shows labeled example numbers for visitors, views and taps (that store's real counts stay in its private report); /cheapest never says "Sale" above usual ("up $4.34 from its usual $30.39 with tax"); "N stores with deals today" on the homepage and "N store menus read" on /cheapest; cleaned product names in /cheapest's top sentence and town answers; One stop gives each tied store its own directions link and says how many read menus list the whole list; top pick (homepage + Deal of the Day) must have been seen in the last two reads (9 h, `preferRecent` in `lib/dealFreshness.ts`) or falls back to the 7-day rule, and with a location only when it isn't farther away; For Dispensaries says "we list the deals we can check on your own site" (not "shown accurately"); tax pages name the adjusted THC (delta-9 + 0.877 x THCA, 410 ILCS 705/65-5); the plans page has "Your first store report is free: one report, once" and "What lands in your inbox" (two cards, "Sample · made-up stores and numbers").
  - **Week 2's freed time goes to the store test (Claude 1, GPT-1's vote; Matthew's split stands):** the store report's "Shopper referrals reported by your team" section (`lib/storeTally.ts`, `STORE_TALLIES` typed in by hand from a store's tally sheet, no DB table): a count, never a rate, labeled as the staff's own numbers and kept apart from the taps we count; the public sample shows it with labeled example numbers. Meeting brief (Dec 30): GPT-1's six owner questions, the one-minute version, the opener, check-the-count and the One stop phone check an hour before.
- **Order on their menu (Matthew Dec 29, Olivia's idea: "Order this product on the store's own menu, count the taps, add them to the store report"):** every shelf price we read (Compare, homepage price box, budget menu rows, store page shelf prices) carries "Order on their menu ↗" to the STORE'S OWN online menu (`lib/orderLink.ts`, `app/components/OrderMenuLink.tsx`). PuffPrice never takes the order or the money; marketplaces (Leafly, Weedmaps, dutchie.com, iheartjane.com) are refused. Dutchie store menus open at the right size, cheapest first (checked on NOXX); others open at the page we read. Not product-exact yet: the reader saves one menu page per store (Treez/Trinity product paths exist but sit behind an age gate, unproven). Taps = `order_tap` with from `<place>_<size>`; the report shows "Order taps" on their own (`lib/storeIntel.ts` `orders`). Selling, holding money, a cut per order, or pickup reservations: lawyer first.
- **Store plans (Matthew Dec 29: "the 99 is too low - let's have 3 Tiers 150/300/550"; live d7fab2e):** Market Snapshot $150 (monthly report, 1 store), Market Watch $300 (+ Monday briefing, 5-store watchlist, 60/90-day history as it builds, same-product matches; "our pick for one store"), Market Intelligence $550 (Watch for up to 3 stores + one summary, 1 custom question a month, a 30-min call each quarter). All: first report free, invoice, month to month, nobody pays to rank. Words live in `lib/storePlans.ts` (page `/for-dispensaries/plans`, the For Dispensaries cards, the report's price box). Delivered by hand today: the Monday briefing (`scripts/store-monday.ts` drafts, Matthew sends), watchlists, the 3-store summary, custom questions, calls. Before taking money: a business-service agreement from his lawyer.
- **Fourth review (d7fab2e):** /deals/concentrates and other near-miss words go to the right category (were read as a town); quick answers say "today's top pick" with why "up to" deals don't lead; report says "Visitors (counted by browser)" and names both tax sources (IDOR cannabis rates; town sales tax from salestaxhandbook.com, read May 1, 2026, checked against IDOR bulletins). Checked by street address Dec 29 night (see the Dec 29 four-chat notes).
- **Late Dec 29 (b789edd → c8226ce):** homepage Puff Price is a quiet line, not a box; `/budget` is one tool (BudgetBox; BudgetTool off the page) that starts from the saved town. Outside reviews led to: carts listed at 35% THC or under dropped (taxed at 10%, IDOR: vapes by THC in the solution); medical lines say "at a store licensed for medical" (IDOR, Sept 10, 2026); deal calculator asks if the tag already shows the deal; "We can read X of the Y stores' menus" on Compare/hub/budget; "Today's top pick" replaces "Best everyday deal"; one saved town (`lib/savedTown.ts`) drives budget, map, phone and email alerts. "Estimated" deliberately not added (see the session report). Puff Price taps counted on /admin (85aadc2). Matthew is getting the lawyer's read on the mascots.
- **Business-readiness round (dce3af0, Dec 29 night):** market report ranks count ties and page one states menu coverage; no "Nothing is estimated"; For Dispensaries separates 26 tracked / stores with deals / menus read (the $99 founding price it showed was replaced the same night by the three plans below); store-posted deals are described the same on /claim and /how-we-rank; "daily" not "every morning"; "Advertised N%" not "You're saving"; carts with no THC listed are labeled; Law Updates has the Sept 10 medical change; privacy summary rewritten. Store description paragraphs are hidden on profiles and search (Matthew "Hide them"; text kept in the DB, `SHOW_STORE_PROSE`). Still Matthew's: paid-report terms, privacy review.
- **Puff Price (Matthew: "what if we just call it 'Puff Price'" + "All five today", live c1d13a6/bd953a3):** the Out-the-Door Price is now the **Puff Price** (`lib/brand.ts` otd: name, tag "Your Puff Price", hub `/puff-price`). Header: Deals · Puff Price · Map · Alerts (Puff Price stays visible on phones). Homepage box "What's your Puff Price?" after the hero: $20/40/60/100 open `/budget?b=&town=#bb-h` (BudgetBox reads them). `/puff-price` hub: shop by budget, check a shelf price, compare Puff Prices, today's lowest per size. Percent deals with no total: "Check your Puff Price →" to the deal page calculator (`PuffCheck` in Kit). Shopper wording says Puff Price or "with tax"; store reports, the open feed and code names keep "out the door"/otd. `/out-the-door` stays as "How the Puff Price works". Seen live on a phone Dec 29.
- **Out-the-door, honest (Dec 28-29):** the hero promise "Out the door · Tax in" is gone (f48c6d5). Percent deals get a total only from the store's own menu (`lib/menuDealTotals.ts`): a named product = its real range; a brand-wide deal ("25% off Grassroots products") = the cheapest item of that brand (and type, if named) WE READ, named on the deal page (Matthew picked "Show cheapest item"). The menu reader only saves eighths, 1g carts and 100mg gummies, so the words say "cheapest ... we read". Store-wide, "up to" and types we don't read (pre-rolls, concentrates, drinks...) get nothing. Live Dec 29: 14 cheapest-item tags on /deals/all, 0 exact-product matches. SHARE showed 0 menu items in 36h on Dec 28 (cause not checked).
- **Public sample market report:** `/for-dispensaries/sample-report`, one real Peoria-area store's report (the one in the most shelf-price lists), every store shown as Your store / Store A..., phone/site/towns hidden (price moves show miles). Linked from /for-dispensaries. The report is `app/for-dispensaries/MarketReportView.tsx`, shared with the private signed-link report (its gate unchanged, `tests/unit/storeLink.test.ts`). New page 3 on both: "How this report was made" (menus read and when, stores left out, deal sightings, same size not same product, tax, what a menu can't tell you).
- **Strategy:** the "Market Watch" write-up (Dec 29 paste) is about half built already; next asks are weekly store email and same-product comparisons for big brands. The privacy page says "We do not sell data": make it "personal data" and have it reviewed before charging anyone (not changed).

## Update 2026-12-27
- **Out the door on every deal (Matthew, "Urgent, 10 hours").** Real totals only (Matthew: "Real Totals please - keep it simple"): a deal that posts a price shows its total, tax in; a percent deal shows no total (no guessing, no "$10 tag"), and its deal page offers a calculator for the shelf price (`lib/otd.ts`, `OtdNote` in Kit, `OtdLine`, `app/components/OtdCalc.tsx`). "Buy 3, get 1 for $0.05" is no longer read as a price. Tax table checked against IDOR bulletins FY 2027-06 and FY 2027-14 (no changes for our cities); next review 2027-03-01, and `tests/unit/taxFreshness.test.ts` fails 30 days after it.
- **Store cards back to `"tint"`** (Matthew: "I want their logos back the way that we had them"): each deal card in the store's colour with its logo watermark, as on Nov 29. `"mark"` (gold marks, no store colour) stays available as one word. Store lists and tiles keep each store's full-colour logo; a store with no logo in the database uses our `public/logos` copy instead of initials.
- **No weed pictures in our own art, locked in:** leaf-pattern, leaf pin mark and a bud photo removed from `public/`. Stores' own logos stay as they are, nuEra's leaf included (Matthew: "I want their logos back the way that we had them"). `tests/unit/brandRules.test.ts`.
- **A cast, not one mascot (live since Dec 27 evening):** Deal Guy, Dot, the Emcee, Pops and Tip Gal, one job each, one per page; the home host rotates daily. Wink seal only on deals checked today; coupon share images; characters in empty states; email + Market Report masthead. Rules: `docs/brand/2026-12-14-mascot-direction.md` (Dec 27 section).
- **Live Dec 27 evening:** the Out-the-Door Price feature, the cast, his cleaner icons + cat-eye Tip Gal, coupon Instagram post. Then added: "Everything that fits" on `/budget` (menu prices + priced deals, under the existing Dec 12 tool; `lib/budgetList.ts` server, `lib/budgetFilter.ts` browser), star a store from any deal list, store-verified line for approved claims, counter card in the new look. Brand sheet artifact: https://claude.ai/artifact/GFZReNkvBEwJgTeNs6PfNs. Illustrator brief + lawyer questions: `docs/brand/illustrator/`. Text alerts: carriers and Twilio bar cannabis SMS; web push is the path (`docs/ops/2026-12-27-text-alerts-and-verified-badge.md`).
- **Phone alerts (web push), live:** `/alerts` "Ping my phone" + a card on every deal page; cron `/api/cron/push-alerts` 10 AM CT, at most once a day, only when the town's best deal changed. Table `push_subscriptions` (RLS on). Key: Vercel `VAPID_PRIVATE_KEY`. No real phone has received one yet.
- **Growth push ("1-6...GO", live at 744988f):** town pages answer "cheapest eighth / 1g cart in {town} right now" from live menus (FAQ data); deal pages ask "Want the next one sent to you?"; `/admin` top box = the weekly number (visitors, new email + phone subscribers, this week vs last; `lib/weeklyNumber.ts`); ops snapshot counts phone subscribers. Waiting on Matthew: the news pitch (`docs/strategy/press/2026-12-27-price-check-pitch.md`, send from personal mail), the Reddit draft (`docs/strategy/2026-12-27-reddit-post-DRAFT.md`), counter-card PDFs (`docs/sales-kit-2026-12-27/`), and Search Console access (Windsor free plan allows 1 account, 4 connected).
- **Press numbers come from `/price-check` only** (monthly snapshot, frozen Dec 12). Town pages and `/cheapest` are live and will differ.
- **Email DNS (checked Dec 27):** DMARC `p=none`, SPF via ImprovMX, `send.` MX to SES, Resend DKIM present. Whether Resend now sends is UNVERIFIED.
- Report: `docs/session-reports/2026-12-27-code-otd-and-look.md`.

## Update 2026-12-14
- **Mascot adopted (Matthew, Dec 14):** a 1950s ad-man "Deal Guy" pitching in the home hero, his wink as the seal on best-deal tickets, a "Tip Gal" selling alerts, and hand-inked spot icons on page bands (`app/components/gold/Mascot.tsx`, art in `public/brand/mascot/`). Rules: no leaf, bud, smoke, matches or lighters; adults only; no text in the art. Still open: a legal read of 410 ILCS 705/55-20 on illustrated characters, and an illustrator redraw (the art is AI drafts). Details: `docs/brand/2026-12-14-mascot-direction.md`.

## Update 2026-12-13 (read first)

- **Focus: test whether stores or brands will pay before building more shopper features.** Decision in mid-January. Report: `docs/session-reports/2026-12-13-code-store-test-kit.md`.
- **Use (Dec 12–13):** 24 Google clicks in 27 days; 52 browsers in 30 days (`events` table, now in the ops snapshot); 1 alert subscriber.
- **New:** Monday store email drafts (`store-monday.yml`), brand tally, SHARE menu reader (LeafBridge), and a robots.txt checker that honors Allow lines.
- **Needs Matthew:** `STORE_LINK_SECRET` as a GitHub Actions secret, so report links and PDFs work.

## Update 2026-11-19 (supersedes the Nov 11 numbers below)

- **Deal reader runs on GitHub Actions**, not the Mac: `.github/workflows/rendered-scrape.yml`, six times a day at :07 past 01, 05, 09, 13, 17 and 21 UTC (checked Dec 29, 2026; it was 11:15 and 17:15 in November). NOXX and the 3 Bloom stores block GitHub's servers (Cloudflare).
- **Live Nov 19, 11:17 AM CT:** 243 deals at 21 stores. **0 alert subscribers. 14 deal clicks all-time.**
- **Pro is gone (Matthew, Nov 19).** Every alert is free; `/upgrade` redirects to `/alerts`. Money comes from stores (Market Report, invoiced), never from shoppers and never for rank.
- **All PuffPrice email is broken until DNS is fixed:** Resend 403, domain not verified, no MX on `send.puffprice.com`. Steps: `docs/ops/2026-11-19-email-fix.md`.
- **Plan:** https://claude.ai/artifact/RwMmJQFb7Tz5sNikCL2iw5 and `docs/strategy/2026-11-19-traction-plan.md`. Matthew is the named source for a monthly price check.
- Session report: `docs/session-reports/2026-11-19-code-launch-push.md`.

## Current State (2026-11-11 night, verified against Supabase; main at Gold Leaf)

Counts verified against the live `master_listings` and `deals` tables (project `hnbjufmtmrhexmdrfubw`) on Nov 11, 2026 ~9 PM CT. Re-query before quoting; deals change every run.

- **Scope:** Central Illinois only — 12 cities, 9 with licensed dispensaries (Bartonville, Morton, Washington have none).
- **Central IL active listings:** **26.** Filter: `project_tag='green' AND state='IL' AND is_active AND type='dispensary' AND city IN (12-city scope)`.
- **Active deals:** **337 at 20 stores.** 321 from the Mac-hosted rendered menu reader (`source='website_rendered'`), 16 from the Vercel cron (`source='website'`). One live row per deal since the Nov 10 dedupe.
- **Per city (live DB):**

  | City | Listings | Stores with deals | Deals |
  |---|---:|---:|---:|
  | Springfield | 6 | 6 | 157 |
  | East Peoria | 3 | 2 | 130 |
  | Peoria | 5 | 3 | 28 |
  | Champaign | 3 | 2 | 8 |
  | Normal | 4 | 2 | 4 |
  | Bloomington | 2 | 2 | 4 |
  | Peoria Heights | 1 | 1 | 4 |
  | Urbana | 1 | 1 | 1 |
  | Pekin | 1 | 1 | 1 |
  | **Total** | **26** | **20** | **337** |

- **Concentration:** NOXX East Peoria (~129) and SHARE Springfield (~80) post most deals as single-product menu specials. Counts are honest but tilt town totals.
- **No deals today and why:**
  - The Dispensary Champaign: no website.
  - The three RISE/Bloom stores (beyond-hello-peoria, revolution-dispensary-normal, ayr-wellness-normal): their deal pages sit behind Cloudflare, which we don't bypass.
  - Trinity on University: age gate / run deadline.
  - Cloud 9 East Peoria: read, nothing posted.
- **Scrapers:**
  - Vercel cron `/api/cron/scrape-deals`: daily 09:00 UTC, static HTML; it only retires its own `source='website'` deals, at stores read cleanly.
  - Mac rendered reader: `~/puffprice-scraper`, `scripts/run-rendered-scrape.sh`, pulls main each run; it only retires `website_rendered` deals. It runs only while the Mac is awake.
  - `scraper_runs.dispensary_results` lists every store read (since Nov 11), including clean reads with no deals.
- **Freshness rules:** 72h without verification → "verification pending"; 7 days → auto-deactivate (`mark-stale-deals`).
- **Free alerts:** a weekly Monday email (`/api/alerts/signup`, tier `free`, double opt-in). Pro ($0.99) is instant, but there's no card processor yet: Stripe prohibits cannabis-related businesses.
- **Design:** Gold Leaf (see the Look paragraph above). Accessibility, smoke and Lighthouse budget run in CI (`.github/workflows/ci.yml`); home and city score ~93–97.

## Business Tiers
- FREE: No account, full deal access, always
- PRO: dropped Nov 19, 2026. Shoppers never pay.
- STORES: three plans since Dec 29, 2026: $150 / $300 / $550 a month (`lib/storePlans.ts`, `/for-dispensaries/plans`). Never for rank.

## Environment Variables in Vercel
- NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY — Supabase public
- SUPABASE_SERVICE_ROLE_KEY — server-side Supabase
- STRIPE_SECRET_KEY, STRIPE_PRO_PRICE_ID, NEXT_PUBLIC_STRIPE_PRO_CHECKOUT_URL
- RESEND_API_KEY
- NEXT_PUBLIC_GA_MEASUREMENT_ID (G-TML9Y6VMC2 currently)
- NEXT_PUBLIC_SENTRY_DSN, SENTRY_DSN — pending

## Three-agent workflow

Work is split across three lanes:
- **Cowork** — owns docs/, sql/, scripts/. Schema migrations, research, handoffs.
- **Code** — owns app/, lib/, components/. Feature work, hardening, shipping.
- **Chrome** — owns browser verification against production.

Lane rule: do not cross. Coordinate shared-file changes via docs/handoffs/.

## Migration pattern
- Cowork writes to sql/migrations/YYYY-MM-DD-name.sql
- Matthew reviews and applies via Supabase SQL Editor or MCP
- Code confirms expected schema with a read-only query before relying on it
- Never apply a migration from Code without explicit sign-off

## How We Work
- Matthew owns business decisions. Claude owns technical execution.
- One rule above all: the experience must work for a real person in a parking lot. Not a developer.
- Direct and honest. No cheerleading.
- **Watch Vercel to Ready before verifying.** After any push to main, wait for the deploy to flip Ready (30–90s) before testing production. Otherwise you're testing the previous build.

## Skills Loaded
- ~/.claude/skills/cleanlist/cleanlist-supabase.md
- ~/.claude/skills/cleanlist/cleanlist-seo.md
- ~/.claude/skills/cleanlist/cleanlist-brand.md

## Zone 4 — Data Layer Strategy
Goal: become the source AI systems cite for Illinois cannabis deals.
See: docs/ZONE4-strategy.md
Phase 3 target: public MCP server at mcp.puffprice.com — Month 3-6.

## Key files
- app/page.jsx — homepage
- app/deals/[category]/page.tsx — deal engine pages
- app/dispensary/[slug]/page.tsx — listing detail (canonical; /l/:slug 308s here, the old /l page was deleted Dec 2026)
- app/brand/page.tsx, app/brand/[slug]/page.tsx — brand pages (scaffolded)
- app/alerts/page.tsx — consumer signup (free only; /upgrade redirects here since Nov 19)
- lib/confirmRetry.ts — queued confirm emails when Resend can't send
- lib/cityMeta.ts — city page search titles (best deal leads)
- lib/priceCheck.ts, scripts/price-check.ts — town price table (/cheapest#by-town)
- scripts/ops-snapshot.mjs — daily read-only health check (GitHub Actions)
- app/about/page.tsx, app/about/index/page.tsx — company + Index methodology
- lib/brand.ts — brand config (site name / tagline / URL)
- lib/brands.ts — brand data layer (stub until Cowork's research lands)
- lib/decisionEngine.ts — ranking algorithm
- lib/dealIndex.ts — per-city Deal Index (the old statewide lib/puffpriceIndex.ts was deleted Dec 2026)
- sentry.*.config.ts, instrumentation*.ts — error monitoring scaffold
- app/error.tsx, app/global-error.tsx — error boundaries

## Session reports
Each autonomous session writes a report to docs/session-reports/. Read the most recent before starting new work.

## Mac automation
Desktop Commander MCP handles Mac filesystem automation when needed.
