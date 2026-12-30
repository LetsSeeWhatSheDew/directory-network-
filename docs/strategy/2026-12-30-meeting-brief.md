# Meeting brief: Wednesday night, Dec 30, 2026

**One screen for walking in:** `2026-12-30-tonight-phone-page.md`. Everything below is the back-up.

## Car card: read this in the five minutes before you walk in (GPT-1, GPT-2's wary-owner read, Claude 1 decided)

1. Say: "PuffPrice compares the deals Central Illinois dispensaries post on their own sites, and shows a Puff Price
   with tax wherever we can read the store's menu."
2. The count: "As of [time], PuffPrice lists [X] deals at [Y] stores." Last read: 370 / 21 at 11:15 AM Wed (the status page adds up to 370 across 21 stores). Re-check first.
3. Two separate asks: "Would you like a free private report for one of your stores?" Then: "Separately, would you
   try a two-week staff tally, once your compliance contact OKs it?"
4. The tally starts only after their compliance contact approves it and any notice the state needs is handled.
5. For you, not to say: never boast about traffic. Taps aren't visits or sales. Never say "every store".
6. The $18 Peoria eighth is $22.50 with tax. If the live page still shows $22.77, the fix isn't live: don't demo that
   number.
7. End: "If I send the report, could we take 20 minutes on [date] to walk through it?"
8. If it's a brand: show coverage and the same brand, name and size on the menus we read (not maker SKU codes). Offer
   the $400 30-day pilot as the one-page offer in the talk prep defines it; agreement before any invoice.
9. If they ask how they'd pay: monthly invoice after the agreement is signed; ACH or business check through their
   vendor setup; your W-9 through that setup. (Ask your bank first.)
A calculated price is never a promised register total: "The counter always has the final word."

For tonight, Wednesday Dec 30. Built from rounds 8 to 17 (Dec 29 night): both GPTs, both Claudes and live walks of the site. Last updated Dec 30, 12:35 PM CT (since 11:25: TWO store plans now, $300 Market Watch for one store and $550 Market Intelligence for up to three, each with a 30-minute call every quarter (Matthew: "change it from three down to two"); the $150 plan is gone; since 10:55: the batch is LIVE (1492e67, 11:09 AM) and checked: $22.50, One stop $67.50, 21 of 26 menus at 11:23 AM (every store we may read); since 3:50: Claude 2's two menu fixes went live at 10:04 AM, this morning's read got 17 of 26 menus, the coverage table and every "15 of 26" line updated; since 3:45: GPT-2's last sweep, step order, card spot; since 2:58: all four sign-offs, the partner questions, the code-review fixes; since 2:42: the car card at the top, three steps before you leave, three more owner questions with answers, the pay answer reworded after GPT-2's banker read; since 2:15: how stores pay you; deals back to 270 / 21, the plan badge, the Monday email order, the new Find this product tool; since 2:05: tonight's menu read got no menus; since 1:47: the honest money number, the lawyer's term sheet, what to say about a coverage gap; since 1:23: the outreach calendar and walk-in script, the day-30 call, the store report's new "Same product near you" page and clearer price moves; earlier: tax math fix and what to say about it, report-link step, tally-kit messages, privacy fixes, the town-page cheapest block, one free report per owner, the live One stop check, the pre-mortem and tonight's coverage, GPT-2's ten script fixes). Owner-by-owner prospect list: `docs/strategy/2026-12-30-prospects-by-owner.md`. Term sheet for your lawyer (nobody pays until it's signed): `docs/strategy/2026-12-30-terms-for-lawyer.md`. Money plan: `docs/strategy/2026-12-30-path-to-3000.md` (plan on about $550 a month by June; $1,100 is a good result; $3,000 is the upside).
Full talk prep, objections and follow-up emails: `2026-12-29-store-and-brand-talks.md`.
Who the meeting is with isn't in the records I can see. This brief assumes a dispensary owner; if it's a brand, an investor or a partner, see that section below.

## Tax math corrected tonight (Dec 30, ~12:35 AM; waits with the batch for your "urgent")

Our totals charged sales tax and the county and city cannabis taxes on the shelf price **plus** the state cannabis tax. Illinois charges each tax on the **shelf price only**. Checked at the source on ilga.gov: the county and city cannabis tax rules (86 Ill. Adm. Code 424.105 and 425.105) leave the cannabis tax out of what they tax, the cannabis tax falls on the shopper (410 ILCS 705/65-10(a)), and the state sales tax rule (86 Ill. Adm. Code 130.435) leaves shopper-paid taxes out of the sales tax base. GPT-2 found the same thing on its own, and the Department of Revenue's own letter ST 26-0013-GIL (April 28, 2026) says it in one line: "Cannabis purchaser excise tax is not part of the seller's gross receipts subject to tax." The fix makes every total a little lower: an $18 Peoria eighth is **$22.50** (25% tax), not $22.77 (26.5%). If a store owner checks our math against their register, the corrected numbers are the ones that hold up; the old ones would have been 27 cents high.

Until "urgent", the live site still shows the old totals. The December Price Check keeps its published numbers with a dated correction line; January's uses the corrected math.

**What to say (GPT-1, round 14; all four agree):**
- *If an owner or bookkeeper asks "Is your tax math right?":* "We found an error in our earlier calculation: we were adding sales tax and the local cannabis taxes on top of the state cannabis tax, when each should be figured on the shelf price only. We've corrected it: an $18 Peoria eighth is $22.50 with tax, not $22.77."
- *Bring it up yourself, briefly, after the demo (not as the opener):* "One accuracy note: we caught an issue in our earlier tax math, checked it against the Illinois Department of Revenue's guidance, and corrected it. We kept a dated correction on the December Price Check instead of quietly changing the published numbers." It shows we check our own numbers.
- *If the live site still shows the old number:* "This screen doesn't have tonight's correction yet. The corrected total is $22.50, and the December Price Check keeps the original figure with a dated note." Don't present $22.77 as right.

## Before the meeting: three steps only you can do

**1. DONE: hi@puffprice.com works (checked Dec 30, 11:52 AM).** A message addressed only to hi@puffprice.com
(PuffPrice's Monday email, Dec 28, 8:01 AM) is in your Jacaranda Gmail inbox, forwarded by ImprovMX. Answer 9 below can send owners there.

**2. The report-link secret (found Dec 30, 12:15 AM).**

**Private report links don't work yet.** `STORE_LINK_SECRET` isn't set anywhere: not in Vercel's project variables (10 listed), not in Vercel's team-wide variables (6 listed), not in GitHub Actions secrets (3 listed); checked Dec 30 ~12:15 AM, names only. The code fails closed without it, so a store's private report link, a brand report link (/for-brands) and the Monday/monthly report jobs all refuse to open. The public sample report (puffprice.com/for-dispensaries/sample-report) still works: use that in the meeting either way.

To fix it (about 5 minutes, before Wednesday night; it's a secret, so it's yours to type):
1. In Terminal, run `openssl rand -base64 32` and copy the line it prints.
2. Vercel, project directory-network, Settings, Environment Variables, Add: name `STORE_LINK_SECRET`, paste the value, Production and Preview, Sensitive on, Save. Don't redeploy: step 3's deploy picks it up. (Only if you won't type "urgent" today: Deployments, the newest one, Redeploy.)
3. GitHub, the repo, Settings, Secrets and variables, Actions, New repository secret: `STORE_LINK_SECRET`, the same value.
4. After step 3's deploy, open puffprice.com/admin/store-links: it should list each store's link instead of saying links aren't set up. Open one on your phone.

**3. DONE Dec 30, 11:02 AM (you set the secret, then typed "urgent"; live 11:09 AM).** Was: type "urgent" in this chat, at least an hour before you leave. That opens the one-hour code window so
Claude can put the tested batch live (the corrected tax totals, Find this product, the plan and report wording) and
check it on puffprice.com. The deploy picks up the secret from step 2. Without "urgent", the live site shows the old,
higher totals ($22.77 for an $18 Peoria eighth).

**What Claude checks live in that hour, in this order (GPT-1 ranked them by what would embarrass you tonight):**
1. A private report link opens signed out. **This one you check yourself, on your own phone, before you walk in.**
2. An $18 Peoria eighth shows $22.50 on /cheapest/peoria and /puff-price.
3. The sample report's five pages, including "The stores you watch" and "Same product near you".
4. The store counter card: headline, small print, and that the code opens the store's own page.
5. The plans page: two plans, $300 (one store) and $550 (up to three stores), each with a 30-minute call every quarter, matching what you'll say.
6. The Monday email can be made from real data (the job runs with the secret set; Claude reads its file).
7. Find this product with a real search, ending at a store's own menu.
8. One stop near Peoria: the total and the gap to the next store.
GPT-1: don't spend the hour on lower-risk pages while these are unchecked.

## The one line

**Puff Price shows the dispensary deals posted across Central Illinois, with a tax-included Puff Price wherever we have a shelf price or a fixed-price deal to work it out from. Free for shoppers, and nobody can pay to rank.**
(Round 9, both GPTs: don't say "every deal with the real price": only 9 of the 88 deals in the public feed carry a total; the rest are percent-off deals with a calculator.)
For a store: "We list the deals we can check on your own site, link shoppers straight to your own menu, and count taps to your menu, directions and phone. Your first market report is free." (Round 13, GPT-2: don't promise perfect accuracy; taps are not sales.)

## The numbers (honest, Dec 29 night)

| | |
|---|---|
| Stores tracked, Central Illinois | 26 |
| Stores with deals | **21 at 2:19 AM Dec 30** (back after the nightly-job bug, which had dropped it to 12); read the homepage before you go |
| Live deals | **270 at 2:19 AM Dec 30** (94 at 11:40 PM Dec 29 from the same bug; the 1:50 AM read brought them back) |
| Stores whose menus we read (real shelf prices) | 21 of 26 at 11:23 AM: every store we're allowed to read. Claude 2's menu fix added Trinity on University, both Cloud 9s and Sunnyside. The other 5 we can't read under our rules (Ivy Hall's robots.txt, 3 Bloom stores behind Cloudflare, The Dispensary Champaign has no website) |
| Traffic, last counted Dec 13 | 52 browsers in 30 days, 24 Google clicks in 27 days, 1 alert subscriber |

**Check the homepage count before you go and say that number** (top of puffprice.com: "N deals · N stores with deals today"). Late Dec 29 a nightly job wrongly took about 180 deals off at 10 PM (it retired deals by age even though the menu reader had just re-confirmed them); the count fell from 276 / 21 to 94 / 12. That job is fixed, and the deals came back on the 1:50 AM read: 270 deals / 21 stores at 2:19 AM, 276 / 21 at 3:19 AM. Those are past counts, not tonight's: look right before the meeting and quote only what the homepage shows then.
**Lead with deals and stores. Don't lead with traffic.** All four of us agree: traffic is the weakest number (GPT-1 graded foot traffic 1/10, GPT-2 2/10). If asked, say it plainly: "It's early. We're proving it in Peoria and Springfield now, and we track taps to your menu, directions and phone." (GPT-1: don't promise we catch every tap; browsers can block counting.)

## If you only get one minute (GPT-1, round 13)

1. **Open (10 s):** "I'm local to Central Illinois, and PuffPrice helps shoppers find local deals and, wherever a menu shows a price, see what it comes to with tax before they go in, while giving dispensaries a private look at nearby prices and promotions." (GPT-2, round 14: not every deal has a price to total.)
2. **Show (25 s):** the town page for their store's town. Point at their listing and today's deals, and the link from a deal straight to their own menu. "When someone taps through to your menu, we record that in your private report. We count the tap, not a visit or a sale."
3. **Ask (15 s), two separate questions:** "Would you like a free private report for one of your stores?" Then: "Separately, would you be open to a two-week staff tally, once your compliance contact approves it? Your team's answers sit beside the taps PuffPrice counts, kept separate. We don't match individual customers." (GPT-2, round 14: so it isn't heard as proof of sales.) (Their count goes into their report under "Shopper referrals reported by your team": a separate staff count, not matched to our taps.)
4. **Leave behind (10 s):** puffprice.com/for-dispensaries. "Your listing is free. You get one free private market report, with no long-term commitment. Paid plans are there if the information proves useful." (GPT-2: so the free report doesn't sound like it repeats.)

**Don't**, in that minute: open every tool, walk through both plans, defend the traffic numbers, or try to close a subscription. Earn the next conversation.

## The 3-minute demo (GPT-1's path, adjusted)

**An hour before (round 13):** on your phone, open puffprice.com and note the deals / stores line. Then open puffprice.com/one-stop, pick Peoria, tap all three (eighth, 1g cart, 100mg gummies), note the total and how much less it is than the next store, and leave that tab open. Quote those numbers, not the ones in this brief.

**How to open (GPT-1, round 13):** "I'm local to Central Illinois, and PuffPrice helps shoppers find local deals and, where a store's menu gives us the price, see it with tax before they go in, while giving dispensaries a private look at how their prices and promotions compare nearby. I'd like to show you what we're seeing for your store." Don't open with the three prices; get to them in step 3.

**Before the demo (GPT-1, round 9):** ask which three nearby stores they watch most, and use those stores when you show prices and the report. Make it about their market, not a tour of Puff Price. Don't pitch the $150 / $300 / $550 plans in the first few minutes.

1. **Homepage (0:00-0:35).** "[the homepage's number] deals at [N] stores today, from the stores' own sites." Point at the line under it: *Free, no account · 21+ · Nobody pays to rank · You order and pay the store directly.*
2. **Pick Peoria (0:35-1:15).** The town page: today's deals, which stores are open, the "Share today's Peoria deals" button. The cheapest-eighth answer now says how many of the town's store menus it covers ("1 of 3 stores, not read: ..."). Once the batch is live, a "Cheapest eighth in Peoria" block sits right under it: the total with tax, the shelf price, every store tied at that total, and "Order on their menu" for each.
3. **The Puff Price (1:15-2:05).** Cheapest eighth near Peoria: **$22.50 with tax**, live since 11:09 AM Dec 30 (example: Graffiti Black Velvet Cookies at Aroma Hill Peoria, $18.00 on the shelf; Trinity on Glen and Trinity on University also show $22.50 eighths at 11:06-11:07 AM). Say "I'll show you today's shelf price and when we last read it" (GPT-2). "That $4.50 is the tax: the gap between the shelf tag and the total with tax." Read the number off the page, not this brief. (GPT-2: don't claim what nobody else shows.) The board also says how far apart the same size is near you, different brands.
   **One stop (new tonight, 30 s):** open puffprice.com/one-stop, tap 1g cart and 100mg gummies too. Near Peoria on Dec 29 the whole list was $68.94 at Aroma Hill with the old tax math; with the fix it's **$67.50** for the same shelf prices. Say: "The corrected example totals $67.50; here's today's total and difference on the phone." Don't quote a gap to the next store from this brief. Every line shown, and a "Take me there" button. For a store: "When a shopper picks your store and taps for directions, it shows in your private report. We count the tap, not a visit or a sale." (GPT-1's wording.) Prices change with every read, so say "tonight it was..." and let the page show today's. Say out loud that brands may differ and a menu listing isn't a promise it's in stock (GPT-2). Checked live at 11:12 AM Dec 30 with the fix: $67.50 at Aroma Hill ($22.50 + $35.28 + $9.72), $11.18 under Trinity on Glen; 8 of the 10 stores within 15 miles compared. Earlier, at 1:10 AM Dec 30: all three near Peoria = $68.94 at Aroma Hill ($22.77 + $36.23 + $9.94, old math), $11.79 under nuEra East Peoria; corrected = $22.50 + $35.28 + $9.72 = $67.50. If you open a store's menu from "Order on their menu", it lands on the store's menu page, not the product: search the product name there (two products can share a price, which is how a checker can land on the wrong one).
4. **For Dispensaries (2:05-3:00).** It now opens with "See how your prices compare locally. First report free." Open the public sample report (real public menu prices near Peoria, names hidden, example activity numbers), say how taps are counted, then ask whether the information would be useful to them. Show the Monday briefing, the staff-tally section and the two plans only if they ask what ongoing reporting looks like or costs (GPT-2: the demo shouldn't tour every feature or pitch plans early). Close with GPT-1's line:
   *If they ask what shoppers get:* open puffprice.com/puff-price (it now opens with the tool), type a shelf price from their own store, and show the Puff Price and how many store menus near them list one for less.
   *If they say "tax is higher than that":* it depends on the product. In Peoria an $18 eighth of flower in the 10% state tier (35% THC or under, as the menu lists it) is $22.50, 25% in combined taxes: 10% Illinois cannabis tax, 9% sales tax, 3% county and 3% city cannabis tax, each on the shelf price (none is charged on the cannabis tax). On the same $18 shelf price: $25.20 for a cart over 35% adjusted THC (40% combined), $22.50 for a cart at 35% or under (taxed like flower), and $24.30 for 100mg gummies (35% combined). The 25 / 35 / 40% are all the taxes added together, not the state cannabis tax alone. We sort by the THC each menu lists; we don't test products, so the tier follows the menu. (GPT-2: so a low-THC cart can't catch you out.) The page shows every line under "How it works". What their register charges is the real test: ask.
   > "We're not asking you to pay for placement. We're showing you what's happening in your local market and measuring when shoppers tap through to your own menu. We'd like to know whether that's useful to your business."

## New tonight: Find this product (20 seconds; only once the batch is live; GPT-1, Dec 30)

puffprice.com/find-product: search a brand or product, see the stores near you whose menus list the same menu-listed
product (brand, name and size), lowest Puff Price first, each with "Order on their menu". With nothing typed it opens on
the biggest price differences for the same product near the town. Until your "urgent", it isn't on the live site: don't
open it in the meeting before then.
- *To a store owner:* "We've also built Find this product. A shopper searches a brand or product and compares its listed
  price across nearby stores, tax included, with a link to each store's own menu. When they tap through to your menu,
  that shows in your private report."
- *To a brand:* "Shoppers can find the same menu-listed product across nearby dispensaries and compare what each store
  charges with tax. The same menu reads show your team where your products appear and how their shelf prices differ
  from store to store." Don't claim shopper use or sales impact yet: it's brand new.
- Say it plainly if asked: matches go by the menus' own product records, not the maker's codes, and the menu link opens
  the store's menu, not always the product's page.

## If they push back: six hard questions (GPT-1, round 13, all four agree)

Don't try to win every argument. Show you understand the risks. Don't force a subscription decision; earn the next conversation.

1. **"Are you actually going to send me customers, or are you selling me another report?"** "I can't promise customers or store visits. We measure when someone taps from PuffPrice to your menu, directions or phone, and with stores that want to, we put what customers tell their staff beside the taps we count, kept separate; we don't match individual customers." *Offer:* the two-week staff tally alongside their private tap report.
2. **"You're only reading 21 of 26 stores. How am I supposed to make pricing decisions with that?"** "That's a fair limitation. Your report names the nearby stores we track, which menus we could read and which we couldn't, so you can judge the coverage before deciding anything." (21 of 26 is all of Central Illinois, not the stores near them: know their town's line in the coverage table.) *Offer:* their free report, with the real competitor coverage visible before they think about paying.
3. **"Why would I pay $300 or $550 when you're already giving me a report for free?"** "The first report is a free one-time look at your market; the paid plans keep it coming. Market Watch, $300, is one store: the monthly report, a Monday briefing on up to five stores you choose, and a 30-minute call with us every quarter. Market Intelligence, $550, is all of that for up to three of your stores, plus one combined summary and one custom question a month." *Offer:* the sample report and its Monday briefing side by side; recommend only the plan that fits. **The free report is one per owner group, for one store they choose**, however many stores they run (nuEra's four stores = one free report; $550 covers three they choose). One question picks the plan: how many stores, and do they want their own question answered each month.
4. **"What's stopping a competitor from paying you to rank above me? Or me paying to rank first?"** "Nobody pays for position, including you. Deals are ranked by the same published rules whether or not a store buys a report." *Offer:* puffprice.com/how-we-rank.
5. **"Can you actually deliver the Monday briefings and monthly reports, or does this start strong and disappear?"** "Some of the reporting is done by hand today; I'm not pretending otherwise. History builds as we collect menu reads, and the plans spell out when each report, briefing and call arrives." *Offer:* show a real sample Monday briefing and say what has built up versus what is still building.
6. **"Your agreement isn't even signed yet. Why would I trust you with my money?"** "You shouldn't pay before the agreement is final and signed, and I'm not asking you to. We start with your free report. Any paid service starts only after its short service agreement is signed; no invoice comes before that." *Offer:* the free report, no paid commitment; come back when the agreement is ready.

Three more GPT-2 expects from a wary owner (Dec 30, ~2:58 AM; answers from the site's own rules, Claude 1):

7. **"How do I know you aren't showing a deal we stopped honoring?"** "We read deals off your own site several times a
   day, and every deal shows when we last saw it there. One we can't find again says 'check pending' after three days
   and comes down after seven, or as soon as we can check it after you tell us it's over. Your counter has the final word."
8. **"Who sees my report? Could another store get it?"** "It's a private link: you and whoever you share it with. Your
   PuffPrice page activity (views and taps) appears only in your report. Your public prices and deals can show up in other stores' reports,
   because they're public. Anyone holding the link can open it, so share it carefully."
9. **"What if you show something wrong? How fast do you fix it?"** "Send me the page on your site that shows the right
   thing, through the claim form or hi@puffprice.com. We check it and update it, usually within one business day."

**Before you leave, ask them:** "Which nearby stores do you actually watch, and what would you do differently if you knew what they were pricing and promoting every week?" Then listen. Don't fill the silence.

**A good night (GPT-1):** they name a real problem, take the free report, and agree to the two-week tally.

## Pre-mortem: why tonight could go badly, and the fix (GPT-1, round 16; Claude 1 agrees)

1. **The private report link doesn't work.** You promise the free report and the link errors. *Prevent:* make the one setting at the top of this brief, then open a test report link in a private window, logged out. *If it happens:* "I haven't got the private link set up right yet, and I don't want to hand you something that doesn't work. I'll send it once I've tested it."
2. **The tax correction shakes trust.** They see $22.77 where you say $22.50, and every number is in doubt. *Prevent:* get the batch live before the meeting ("urgent" in this chat), then check the $18 Peoria eighth on the phone. *If it happens:* "We caught an error in how we applied the taxes and corrected it; this screen doesn't have the update yet."
3. **Their competitors aren't in our coverage.** They ask about the three stores they watch and we don't read those menus. *Prevent:* know the coverage below before you sit down. *If it happens:* "You're right, we can't compare stores whose menus we can't read, and I won't pretend otherwise. Let's look at what we do have and decide if it's useful."
4. **A product tour instead of a business talk.** Five screens, two plans, and they never said what problem they have. *Prevent:* before the homepage, ask "How do you keep track of what nearby stores are pricing and promoting now?" and shape the demo to the answer. *If it happens:* "Let me stop walking you through features. What would actually help you make a pricing or promotion decision?"
5. **They like it but doubt it'll last.** Who writes the Monday briefing, what happens when you're busy, does anyone pay yet? *Prevent:* know what's by hand today and when each piece arrives; don't imply a team or customers that don't exist. *If it happens:* "I run PuffPrice myself beside my full-time work, so I'm honest about that. The plans say what I deliver and when, and I only commit to what I can keep up."

**Also:** the two-week tally can sound like asking them to do your research. Have the sheet ready, say it's one optional question at checkout, and don't start until their compliance contact says yes.

**The last two minutes (GPT-1):** "Based on what you've seen, would it make sense to set 20 minutes on [a specific date] to go through your free report together, compare it with what your team sees, and decide if there's something worth doing next?" Leave with a date, a time and a name on the calendar, not "send me something." A good meeting can end without a sale; a bad one ends with "interesting" and no next step.

**Coverage (live /cheapest, Dec 30, 11:12 AM, from the 11:08 AM read: 20 of our 26 store menus read; the table below is the 6:56 AM read, before the fix added Trinity on University, Cloud 9 East Peoria and Cloud 9 Springfield):**

| Town | Read | Not read this morning |
|---|---|---|
| Peoria | 2 of 5 (Aroma Hill, Trinity on Glen) | Bloom Wellness Peoria, Ivy Hall, Trinity on University |
| East Peoria | 2 of 3 (nuEra, NOXX) | Cloud 9 East Peoria |
| Pekin | 1 of 1 (nuEra) | - |
| Peoria Heights | 1 of 1 (Cookies) | - |
| Springfield | 5 of 6 (SHARE is back) | Cloud 9 Springfield |
| Normal | 2 of 4 | both Bloom Wellness Normal stores |
| Bloomington | 2 of 2 | - |
| Champaign | 1 of 3 | Sunnyside, The Dispensary |
| Urbana | 1 of 1 | - |

**Update, Dec 30, 10:55 AM:** your "urgent" in Claude 2's session put both menu fixes on main (e8f172c at 10:04 AM, CI
passed): the menu read now gets its own clock, and the daily job no longer stamps deals at unread stores "checked
today". A second push (fafebcc, 10:24 AM) keeps a dated copy of every page the readers load from a store's own site.
That needs `sql/migrations/2026-12-30-store-page-reads.sql` applied (Claude 2 wrote it; applying it is your step).
Until then each run logs one line and the readers work as before. This morning's 6:56 AM read ran on the old code and
still got 17 of 26 menus, so tonight's shelf prices are this morning's, not Tuesday's (the 1:50 AM read got none).
Homepage at 10:50 AM: 368 deals, 21 stores with deals today; re-check before you quote it. The next scheduled read is
the new clock's first test. GitHub has run the schedule late today: the 3:07 AM read started at 6:44 AM, and the
7:07 AM read hadn't started by 10:47.

Why the other 9 are missing: **4 are readable** (Trinity on University, Cloud 9 East Peoria, Cloud 9 Springfield,
Sunnyside). They sit last in line on GitHub's runner, and the menu time limit has been cutting them off. The new clock
is aimed at them. The workflow change d1999a5 adds the turn order, so the last stores get their turn. That push is
yours: this Mac's saved GitHub login is refused for workflow files, so it needs a login with "workflow" permission or
the edit made on github.com (UNVERIFIED). **5 we can't read under our rules:** Ivy Hall (its menu host says
"Disallow" in robots.txt and we honor it; getting it in is the store's call: a feed, or their menu host allowing us),
the three Bloom Wellness stores (Cloudflare blocks automated reading; we don't get around it), and The Dispensary
Champaign (no website). If the meeting is with Trinity: University reads fine from the Mac, so its report can be made;
only the scheduled run misses it.

## If they say "We already pay for data" (GPT-1, round 14; prices checked Dec 30 on each company's own site)

Don't argue that PuffPrice replaces them. It doesn't. Say what it adds.

- **Headset:** sales intelligence from the store's own POS, market benchmarks, competitor menu pricing. Basic Retailer is free; advanced features start at $250 a month (headset.io); competitor intelligence is an add-on.
- **BDSA:** market size, forecasts, category sales, leading brands; its Market Dashboard covers Illinois. $500 a month, less on longer plans (store.bdsa.com).
- **Hoodie Analytics:** competitor pricing, promotions, assortment. Price: quote only (not public).
- **Their POS (Dutchie, Treez, Flowhub)** already tells them what they sold, margins, inventory and customers.

**The one line:** "Your POS tells you what you sold. PuffPrice shows what the stores around you list on their online menus, with the time we read each, tax in for each store's town, side by side, and how many taps PuffPrice records on your menu, directions and phone links. We don't see anyone's sales."

**Their line, your answer:**
- "We have Headset." "Good, keep it. We're not replacing your sales data. We give you a local, tax-in view of nearby menus, plus the taps PuffPrice records on your store's links."
- "We have BDSA." "BDSA is the big picture: market size and forecasts. We're the street view: what the stores near you list on their online menus, with the time we read each."
- "We use Hoodie." "They're a real competitor on menu data. We're local and tax-in: we show what nearby stores list and count the taps from PuffPrice to your links. We can't promise visits or sales."
- "My POS gives me everything." "It tells you what you sold. We show what the stores near you list, and what shoppers see before they walk in."

**Never claim** we're more accurate, more complete or more powerful than Headset, BDSA or Hoodie. Some have far wider coverage, POS links and real sales data. Headset and Hoodie read competitor menus too; we're not the first.

## If they push on price (GPT-1, round 14; your prices stay)

- **"$550 for three stores? Headset is $250 and BDSA is $500."** "Those are broader market-intelligence products, and we're not replacing them. Our $550 plan is hands-on Central Illinois menu comparisons for up to three of your stores: Monday briefings, one combined summary, a custom question each month and a call every quarter."
- **"$300 for a report I could make myself."** "You could, by checking the menus yourself and organizing it. The $300 is for us collecting, comparing and organizing it every month and every Monday, plus a call each quarter; if doing it yourself works better, you probably don't need us."
- **One store: point them to Market Watch.** "Start with the free report. If the comparison is useful and you want it every month, with the Monday briefing and a call each quarter, Market Watch is $300 a month."

## If they ask "How do we pay you?" (GPT-1, Dec 30; checked by Claude 1)

"We invoice monthly. Your bookkeeper can pay by ACH or business check once vendor setup is done. I'll send my W-9
and any paperwork you need through your vendor setup, and there's no invoice until our service agreement is signed." No card checkout: card processors'
own rules make it unlikely without their written OK (Stripe's list names "Cannabis dispensaries and related businesses"). Before the first invoice, ask your bank one question in
writing (FinCEN's Dec 10, 2026 guidance says banks may serve businesses like yours). All of it, with the invoice and
the email to their bookkeeper: `docs/strategy/2026-12-30-getting-paid.md`.

## If it turns out to be a brand, an investor or a partner (GPT-1, round 14)

**A brand (grower, processor or its rep): 60 seconds.** Show them where their products appear and what stores charge, not shopper taps.
1. **Open:** "I'm local to Central Illinois. PuffPrice reads dispensaries' own online menus, so I can show a brand where its products appear, how the same product is priced store to store, and what's on sale."
2. **Show, on your phone, their brand report:** the first line ("N of the M store menus we read list [brand]") and the method line under it; then the same-product table (each store's shelf price before tax, lowest to highest); then "On sale now" (sale vs regular); then tap a store name: it opens that store's own menu. Say: "These are listed shelf prices before tax. It's what appeared online; we don't know stock or sales."
3. **Ask:** "We can run a 30-day pilot for your brand across the Central Illinois menus we can read: same-product comparisons (brand, name and size), regular and sale prices, and a second read 30 days later, for $400. Would you test that?" It doesn't measure stock, sell-through, store orders or market share. Scope and a short agreement are signed before any invoice.
4. **"You read 21 of 26 menus. How useful is that?"** "It's a real limit, and the report names every menu it included and every one it didn't. It's a documented Central Illinois sample, not the whole market."
   **"This doesn't tell me if stores have it or sell it."** "Right. It shows what's on their online menus, not stock or sales. The value is your online shelf, prices and promotions in one place."
5. **Don't tell a brand "we'll send you shoppers."** That's a store benefit; nothing shows the brand report moves sales.
- **Before you go (UNVERIFIED tonight):** no real brand report has been opened yet, only sample data. Open /admin/brands, pick their brand (or a big one), and open its private link on your phone. If it doesn't load, show the store sample report instead and offer the brand report after.
- GPT-1's advice: spend the most time on the same-product table. That's the moment it looks like something their sales team could use with a store.
- **The two decisions a brand makes with it (GPT-1, round 16):** (1) *where to look into retail pricing and promotions:* the same listed product at different shelf prices across stores, and which stores are running a sale on it; that hands their sales team specific store conversations. We don't know their MSRP, so never say a store is "undercutting" unless they give you the number. (2) *where their products don't show online:* readable menus that don't list a product (useful after a launch). That's a gap to look into, not proof the store doesn't carry it.
- **"How do you know it's the same product?"** "We match the listed brand, product name and size. We don't check maker SKU codes, and the report says so." **"Is this automated?"** "The menu reads and the report are built from our data automatically; some preparation and interpretation is still by hand."
- **Who to ask for:** a regional sales manager or key account manager first (they own store relationships), then trade or retail marketing (promotions), or the distributor's sales or category manager. Closing question: "Who on your team is responsible for how your products are shown and priced across local dispensaries?" You're showing what stores publicly list, not what they buy, stock or sell: say it that way.

**An investor:** lead with the honest number, **0 paying customers**: "We're pre-revenue. We've built a working Central Illinois deal and price tool that tracks 26 licensed stores and reads 21 of their menus as of today, and now we're testing whether stores and brands will pay for what it sees."
*If an investor asks about money:* "Store plans only. We plan on about $550 a month by June, and $1,100 would be a good result. $3,000 would mean about 8 of the roughly 19 owner groups in Central Illinois paying, so it's possible, not the plan. We'll re-forecast after the first five store reviews. The second line is brands on a monthly plan; we decide that in April, after the paid pilots." (GPT-1's forecast and GPT-2's skeptic check, round 16: `2026-12-30-path-to-3000.md`.) Don't present $3,000 or $4,000 as a forecast.
**A partner:** lead with **26 licensed stores tracked**: "We've built a free Central Illinois shopping tool where nobody pays to rank, and we're looking for partners who can bring more local shoppers and stores into it."

**A skeptical partner's four hardest questions (GPT-1, Dec 30 ~3:35 AM; it bets on a local business partner over an
investor: with no paying customers, what's on offer is more likely introductions or reach than money):**
1. *"How much of the market can you actually see?"* "We track 26 licensed stores in 9 towns. We read the store sites we
   can, several times a day; today that's 21 of the 26 menus for shelf prices. We show the gaps and each read
   time."
2. *"Is anybody using this?"* "In December, about 52 browsers in 30 days and one alert subscriber. No paying customers
   yet. We're still proving demand."
3. *"How does this become a business?"* "Stores can buy monthly reports at $300 for one store or $550 for up to three; the first report is
   free. Brands can try a $400 pilot. We plan on about $550 a month by June; $1,100 would be good, $3,000 is the
   upside. Those are targets, not booked revenue."
4. *"What makes it hard to copy, and can you deliver?"* "I built it myself over about six months, with AI help;
   hosting is the cost. What we're proving is steady local prices and deals from the stores' own sites. We haven't
   proven a lasting edge or repeat sales yet. Stripe and Square bar cannabis-related businesses in their terms, so we invoice by ACH or business check, with a
   lawyer's agreement before any invoice."

**Don't agree to tonight (GPT-1):** no equity, no exclusivity, no guaranteed results, no open-ended custom work on a
handshake. Take any concrete proposal home and review it first.

## Right after the meeting: the note (GPT-1, Dec 30; type it into this chat within an hour)

No polishing; exact words matter. Once it's typed here, we work from it without asking you anything else.

```
Who: [name] · [role] · [store or brand] · [owner group]
Free report: [yes/no/maybe] · Two-week tally: [yes/no/maybe] · Review date: [yes/no/maybe, date]
The three stores they watch: [1] · [2] · [3]
Biggest objection, their exact words: "[...]"
What they found useful: [their words, or "nothing"]
What I promised: [what] · [who delivers] · [by when]
Paid interest: [plan or price talked about, their reaction, or none]
Any number they used: [the number and what it was about, or none]
Next step: [what] · [who] · [date]
One thing I'd say differently: [...]
```

**Next-morning follow-ups (GPT-1, 3:55 AM; from your own email, never Pearl's):**
- *Yes to the free report:* "Hi [name], thanks for your time last night. I'll have the free report for [store] to
  you by [day]. What day and time works for a 20-minute walk-through after that?"
- *"Send me something":* "Hi [name], thanks for talking with me last night. Here's the sample report:
  puffprice.com/for-dispensaries/sample-report. After you've had a look, would a 20-minute walk-through help?"
- *No, or not now:* "Hi [name], thanks for being straight with me last night. I won't keep filling your inbox. Thanks
  again for your time." (GPT-2: don't guess their reason.)

**Next morning.** Yes: Claude checks the scope, their coverage and that report links work, and builds the report; the
GPTs check nothing was promised that we can't deliver; you send what was agreed, confirm compliance before any tally,
and put the review on the calendar. Maybe: Claude finds what's holding it up; the GPTs agree on the strongest honest
answer (price, trust, coverage or usefulness); you send only what was promised and set the follow-up date. No: Claude
records it with the reason and stops treating it as live; the GPTs check whether the objection shows a wider gap; you
thank them, stop unless invited back, and move to the next owner group. All four work from your words, never our
reading of the meeting.

## After they've read the free report

**The two questions that decide whether they'd pay (GPT-1, round 14).** GPT-1's re-grade as a skeptical owner after Dec 29 night: owner value 8/10, trust 8.5, clarity of what they'd pay for 9, likely to take the free report and tally 7. The biggest gap left isn't on the site: "I understand what the report tells me. I don't yet know whether it changes a business decision enough to justify $150." (Said when the entry plan was $150; it's $300 since Dec 30.) So:
1. In the follow-up talk on the free report, ask: "Looking at this report, is there anything you'd change about your own pricing, promotions or how you watch other stores? What, specifically?" Write the answer in the tracker's notes, word for word.
2. At the end of the first month, ask: "Would seeing this every month, with the Monday briefing and a call each quarter, be worth $300 to you?" Write down the actual answer, not whether they said the report looks good.
The tally shows something else: what customers tell staff, recorded apart from our taps (it doesn't prove visits or sales). Both matter; they prove different kinds of value.

**The 20-minute report review, minute by minute** (GPT-1, round 16, checked against what the report shows): `docs/strategy/2026-12-30-report-review.md`. **The money path all four agreed on** (nine owner groups is what $3,000 a month takes, and that's the upside: plan on about $550 by June; the real bottleneck is proof a report changes a decision; the weekly habit): `docs/strategy/2026-12-30-path-to-3000.md`. **Who to contact each week, Jan 4 to Feb 15, the first-contact email, the walk-in script and what never to leave on a counter:** `docs/strategy/2026-12-30-outreach-calendar.md`. **New in the store report (waits for the batch):** a "Same product near you" page: products on their menu that a nearby menu lists too, against the lowest nearby shelf price, biggest difference first (part of Market Watch, $300).

## Pulling shoppers in: the first 100 Peoria-area browsers (GPT-1, round 14)

Stretch targets, not a forecast: the last count was 52 browsers in 30 days (Dec 13). Count unique browsers, not clicks.

1. **Counter cards in the stores that say yes (starting target, the card test's: 15+ QR scans, 10+ browsers, 3+ store taps across three stores in 14 days; stop if under 3 browsers and no store taps with all three out the full time; `2026-12-30-counter-card-test.md`).** Ask three Peoria-area stores for their own 4x6 card (each has its own code to that store's page). Their compliance contact approves the final card (text and art), the address its code opens and the exact spot, which must be a public access area they confirm; print only that version, and put it out only after the notice period. $0 to $20. **The store has to tell the state first:** under 68 Ill. Adm. Code 1291.335 (in force since Aug 20, 2024) a dispensary gives the Department written notice of a third-party vendor at least three business days before it promotes or advertises in the store, and the card has to meet 410 ILCS 705/55-20. Ask for their compliance contact; don't hand over cards to put out the same day. Whether the staff tally question counts as promotion is UNVERIFIED: ask the same person. The general card (for coffee shops and break rooms) can't go within 1,000 feet of a school, playground, recreation center, child care center, public park or library, on public transit, or on public property (410 ILCS 705/55-20(b), checked on ilga.gov Dec 29); ask the business owner first.
2. **Your own people (target 25).** A personal note to about 25 adults you know locally: "I built a free local tool that compares what a shopping list costs after tax at nearby dispensaries. Try it with Peoria selected, and send it to a friend if you find it useful." Link: puffprice.com/one-stop. No strangers, no lists, nobody under 21.
3. **One local reporter (target 25).** Send the existing monthly price-check pitch (`docs/strategy/press/2026-12-27-price-check-pitch.md`) to one Peoria-area reporter, from your own mail. Say you own PuffPrice, say how many of the 26 menus we read that month (17 on Dec 30's morning read; re-check), and offer the method. Don't push for a friendly story.

**Don't:** post the Reddit draft in r/PeoriaIL without the moderators' OK; its rules bar self-promotion (GPT-1). GPT-1's last line: make the stores your distribution partners, not only the businesses you sell to.

## For you, not for the meeting: your five questions, answered honestly

**Round 17 re-grade (Dec 30, ~3:05 AM; GPT-1, blunt as asked; Claude 1's view in brackets):** foot traffic 1/10
(still about 52 browsers a month: better product, not more people); pulling people in 7 (was 4-5; the new tools give a
reason to come, use still unproven); relatable 8.5 (was 7); feels safe 8.5 (was 7-8; report links and phone alerts
still untested); shopper value 9 (was 7); owner value 9 (was 5) [Claude 1: 8 until one owner says a report changed a
decision]. These grade the product, not the business: zero paying stores. The two gaps: **shoppers, distribution**
(three stores showing their own counter card after the compliance notice; count QR scans, browsers and store taps
apart) and **stores, conversion** (set the report-link secret, then three full owner reviews: deliver, ask what
decision it changes, make the $300/$550 offer, write down the answer; a yes to a free report isn't a sale).
The counter-card test, step by step: `docs/strategy/2026-12-30-counter-card-test.md`. The Jan 12 decision page: `docs/strategy/2027-01-12-decision-page.md`. GPT-1's call, Claude 1 agrees: no new features until those two tests have results. Your half-and-half split
stands: the tool half's tools are already built through week 3, so that half goes to getting people to them.

**Round 17 sign-off (Dec 30, ~3:45 AM).** GPT-1 graded from the docs and tests (it can't see the screens): looks right
7, depth 8, easy to understand 8, phone 7, smooth 6, shoppers 7, stores 7, brands 5, monthly money 3. Its sign-off:
**not yet**, until the tested batch is live and checked on a real phone and the report-link secret is set and a link
tested while signed out; the bank and the lawyer come before the first invoice. Claude 1 agrees: everything the four of
us can do without you is done and tested; what's left is the three steps at the top of this brief. GPT-1: "The biggest
overall gap isn't another feature. It's proving that the live product creates enough value for someone to pay for it
repeatedly." 
**GPT-2** graded from the docs, three code modules and the live pages: looks right 8, depth 9, easy 8, phone 8, smooth 7,
shoppers 8, stores 7, brands 6, monthly money 5. Sign-off **not yet**, on conditions that need no new feature: fix the
live-page contradictions, check the corrected price on a real phone, test a private report link. Every live
contradiction it listed ($22.77 on the homepage, "exact product", 60/90-day history, "calls", same-day fixes, "by the
register", the free report's owner-group limit) is already fixed in the waiting batch; it goes live with your "urgent".
Its line: "PuffPrice is a real product, not just an attractive concept."
**Claude 2** (store menus): **yes**, after one wording fix, now made: the watch line says deals "listed on PuffPrice
this week", not "seen on the store's site" (a daily job can re-stamp a deal at a store we couldn't read for up to 48
hours). Its other find: the same re-stamp could show "Checked" today on a deal at an unread store whose last real
read was up to two days ago. Fixed on main Dec 30, 10:04 AM (e8f172c, your "urgent" in its session): the daily job no
longer moves the checked time. Deals it stamped before then keep that stamp until the store's next real read.
**Where that leaves round 17:** two yes (Claude 1, Claude 2), two "yes once it's live and checked" (GPT-1, GPT-2). Nobody
asked for another feature. The remaining steps are yours: "urgent" here, the report-link secret, then a look on your
phone.


*Round 8's scorecard (Dec 29, ~9:20 PM), kept for the record; round 17's grades near the top replace it.*

| His question | Where it stands | What changed tonight |
|---|---|---|
| Bringing in foot traffic? | Not proven yet (1-2/10). We count taps to menu, directions and phone; a tap shows intent, not a visit. | Proof plan below. |
| Pulling people into Puff Price? | 4-5/10: strong tools, little reach yet. | Share buttons: "Share today's [town] deals" on every town page, "Send this to a friend" on the homepage prices. |
| Relatable? | 7/10 ("I've got $40", the cast). | First-time visitors with no town now get "Where are you shopping today?" with their town's button, not a far-away pick. |
| Feels safe? | 7-8/10 (own-site sourcing, no paid rank, times on every deal). | A trust line under the homepage count: free, no account, 21+, nobody pays to rank, you buy at the store. |
| Do people understand the value? | 7/10 for shoppers, 5/10 for owners. | Price board says "Same size, up to $X apart" and how many store menus it covers; For Dispensaries says what the report counts ("taps, not store visits or sales"). |

## Proving it locally: the next 2 weeks (GPT-1, all agree)

1. **Per-store tap ledger** (mostly built): each store's private report already counts menu, directions, phone and site taps. Send each claimed store its report.
2. **3-5 store field test**: staff ask "Did you find us through Puff Price?" and tally asked vs yes each day. Compare with that store's taps. Imperfect, but far better than assuming every tap became a customer.
3. **Peoria + Springfield push**: share the town pages, then compare new and returning browsers, alert sign-ups and store taps over the two weeks. Two weeks gives a direction, not proof; say so.

**The ask to a store (GPT-1's words, round 9):** "Would you be willing to have your staff ask customers one quick question at checkout, 'Did you find us through Puff Price?', and tally the answers for two weeks? We'd put those totals beside your PuffPrice taps, kept separate." Ask it apart from the free report, and only after their compliance contact approves it and handles any notice the state needs (GPT-2, Dec 30).
Hand them the printed tally sheet: puffprice.com/for-dispensaries/tally (one letter page, 14 days, Asked / Yes). Don't explain attribution unless they ask. **If they say yes:** the six-step handout and the email to send it with are in `docs/strategy/2026-12-30-tally-kit.md` (GPT-1). Step 1 is their compliance contact (the state notice, above); they start after that.
**What a good night looks like (GPT-1):** not "I like the website" but an owner agreeing to the free report and the two-week tally.

## Calls that are yours (where we disagreed)

1. **Shopper tools vs proof: decided Dec 29, 10:25 PM.** Your words: "Split it evenly / Half on the store test, half on one new free tool a week." Plan: `docs/strategy/2026-12-30-two-week-plan.md`. Week 1's tool, "Is this a good price?" (puffprice.com/good-price), went live tonight. What the four of us said before you decided: you asked for tool-heavy at $0. Both GPTs, again in round 9: stop adding features; "the next question isn't whether PuffPrice can do more. It's whether real people use what you've already built" (GPT-2). Claude's view: keep tools small and local (share, town-first, coverage honesty, all built tonight), and put the next two weeks into the store field test.
2. **"Best Bud For Your Buck$"**: GPT-2 says it reads a bit novelty for a trusted tool. Claude keeps it: it's your brand, and the new trust line now carries the trust job. Your call.
3. **Menus session: pushed Dec 29 near midnight (927c2bf), then twice on Dec 30 on your "urgent" there** (e8f172c at 10:04 AM, the menu clock and no more false "checked today"; fafebcc at 10:24 AM, dated copies of every page read, which wait on the migration above). This morning's read got 17 of 26 menus, SHARE included; Aroma Hill's doubled 30%-off wasn't re-checked. The workflow file d1999a5 (your push; this computer's saved login is refused for it) still adds the turn order so the three Cresco stores (Cloud 9 x2, Sunnyside) and Trinity on University get a turn.

## Not checked

- Traffic since Dec 13 (behind the admin login).
- Whether SHARE's register charges the Southern View tax we now show (ask them).
- Whether any real phone has received a deal alert.
- Whether the staff tally question counts as promotion under 1291.335 (the store's compliance contact decides; your lawyer has the final word for us).
- Purchaser privacy (68 Ill. Adm. Code 1291.308, read Dec 30): stores can't keep a buyer's personal details from a sale without consent. The tally is tick marks only, so it should be clear; your lawyer confirms, and the tally never collects names, emails, receipts or loyalty IDs.
- The card and tally wording fixes from tonight's legal read are live (1492e67, Dec 30 11:09 AM).
- **Everything else tested tonight went live with it (1492e67, 11:09 AM Dec 30)** (one batch; the latest run, Dec 30 ~3 AM: 478 browser tests passed, 6 skipped): the tax math fix, /good-price's "We read 5 of the 10 store menus" with a button to the cheapest store's menu, "Read from the stores' own sites", "several times a day" (not "twice a day"), the plans-page fixes and "usually within one business day", the /alerts cleanup (no made-up savings calculator), and How We Rank's "Checked several times a day" / "we check the store's own site and fix the listing when the site shows a change", the privacy page made true (phone alerts, location rounded to about half a mile before it leaves the phone, who handles what, no Stripe), the Illinois laws page fact-checked against each statute (DUI, car container, home grow is a civil fine up to 5 plants, hemp, delivery, tax rows), "Cheapest eighth in Peoria" near the top of each town page with ties named, the homepage "Compare Puff Prices" opening the shopper's own town, the sale tag saying whose word it is ("Their menu says sale; it's the usual price"), claim and deal-submit thank-yous without "within 24 hours", deal badges saying "Checked" instead of "Verified", and the plans page saying the free report is one per owner. Until then the live site shows the old wording and the old totals. Type "urgent" in this chat and it goes live in about 10 minutes, then I check each page.
- What a real Peoria register charges on an $18 eighth ($22.50 if the corrected rule holds). One receipt settles it.
