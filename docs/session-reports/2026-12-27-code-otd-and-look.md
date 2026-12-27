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
