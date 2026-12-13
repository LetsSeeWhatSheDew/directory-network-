# Brand calls: who to call and what to say (DRAFT, Dec 13, 2026)

Goal: find out in 2–3 calls whether a cannabis brand would pay for shelf-price data. Not a sale. Two questions.

## The data (menus read Dec 12–13)

Source: `scripts/brand-tally.mjs` (read-only), in the ops snapshot run on branch `claude/ecstatic-hopper-4xo0u1`, Dec 13. Each store's newest menu read, 17 Central IL stores, 3,201 menu items, 165 brands. "On sale" = the item is marked on sale on the store's own menu.

| Brand | Stores carrying it (of 17) | Menu items | On sale |
|---|---:|---:|---:|
| Rythm | 13 | 89 | 68 |
| Cresco | 12 | 211 | 133 |
| Ozone | 12 | 138 | 112 |
| 93 Boyz | 12 | 31 | 16 |
| High Supply | 11 | 86 | 49 |
| Good Green | 11 | 74 | 63 |
| Fernway | 11 | 62 | 6 |
| Good News | 11 | 59 | 30 |
| Simply Herb | 10 | 152 | 126 |
| Kanha | 10 | 106 | 37 |
| Daze Off | 10 | 101 | 39 |
| &Shine | 10 | 47 | 33 |
| Incredibles | 10 | 38 | 25 |
| Ogeez! | 9 | 67 | 10 |
| Savvy | 9 | 30 | 25 |
| Aeriz | 9 | 28 | 6 |
| (the) Essence | 9 | 25 | 23 |
| Lost Farm | 8 | 51 | 17 |
| Wana | 8 | 33 | 5 |
| Encore Edibles | 8 | 28 | 28 |
| Crops | 8 | 27 | 14 |
| Betty's Eddies | 8 | 23 | 10 |
| Wyld | 8 | 23 | 3 |
| Grön | 8 | 17 | 8 |
| Nature's Heritage | 8 | 12 | 11 |
| Botanist | 7 | 106 | 24 |
| Joos | 7 | 83 | 73 |
| Floracal | 7 | 52 | 29 |

Caveats: 17 of 26 stores (Bloom and a few others aren't read). Brand names are as each store's menu spells them. One day's read, not a trend.

## Who to call

Skip the big multistate companies first. Rythm and Good Green (likely GTI), Cresco / High Supply / Good News (Cresco Labs), Ozone / Simply Herb (likely Ascend), Savvy / Encore (likely Verano) have their own analytics teams and long buying cycles. Ownership is UNVERIFIED: look each up before calling.

Call Illinois craft or smaller brands, where one marketing or sales person can say "yes, I want that":

1. **93 Boyz.** 12 of 17 stores, about half its listings on sale.
2. **Daze Off.** 10 stores, 101 items.
3. **Aeriz.** 9 stores, almost never discounted (6 of 28).
4. **Ogeez!** 9 stores, rarely discounted (10 of 67).
5. Backups: Crops, Floracal, Grön, Joos (73 of 83 on sale).

Ownership and whether each is independent: UNVERIFIED. Check their site's About page or LinkedIn before calling. Find the wholesale or sales manager, not the general inbox.

## The script

**Open (15 seconds):**
> "Hi, I'm Matthew. I run PuffPrice, a free deal finder for Central Illinois. Every day it reads the menus of 17 dispensaries around Peoria, Springfield, Bloomington-Normal and Champaign. Your products came up in a lot of them, so I pulled what we see for [brand]. Can I ask you two quick questions? I'm not selling anything today."

**Give them their number first:**
> "Right now [brand] is on [X] of 17 store menus we read, [N] products, and [M] of those are marked on sale."

Pick the hook that fits:
- Lots on sale (Joos 73/83, Rythm 68/89): "Most of your listings are discounted right now. Do you know which stores and how deep?"
- Rarely on sale (Aeriz 6/28, Fernway 6/62): "You're almost never on sale here. Do you know what you're priced at next to the brands beside you?"
- Wide reach (93 Boyz, 12 stores): "You're in 12 of the 17 stores we read. Do you know what each one charges for the same product?"

**Question 1:**
> "How do you keep track of your shelf prices and promos across stores today?"

Let them talk. Write down the exact words. Listen for: a paid service (which one, what it costs), a rep who visits stores, "we don't," or "the stores set it, not our problem."

**Question 2:**
> "If you got a weekly email showing every Central Illinois store's price for each of your products, who's discounting you and how deep, next to your competitors on the same shelf, would that be worth paying for? What would it need to show?"

**If yes or maybe:**
> "Can I send you one free next week, built from your own products? Tell me if it's useful."

**If no:**
> "Fair. What would be useful? What do you wish you knew about the stores that sell you?"

This is the most valuable answer you'll get. Write it down word for word.

## What counts as an answer

- **Yes:** they ask for the free sample, name a price, or forward you to someone who buys. Worth building statewide.
- **"We already have this":** ask what they use and what it costs. That tells you the price ceiling and the competitor.
- **No:** two "no"s with no "what would be useful" answer means the brand data path is closed.

## Don't say

- Any traffic number. This call is about data, not audience.
- "Partner", "featured", "sponsored" or anything that sounds like buying rank. Nobody can buy rank.
- Anything that sounds like a consumption pitch.
