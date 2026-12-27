---
name: "puffprice-design"
description: "Use for any PuffPrice design, copy, page, component, flyer, social post or share image so it matches the Gold Leaf look (forest, cream, gold, the drawn leaf, the cream coupon, Fraunces + Instrument Sans, 'Best Bud For Your Buck$' voice)."
---

# PuffPrice design system: Gold Leaf (since 2026-11-11)

Gold Leaf replaced Breathe on Nov 11, 2026. It was taken from the three Nov 10 flyers Matthew approved and uses (Gold Leaf, Big Leaf, Leaf Code). Breathe (haze, orb, day/night, exhale motion, Plex Mono) is retired: don't use it, don't bring it back.

Source of truth:
- In code: `app/components/gold/gold.css` (the `--g-*` tokens), the shared kit `app/components/gold/Kit.tsx`, the category pictures `app/components/gold/Art.tsx`, and the leaf `lib/leaf.ts` / `public/gold-leaf.svg`. The old `--pp-*` tokens at the end of `app/globals.css` are remapped to this palette.
- The artifact: https://claude.ai/artifact/C2wPEV9q47JsdxUhWpe7uy (updated Nov 11).
If they disagree, the live code wins and the artifact gets fixed.

Matthew rejected Breathe, Best Bud, Scout, Vault, Gallery and Instrument as cheap or generic. The brief: "not generic, not cookie-cutter, not AI-looking, not a data dump; visual for a stoned audience but not overwhelming." Extend Gold Leaf; don't start another reskin unless he asks.

## Rules that come first
1. One hero per screen: the saving, in gold or forest, never both.
2. Visual, not busy: one picture per card, at most four cards in a row.
3. Cream text on forest, forest text on cream. Nothing grey on green.
4. Numbers never animate. The leaf may sway; nothing else moves. Reduced motion = still page.
5. No photos, no product shots, no consumption, no AI images passed off as real places.
6. Footer: "Independent. Nobody pays us to rank. 21+."
7. Every count a person sees comes from the deduped deals and matches what's listed.

## Colors (one theme, no day/night)
- forest #10291c · forest-2 #173a28 · forest-3 #1f4a33 · night #0b120e
- cream #f4ead5 · cream-2 #eadcbd · paper #f7f0e1
- ink #10201a · ink-2 #3c4a40
- gold #d9ac4f · gold-hi #f6dc8f · gold-lo #9c6f22 · gold-ink #7a5214 (gold for text on cream, 5.3:1)
- open-now green #7fd99a
- hairlines: rgba(244,234,213,.16) on forest; rgba(16,32,26,.14) on cream
- gold gradient: linear-gradient(135deg, #f8e3a1 0%, #d9ac4f 45%, #a8762a 100%), for the money only
- Buttons: filled forest with cream text.

## Type
- Display: Fraunces, the self-hosted soft-display cut (12 KB; `font-variation-settings: "SOFT" 100`). Headlines, the wordmark, big numbers.
- Everything else: Instrument Sans. No monospace anywhere.
- No all-caps product names in running text: menu names show in normal case.

## Shape
Cards radius 22px, tiles 18px, pills full round. Gutter clamp(16px, 4.5vw, 32px), max width 1120px.

## Signature pieces (use the kit, don't redraw)
- **The mark** (`Mark.tsx`, since Dec 12, 2026): an unlit pre-roll with gold deal rays. The leaf is retired: Illinois bars leaf images in cannabis ads (410 ILCS 705/55-20(a)(6)). (The `Leaf` component in `Art.tsx` now draws this pre-roll; the name is left over.)
- **The coupon** (`HeroTicket`): the best everyday deal near you, on cream, notched and perforated, with a big number, the category picture and one "Take me there →" button. Under it: "Seen on {store}'s own site today at 6:15 AM. Nobody pays to rank." It prefers a store that's open now; when the nearby pick is closed it says so ("Closed · Opens tomorrow at 8:00 AM").
- **Band**: every page opens on a forest band with the page's one headline.
- **MiniTicket, DealLine, SavePill, StoreDeals, StoreCard, Faq**: lists, grouped by store, with "+N more" folding open.
- **Store cards** (`lib/brand.ts` `storeCardStyle`): `"tint"` is live (Nov 29; restored Dec 27 on Matthew's word: "I want their logos back the way that we had them"): the store's colour as a stripe and its logo as a watermark. The `"mark"` option, tried Dec 27: every card is ours (forest, cream, gold); on deal cards the store shows as its logo in one colour, gold, beside its name; no store colours, stripes, tints or watermarks on the cards. Store lists and store tiles keep each store's own full-colour logo (Matthew, Dec 27: "I want their logos back the way that we had them"). `"tint"` (Nov 29) is one word away.
- **The Out-the-Door Price** (Dec 27, 2026; a named PuffPrice feature, `lib/brand.ts` `otd`): what a deal costs at the counter, tax in, for that store's own town. One look everywhere: `OtdTag`, a two-part stub ("Out the door" on forest | the number and a short note on paper; reversed on green). A priced deal reads "$17.18 · tax in"; a percent deal "$7.16 · per $10 tag" (a range when the product type is unknown); "up to" and dollars-off deals get no tag. Where it stands alone as a promise (home hero, price board) it links to `/out-the-door`, the feature's home (how it works, a calculator, sources, "Use it"). Same words in the alert email; the same numbers in the open feed and AI data server (`otdJson`). Never a guessed price. Tax table: `lib/taxRates.ts`, checked every quarter (a test fails 30 days after the review date).
- **Category pictures** (`Art.tsx`): flower, vapes, edibles, "Dabs & wax", pre-rolls and others, hand-drawn in code. One per card.

## Voice
Warm, plain and a little wry, for someone standing in a parking lot. "Best Bud For Your Buck$" is the line. Short sentences, no pot puns beyond that line, no urgency or countdowns, no claims we can't back:
- Free alerts are a Monday email. Pro is an email as soon as a check finds a deal. No SMS, push or "early access" until they exist.
- Deals come from each store's own site or official social, checked every morning; 72 hours without a check shows "verification pending", 7 days switches it off.
- "Nobody pays to rank." Stores can buy a market report; nobody can buy a spot.

## No weed pictures (locked in Dec 27, 2026)
No leaf, bud, plant, smoke, lighter or matches in PuffPrice's own art, patterns or photos. Stores' own logos are theirs and show as they are, nuEra's leaf included (Matthew, Dec 27). `tests/unit/brandRules.test.ts` fails on a served file of ours named or drawn that way. Flower is the jar it's sold in.

## Social and print
The flyers set the look: forest field, one big gold mark (the leaf on the Nov 10 flyers is retired), cream type, a QR code with its own `utm_campaign`. No product photos, no consumption.
