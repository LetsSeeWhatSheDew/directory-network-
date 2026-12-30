# The next two weeks: half store test, half one free tool a week

**Matthew's call, Dec 29, 2026, 10:25 PM CT:** "Split it evenly / Half on the store test, half on one new free tool a week."
Runs Wed Dec 30, 2026 to Tue Jan 12, 2027. Fri Jan 1 is a holiday: no store asks that day.

The rule that ties the two halves together: **every new tool ends in a tap a store can see in its report**
(store page, menu, directions, phone) **or a share.** That way the tools feed the proof, not just the feature count.

---

## Half 1: the store test (3 to 5 stores, 14 days)

**The ask** (GPT-1's words, in the meeting brief): staff ask "Did you find us through Puff Price?" at checkout
and tally Asked / Yes for two weeks. The store gets its free report now; at the end we put their tally next to
their Puff Price taps.

**What to hand them:** the printed sheet, puffprice.com/for-dispensaries/tally (one letter page, 14 days).

**Which stores** (talk prep, section 1): owners you can reach, towns with nearby competition, stores that run a
lot of deals, and a menu we can read (a store we can't read gets a thin report).
- **SHARE (Springfield mail, Village of Southern View):** the talk prep's easy opener, the tax question ("Our
  records show you're in Southern View... is that what your register charges?"). Its menu reader fix is still
  waiting in the menus session, so its report shows deals only until that lands.
- **The store from tomorrow's meeting, if it's a store.**
- **1 to 3 more from Springfield or the Peoria area** whose menus we read today. Who owns which store, and who
  can say yes, is not in our records: UNVERIFIED, ask.

**Day by day:**

| When | What | Who |
|---|---|---|
| Day 0 (the talk) | Free report link, the tally sheet, start date written on it | Matthew |
| Day 3 | Short check-in: "Is the sheet still by the register? Anything confusing?" | Matthew |
| Day 7 | Photo of the sheet so far; send the store its report again | Matthew; Claude pulls the report |
| Day 14 | Collect the sheet. Put Asked / Yes next to that store's taps for the same 14 days | Claude does the numbers, Matthew has the talk |
| After | Follow-up talk ending with the paid ask (talk prep section 3); log it in the talks tracker (section 5) | Matthew |

**What we count:** from the sheet, Asked and Yes per day. From PuffPrice, that store's taps over the same days:
menu, directions, phone, website, order taps and store-page views (the private report already counts these).

**How to read it (say it this way to the store):** a Yes is a customer who says they found the store through Puff
Price. A tap is someone who showed intent; it isn't a visit. Two weeks gives a direction, not proof.

**Needs Matthew before the first report link goes out:** `STORE_LINK_SECRET` set in Vercel and GitHub Actions
(UNVERIFIED that it is; without it the private report links don't work). The public sample report works without it.

---

## Half 2: one new free tool a week

### Week 1 (live Dec 29, 2026): "Is this a good price?" (/good-price)

Type the shelf price of an eighth, a 1g cart or 100mg of gummies. It adds that town's tax and says how many store
menus near you list one for less today, names the cheapest store (link to its page) and the middle price.
The typed price stays on the phone; each use counts as a Puff Price check (`puff_check`, from
`good_price_<size>`), so it shows in the /admin weekly number.
Linked from the Puff Price hub (4th way), the menu, and the tax calculator page.
The total wears the Puff Price tag. Carts get the 25% tax with no "over 35%?" box (Matthew: "35%+/- is a HUGE leap"); a cart
labeled 35% or under is sent to the shelf-price calculator.
**First live try (Dec 29, 11:15 PM, real prices):** a $35 eighth in Peoria = $44.27; 5 of the 5 store menus we read near Peoria
list one for less, cheapest $22.77 at Aroma Hill Peoria, middle $28.45. A $9 pack of 100mg gummies: 4 of 5 list it for less.

**Watch:** Puff Price checks this week vs last on /admin. Note the hub card and menu link went live the same night,
so a rise mixes the two.

### Week 2 (target Wed Jan 6): "One stop"

Pick what you want (say an eighth and a pack of gummies). It finds the one store near you with the lowest Puff
Price for the whole list, tax in, with a Get directions button.
**Why this one:** it ends in a directions tap to one store, which is exactly what the store report counts, so it
feeds Half 1. It uses the same menu reads as week 1 (eighth, 1g cart, 100mg gummies), so nothing new to read.
**Limits to say on the page:** only the sizes we read; a store we can't read isn't in it; different brands.
**Code window:** building it needs his typed "urgent" in that session, or the Friday 4-6 PM window (Jan 8 is after
the target; Jan 1 is a holiday).

### Ideas waiting for later weeks (not picked)

- Share one Puff Price (a single product's total as a link) — GPT-2.
- "Why we can't read this store's menu" on store cards — Claude 2.
- A Monday "what changed this week" list for shoppers: new, changed, ended deals.

---

## What is not decided here

- Which 3 to 5 stores (needs the meeting and his read on who will say yes).
- Whether "One stop" is still the right week-2 tool after week 1's numbers; switch if week 1 shows nobody uses tools.
