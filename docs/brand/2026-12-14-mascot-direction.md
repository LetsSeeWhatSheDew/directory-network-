# PuffPrice mascot direction: the 1950s Deal Guy (Dec 14, 2026)

Status: **adopted by Matthew Dec 14 (A + B + C together, plus spot icons across the site), on branch `claude/affectionate-ritchie-7rnggp`, not yet merged.** Gold Leaf is still the look; this extends it.

## Where it lives in the code
- Art: `public/brand/mascot/` (`deal-guy.webp`, `tip-gal.webp`, `icons/*.webp`: 22 icons with transparent backgrounds, cut from the round-1 sheet; leaf and matchbook left out).
- Component: `app/components/gold/Mascot.tsx` (`Spot`, `DealGuyPitch`, `DealGuySeal`, `TipGal`); styles at the end of `app/components/gold/gold.css`.
- A, the Pitchman: home hero, under the headline (`GoldHome.tsx`).
- B, the Stamp: the wink seal on every best-deal ticket (`HeroTicket` in `Kit.tsx`).
- C, the Flyer: Tip Gal on `/alerts` (band aside) and in the home alert card.
- Spots: `Band spot=` on city (pin), store (storefront), deal (coupon), directory (binoculars), how-we-rank (clipboard), about (thumb), savings (coins), tax calculator (tag), guides (compass); home trust lines (magnifier, clipboard, shield); coupon on the alerts card.
- Icons sit on cream only. On forest they go in a cream medallion.

## The idea
Matthew's long-running hunch: the PuffPrice mark (an unlit pre-roll with three gold rays) reminds him of a cheesy, grinning 1950s ad man giving a thumbs up. The rays are the "ting!" burst that clip artists drew off a thumb or a grin. The style is 1950s–60s newspaper ad clip art. It fits the "Best Bud For Your Buck$" voice: a corny, trustworthy salesman who found you the best price.

## Round 1 (ChatGPT, Dec 14): what we kept
Files in `docs/brand/mascot-refs/`.

| Keep | File | Use |
|---|---|---|
| **Deal Guy** (REAL #1): pompadour salesman, thumbs up, ting rays | `A-deal-guy.png` | Lead mascot |
| **Tip Gal** (REAL #5): cat-eye glasses, finger raised | `B-tip-gal.png` | Second character, for tips and "psst" moments |
| Icon style: price tag, down arrow, coins, coupon, seal, magnifier, thumb, point, palm, wink head, ting burst, ribbon | `C-icon-style.png` | Small spot illustrations across the site |

GPT's PuffPrice wordmark and the number badges were painted out of A and B. The raw round-1 sheets are kept for the record. Three of them are named for what's wrong with them.

## Round 1: what we dropped, and why
- **Cannabis leaf icon** (`round1-icons-a-HAS-LEAF`): 410 ILCS 705/55-20(a)(6) bars it, the same reason the leaf mark was retired.
- **Matchbooks** (`-b-HAS-MATCHES`): they imply lighting up. House rule: never lit, never smoking.
- **Bud and rolling papers** (`-c-HAS-BUD-PAPERS`): product and paraphernalia imagery. Not worth the risk for a deal site.
- **Carhop #10 and the young-looking Toon faces (#1, #3, #7)**: they read as teens or kids. "Appeals to minors" is the biggest ad-law risk for a cartoon mascot.
- **Toon set as a whole**: it wasn't actually exaggerated. Retry once (prompt 4), adult-coded, and decide.
- **GPT's redrawn logo**: not our mark. Use `public/puffprice-mark.svg`.

## Hard rules for every future generation
1. Black ink 1950s ad line art, cream `#F4F1E8` ground, gold `#D9AC4F` accent only, deep green `#1C3A22` allowed as a second ink.
2. Gold "ting" rays (3–5 strokes) are the signature. They tie the character to the mark.
3. No leaf, no bud, no smoke, no lighters or matches, no joint in hand (lit or unlit), no money in hand.
4. Adults only, visibly 30s+: lines, stubble, grown-up proportions.
5. No text, no logo, no number badges in the art. Type is added in code.

## Prompt pack (paste into ChatGPT, one message each, attach the named file)

### 1. Deal Guy character sheet (attach `A-deal-guy.png`)
```
The attached man is our mascot, "the Deal Guy." Keep him exactly: same face, pompadour, age (about 40), tweed suit, striped green-and-gold tie, same 1950s newspaper-ad ink style with fine hatching.

Make a character sheet on a cream #F4F1E8 background: 8 separate poses, evenly spaced in a 4×2 grid, each a clean cut-out with space around it.
1. Thumbs up at the viewer (the original pose)
2. Pointing to his left (our right) at something off-panel
3. Presenting with an open palm, "here it is"
4. A big wink with a finger-gun
5. Tipping an imaginary hat
6. Holding up a blank cream coupon card, smiling
7. Leaning in, hand cupped to mouth, sharing a secret
8. Arms crossed, confident smirk, "told you"

Every pose gets short gold #D9AC4F "ting" burst lines (3–5 strokes) near the hand or grin. Only gold, black ink and cream; deep green #1C3A22 is allowed as a second ink.
Do not add: any text, letters, numbers, logos or badges; cannabis leaves, buds, smoke, joints, matches or lighters; money in hand.
```

### 2. Tip Gal character sheet (attach `B-tip-gal.png`)
```
The attached woman is our second mascot, "the Tip Gal." Keep her exactly: same face, cat-eye glasses, pearl earrings, age (about 40), dark suit jacket, same 1950s newspaper-ad ink style.

Make a character sheet on a cream #F4F1E8 background: 6 separate poses in a 3×2 grid, each a clean cut-out with space around it.
1. Finger raised, "I've got a tip" (the original pose)
2. Wink, pointing to her right (our left)
3. Hand cupped beside her mouth, whispering
4. Holding up a blank cream coupon card
5. Tapping her glasses knowingly
6. Thumbs up with a satisfied smile

Same rules: gold #D9AC4F "ting" bursts on every pose; only gold, black ink, cream and deep green #1C3A22. No text, letters, numbers, logos or badges. No cannabis leaves, buds, smoke, joints, matches or lighters. No money in hand.
```

### 3. Icon set, cleaned (attach `C-icon-style.png`)
```
The attached strip shows the icon style I want: 1950s ad spot illustrations, black ink with hatching, gold #D9AC4F fill and ting bursts, cream #F4F1E8 background.

Make 24 icons in that exact style, in a 6×4 grid, each centered in its own cream square with even spacing. NO numbers, NO labels, NO logo, NO header.
Row 1: price tag with a $; down arrow; stack of coins; blank coupon ticket with a gold star; verified rosette with a check mark; magnifying glass
Row 2: clipboard checklist; shield with a check mark; a tilted UNLIT tapered paper cone (plain, no smoke, no ember, no leaf), with three gold rays at the wide end; four-point sparkle star; tear-off calendar page (blank); half sun with rays
Row 3: thumbs-up hand in a suit cuff; pointing hand; open presenting palm; winking 1950s man's head; standalone gold ting burst; blank ribbon banner
Row 4: corner flourish; horizontal divider with a small star; map with a location pin; binoculars; pocket compass; small storefront with a striped awning

Do not draw: cannabis leaves, buds, smoke, matches, lighters, rolling papers, or any text.
```

### 4. Toon retry, Deal Guy only (attach `A-deal-guy.png`), optional
```
Redraw the attached man as an extreme 1950s rubber-hose cartoon: head as big as his whole body, tiny body, huge over-the-top grin, popping eyes, motion lines. He must still clearly be a grown man of about 40: five o'clock shadow, laugh lines, receding hairline at the temples, adult suit and tie. Not childlike in any way.
Four poses on cream #F4F1E8 in a 2×2 grid: thumbs up, pointing, wink, holding a blank coupon card. Gold #D9AC4F ting bursts. No text, numbers, logos, leaves, smoke, joints, matches or lighters.
```

## Open before anything ships
- [ ] **Matthew picks**: Deal Guy alone, or Deal Guy + Tip Gal.
- [ ] **Legal read** of 410 ILCS 705/55-20 on cartoon or illustrated characters in cannabis advertising, and whether the website counts as advertising. Claude has not read the statute; this is UNVERIFIED.
- [ ] **Ownership**: purely AI-generated images are generally not copyrightable in the US (UNVERIFIED, from memory). Once the character is picked, have a human illustrator redraw him from the sheet, so PuffPrice owns him and he stops looking AI-made.
- [ ] **Placement plan** (Code lane, after the above): Deal Guy next to the #1 best deal and on alert signup; the gesture icons as spot art in `app/components/gold/Kit.tsx`. Not started.

## Dec 27, 2026: the cast, and where the 1950s look goes (Matthew)
Matthew: "it doesn't always have to be the one guy with a thumbs up... I want it to feel fun and fresh... I just don't want it to be cheesy or distasteful." He picked the top four uses and the small touches.

**Rule that keeps it from tipping into cheese: the art only appears where it has a job, and the deal data never wears it. One character per page.**

The cast (`CAST` in `app/components/gold/Mascot.tsx`; three new ones cut from his Dec 27 sheet, the sheet's numbers and painted wordmark covered):
| Character | File | Job | Where |
|---|---|---|---|
| Deal Guy (thumbs up) | `deal-guy.webp` | "found it" | home host rotation |
| Dot (wink + point) | `dot.webp` | "look here" | home host rotation; empty lists, store we can't read, 404 |
| The Emcee (presenting) | `emcee.webp` | "introducing" | home host rotation; `/out-the-door` band |
| Pops (two thumbs) | `pops.webp` | "checked it" | home host rotation; `/how-we-rank` band; store with no deal today |
| Tip Gal (finger up) | `tip-gal.webp` | tips and alerts | `/alerts`, home alert card |

The home host changes each day by the Central Illinois date (`hostOfDay`), same all day.

Uses:
- **Wink seal = trust stamp.** Only on a deal read on the store's own site today (`checkedToday` in Kit.tsx); same rule on the deal share image and the receipt stamp.
- **Coupon share images.** `/og/deal/[id]`: cream coupon with the Out-the-Door stub and, when checked today, the seal.
- **Empty states get a character** instead of a blank.
- **Masthead** on the shopper emails (`lib/emailMasthead.ts`) and the printed Market Report. The Monday store email stays plain: Matthew sends it by hand from his own address.
- Small touches: wink beside the footer's independence line; the seal flashes once on arrival (still for reduced motion); the priced-deal tax breakdown is a register receipt.

Never: starbursts everywhere, diners or carhops, a character on every card, retro jokes next to prices, a second character on a page, colours beyond ink, cream and gold in the art. The art is still AI drafts; an illustrator redraw of the whole cast in one line weight is the next real step.

### Dec 27, later: his cleaner sheets go in (Matthew: "Yes, do the new ones too")
- **Icons:** all 21 spot icons re-cut from his clean 6×4 sheet (same hand as the cast); only the edge-connected cream is cleared, so light fills stay. `sparkle` keeps the old drawing (not on the sheet). Left out from his sheets: matchbook, leaf, bud, rolling papers, the pre-roll cone icon (the mark covers it), and the soda-jerk character (paper hat reads "diner").
- **Tip Gal** is now the cat-eye woman (#5) from his character sheet.
- **Icon jobs:** binoculars while we find your location; sunrise on "new since yesterday"; magnifier on search with no results; shield on the alerts promise; ribbon on Deal of the Day; down-arrow on Price Watch and the price-drop email (not on deals: we don't track a deal getting cheaper, so we don't claim it); flourish corners on the printed Market Report; one star divider on the home page, above "Why trust it". On forest, icons sit in a small cream medallion (`.g-mini-medal`).
- **Instagram:** the "Today's biggest saving" post (`/og/social/saving`) is a cream coupon with today's host, the Out-the-Door stub and the seal; the caption adds "Out the door: …". Hosts as PNG for share images: `app/og/cast/`.
