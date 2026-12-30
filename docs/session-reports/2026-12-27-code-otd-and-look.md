# 2026-12-27: out-the-door prices everywhere, one palette, no weed pictures

Matthew: "look at the visuals of the page and try to make it more coherent/fluid/branded - I want you to get the 'Out the door' pricing situation handled/created/updated... lock ALL OF THIS in" (Urgent, 10 hours). Then: "there's ZERO pictures of weed/flower/leafs anywhere."

## What was wrong
- 100 of 109 live deals are percent-off. They showed no tax information anywhere; only the 9 that stated a price did.
- `/out-the-door` listed "Buy 3, Get 1 for $0.05" as a $0.06 flower deal, "+279% tax".
- The tax table's review date (Dec 15) had passed.
- Cards wore each store's colour (teal, purple, blue, orange) as stripes, tints and big logo watermarks, so a row of cards read as a rainbow. Store tiles mixed outside logo links and initials.
- Leaf pictures: nuEra's logo (a cannabis leaf) as a watermark and tile; Ascend's and Bloom's leaf-like logos; and three unused files still served at public URLs: `/brand/leaf-pattern.svg` (a cannabis-leaf tile, with a live `.pp-leaf` CSS rule), `/brand/pin-mark.svg` (pin with a leaf) and `/photography/hero-bud-edge.jpg` (a bud photo).
- Page-band icons were lazy-loaded, so they first painted as an empty cream circle.

## What changed
- `lib/otd.ts`: `kindOf`, `payShareFor` (percent deal: per $10 tag, `(1 - pct) x (1 + effective tax) x 10`, a range over flower/vape/edible when the type is unknown; nothing for "up to", dollars-off, 0/100%, or a city without rates), `payShareText`, `otdShort`. `parsePrice` refuses "buy N ... get" deals and anything under $1.
- Shown on: the coupon (`HeroTicket`), mini cards, every deal line and store list (`OtdNote` in `Kit.tsx`), the older `OtdLine` (EventHub, deal of the day, Green Wednesday, prices guide, route), the deal page (box + `OtdCalc` tag-price calculator), and a new percent section on `/out-the-door`.
- `lib/taxRates.ts`: last updated 2026-12-27 with the two IDOR bulletins cited; next review 2027-03-01.
- `lib/brand.ts`: `storeCardStyle: "mark"` (new). `gold.css` mark block: no store colour, a gold top edge on every card, the store's logo as a small gold mask by its name. `StoreAvatar` draws our logos as gold marks on forest. `lib/storeImage.ts` shows only our `public/logos` files.
- `lib/storeLogos.ts`: `LEAF_SHAPED` (nuera, ascend, bloom); these never render, the store gets initials.
- Removed (git rm, in history): `public/brand/leaf-pattern.svg`, `public/brand/pin-mark.svg`, `public/photography/hero-bud-edge.jpg`, the `.pp-leaf` CSS.
- `Mascot.tsx` `Spot` takes `eager`; page bands use it.
- Docs: Gold Leaf design doc (store marks, out the door, no weed pictures), CLAUDE.md update.

## Locked in (tests)
- `tests/unit/otdPercent.test.ts` (8): the $10 math per tier and city, ranges, matches the full calculator, refuses guesses, penny deals.
- `tests/unit/taxFreshness.test.ts` (3): fails 30 days past the review date; every store city has rates; rates within Illinois caps.
- `tests/unit/brandRules.test.ts` (6): no served image named or drawn as leaf/bud/weed/smoke; no CSS or page loads one; approved card styles only; no monospace prices; leaf-shaped logos never render.

## Checks
- Typecheck OK. Unit 296/296 (a first draft of the `storeLogo` change broke 2 older logo tests; fixed before the final run). Lint ratchet OK (2 pre-existing).
- Speed budget: home 94, Peoria 92 (both pass).
- Build OK. E2E: desktop 219 passed; phone 213 passed, 6 skipped (run apart: run together, they collide on the mock data port 54329).
- Looked at locally on real data: home (phone and desktop), East Peoria city page, `/out-the-door`, a SHARE vape deal page (calculator: $30 tag at 50% off = $21.80 in Springfield).

## Not done / open
- Deal pages say "Last checked Dec 14" on some SHARE deals: that's the reader, not this change.
- The installed `puffprice-design` skill still describes Breathe; the repo doc is the record.

## Follow-up the same day: store logos back
Matthew, after seeing nuEra, Ascend and Bloom as initials: "I want their logos back the way that we had them." Done:
- `LEAF_SHAPED` removed; those three show like every other store again (gold mark on deal cards).
- Store tiles (`StoreAvatar`) show each store's own full-colour logo again, as before today. `storeImageUrl` is back to the database logo first; where the database has none, our `public/logos` copy fills in (so NOXX shows its logo, not "NE").
- Store groups on city pages show the round full-colour logo in the heading again.
- Kept: no store colour or watermark on deal cards; the leaf pattern, leaf pin and bud photo stay removed (PuffPrice's own unused art, not store logos).

## Part 3: the Out-the-Door Price as a feature (branch `claude/otd-feature-2026-12-27`, preview first)
Matthew: "take your time with how we handle/manage/present the Out The Door Price - What's the best way to make this feel like a feature that we're providing - allowing us room to leverage this as a part of what we DO."

What I found: out-the-door already runs the price board, `/cheapest`, price-drop alerts, the store Market Report and the AI data server, but it had no name and showed four different ways on one city page (a text line, a "Prices & tax" percent box, a board that didn't say it was tax-in, a deal-page box). It read as fine print.

What's built (not on puffprice.com until Matthew says so):
- One name and promise in `lib/brand.ts` (`otd`): "Out-the-Door Price", "What you actually pay at the counter, tax in."
- One tag, `OtdTag`, on every tax-in number: cards, deal lines, the older line pages, the deal page, the price board, the home hero, `/out-the-door` rows.
- `/out-the-door` rebuilt as the feature's home: 3-step how it works, how the tag reads, a town/deal/tag calculator (`OtdCityCalc`), today's deals, sources and quarterly checks, "Use it" (email, stores, developers).
- Alert email and the open feed / AI data server carry it (`otdParts`, `otdJson`).
- Tests: 3 more in `tests/unit/otdPercent.test.ts` (tag pieces, machine format, one name).

Next ideas (not built): the share image for a deal shows its Out-the-Door Price; the store Market Report and Monday store emails use the same name and tag; a city "out-the-door index" (cheapest eighth, cart, gummies tax-in) as a monthly number reporters can cite.

## Evening: "Do it all" (Dec 27, 2026)
Already on the site, not rebuilt: /cheapest (out-the-door ranking), /budget (Dec 12), /price-check (monthly tax-in index), open-now / drive-thru pages, My stores, counter cards, app manifest + icons (current pre-roll mark).
Added: "Everything that fits" list on /budget; a star on every store heading in deal lists + a hint on home; store-verified line for approved claims (no DB change); counter card in the cast look (mark, Dot pointing at the QR, wink); brand sheet artifact (https://claude.ai/artifact/GFZReNkvBEwJgTeNs6PfNs); `docs/brand/illustrator/` brief + lawyer questions; `docs/ops/2026-12-27-text-alerts-and-verified-badge.md` (cannabis SMS is barred by Twilio and carriers; web push is the path, needs Matthew).
Checks: unit 305/305, lint ratchet OK, tsc clean, build OK, e2e 432 passed / 6 skipped.

## Later Dec 27: real totals, phone alerts, growth push

- **Real totals only** (d3b6f63): Matthew found "$10 tag" confusing. Percent deals now show no total; the deal page asks for the shelf price instead.
- **Phone alerts** (180906d, 6e8aba6): web push, not texts (carriers and Twilio bar cannabis SMS). Cron run by hand twice: `subscribers=0 sent=0`. First real test waits on someone turning on "Ping my phone".
- **"1-6...GO"** (744988f): town-page FAQ with today's cheapest eighth and cart; alerts ask on every deal page; weekly number on `/admin`; phone count in the ops snapshot; Dot framed on counter cards.
- **Prepared for Matthew, not sent:** news pitch (WCBU, Journal Star, State Journal-Register; Pantagraph needs its form), December Reddit post, five counter-card PDFs (re-printed after the frame fix).
- **Checks:** unit 308/308, lint ratchet OK, tsc, build, e2e 432 passed. Live: FAQ answers on `/city/peoria`, the ask box on a deal page.
- **Not verified:** `/admin` weekly box (needs the admin sign-in); Google ranking (Windsor paused, Search Console on another account); Resend sending; `STORE_LINK_SECRET` in GitHub Actions.
- **Corrected:** DMARC exists (`p=none`); the earlier "no DMARC" note was stale. Pitch drops the unchecked $57.50 Peoria cart and says to quote `/price-check` only.

## Dec 28: built for stores (Matthew: "B and C")

- **Store's own numbers:** the private market report (`/for-dispensaries/[slug]/market-report`) now has "Your shoppers on PuffPrice, last 30 days" (shoppers, views of the store page and its deals, direction taps, calls + website taps, vs the 30 days before), from the `events` table (`lib/storeIntel.ts` `getStoreActivity`).
- **Competitor price moves:** "Price moves near you this week": stores within 15 miles that cut their cheapest eighth / cart / gummies by $1+ since a week ago, undercuts first (`competitorMoves`, `getStoreBestsAt` in `lib/menuPrices.ts` reads the menu as of 7 days ago). Both also go into the Monday store email draft (`scripts/store-monday.ts`). Delivery stays Matthew's Monday email; there's no automatic send to stores (no store has opted in).
- **Google access (C):** Windsor reads were paused: 4 Search Console properties on the free plan (1 allowed). Recommended keeping `sc-domain:puffprice.com` only; Matthew picks in the Windsor card.


## Dec 29
- f48c6d5: hero "Out the door · Tax in" badge removed (Matthew: "doesn't seem real/logical").
- 9342de1 / 666de32: menu totals for percent deals; matched 0 of 284 live (stores post brand-wide deals).
- 0ab5d78: brand-wide deals show the cheapest item we read, named; public sample market report + "How this report was made" page.
- da9e63d: sample report hides towns in price moves.
- Checks each push: unit 322, lint, build, e2e 436 passed. Seen live: /for-dispensaries/sample-report (3 pages, all sections filled), 14 cheapest-item tags on /deals/all, the Grassroots deal page ("From $43.16 ... Grassroots Titan Express 3.5g").
- c1d13a6 / bd953a3: the Out-the-Door Price renamed **Puff Price** (Matthew: "what if we just call it 'Puff Price'", "All five today"): header item, homepage box, `/puff-price` hub, "Check your Puff Price →" on percent deals.
- 85aadc2: Puff Price taps (`puff_budget`, `puff_way`, `puff_check`) counted in the /admin weekly box. Whether taps are saved in the database is UNVERIFIED (the test tap got a 204, which dropped events also get).
- b789edd / 99be043: homepage box replaced by a quiet line (Matthew: the box felt "abrasive"); `/budget` rebuilt as one tool (Matthew: "a data dump"): "Your $40 in Peoria", best fit by kind, rows with the Puff Price and money left, Posted deal / Menu price label, town's stores within 15 mi first, farther ones folded. The older BudgetTool is off the page (file kept).
- 740a2a2 (first outside review): label just PUFF PRICE; hub shows "Puff Price in action" (one real item, shelf + tax); budget uses the saved town or asks "Where should we look?"; sort by price or closest; last shopper-facing "out-the-door" wording gone.
- c8226ce (second outside review, Matthew "Everything incl. town"):
  - Vape tax tier: vapes are taxed by the THC in the solution (IDOR cannabis tax page, read Dec 29). Carts the menu lists at 35% THC or under (10% tier) are dropped at write and read time; carts with no THC listed are assumed over 35% and Compare says so.
  - Medical tax: IDOR says since Sept 10, 2026 card holders buying their medical supply at a store licensed for medical pay no excise and no local cannabis tax; medical is taxed at the qualifying-drug rate. Our numbers were right; the short lines now name the condition.
  - "Estimated": not added. A posted price plus the town's real rates is exact; what changes is the store's price, and every total says when the menu was read and that the counter has the final word.
  - Deal calculator asks whether the tag already shows the deal (no double discount) and shows the math. Coverage "We can read 15 of the 26 Central Illinois stores' menus" on Compare, hub, budget. Compare rule line, "usual cheapest price at that size", "Middle store's price, by town". "Best everyday deal" → "Today's top pick" (hosts too). Budget: Dabs/wax note, "Closest to my budget" sort, Up to N / total / money left.
  - One town: `lib/savedTown.ts`; the map opens on the saved town's stores (All of Central IL switch); phone and email alerts start on it; homepage says "More across Central Illinois" with no town.
- Checks each push: unit 323-326, lint, build, e2e 440 passed. Seen live Dec 29: quiet homepage line (desktop + phone), budget page at $40/Peoria and with no town, hub example ($18.00 + $4.77 = $22.77 at Aroma Hill Peoria), deal calculator both ways, map on Peoria.
- Matthew is handling the lawyer's read on the mascots (410 ILCS 705/55-20); work continues meanwhile.
- dce3af0 (third outside review, Matthew "All of it" + "Urgent for 5 hours"): checked first; several claims came from cached pages or browser-only parts ("Best everyday deal" was already gone; Aroma Hill's profile lists 11 deals, the "zero" wasn't found; the My Savings button renders in the browser). Fixed: sample report ranks count ties ("Tied #1/10, 6 stores tied"), page one says "5 of 10 nearby store menus we could read", no "Nothing is estimated", "What PuffPrice showed up for on Google", "lowest listed eighth went from"; For Dispensaries shows 26 tracked / 21 with deals / 15 menus read and the $99 founding price; claim page and How We Rank agree on store-posted deals ("Posted by the store", never changes rank); city pages "deals on N of 30 days" (was 31 of 30: window bug in lib/dealHistory.ts); "every morning" → "daily" in shopper text; "Advertised 35%"; alerts lose "always"; "26 dispensaries we track"; "Median store price"; promise "Your total with tax, before you go."; budget pre-roll note; carts with no THC listed carry "THC not listed: taxed as over 35%" (only 1 cart on /cheapest had none listed on Dec 29); medical lines say "your medical supply" and "1% state, plus any local share"; Law Updates has the Sept 10, 2026 medical change; no-town homepage price box shows all of Central Illinois; privacy summary describes the random browser ID. Checks: unit 326, lint, build, e2e 440. Not done (his call): store description paragraphs (free parking etc. in the database), paid-report terms and privacy review (lawyer).
- Store description paragraphs hidden (Matthew: "Hide them"): the "About <store>" block on profiles and the line under each store in search. Text stays in master_listings; `SHOW_STORE_PROSE` in app/dispensary/[slug]/page.tsx turns it back on.
- d7fab2e + layout fix (fourth review + Matthew "the 99 is too low - let's have 3 Tiers 150/300/550", "Urgent for the next 5 hours"): `/for-dispensaries/plans` with Market Snapshot $150, Market Watch $300, Market Intelligence $550 (cards, side-by-side table, each plan in full, what every plan includes, what no plan includes, questions); words in `lib/storePlans.ts`, shared with /for-dispensaries and the report's price box; $99 gone. Checked the review live first: Search and Map footers were already "daily" (the review read them before b92e83b); the site's own Concentrates link worked, but /deals/concentrates and other near-miss words were read as a town, now fixed. Quick answers say "today's top pick" (isConditional already leaves out "up to" deals). Report: "Visitors (counted by browser)", the Google line, the Nov 10 footnote, both tax sources named; same source wording on the calculator and the tax explainer; calculator options lead with THC. Leftover out-the-door / "at the register" / "no surprise at the counter" lines replaced ("The counter always has the final word"). Checks: unit 326, lint, build, e2e 444 (the new page gets the a11y check; it caught a low-contrast link, fixed). Still open: town sales tax vs IDOR's rate finder; deal counts vs promotions (SHARE 95, Aroma Hill "Storewide 30%" + "Entire store 30%"); amenity re-check dates (SHARE "Order ahead" last checked Sept 22); a "what deserves a look" section in the report; new/changed/ended deals in the Monday briefing before the first Market Watch store.
- Order on their menu (Matthew "Build the order link", from Olivia's idea): `lib/orderLink.ts` + `app/components/OrderMenuLink.tsx` on Compare (replaces the untracked "menu ↗"), the homepage price box, budget menu rows and store-page shelf prices. Store's own menu only; Dutchie stores open at flower eighths / 1g vaporizers / gummies sorted cheapest first (checked live on noxx.com Dec 29); others open at the menu page we read. `order_tap` events (already allowed by /api/track) with from like `compare_cart_1g`; report and Monday email count order taps separately from website taps. Unit 330 (new tests/unit/orderLink.test.ts), lint, build, e2e 444. Not done: product-exact links (needs the reader to save each product's page; Trinity's Treez paths unproven behind an age gate), Jane/Sweed category links.
