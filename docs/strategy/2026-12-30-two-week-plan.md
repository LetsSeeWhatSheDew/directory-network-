# The next two weeks: half store test, half one free tool a week

**Matthew's call, Dec 29, 2026, 10:25 PM CT:** "Split it evenly / Half on the store test, half on one new free tool a week."
Runs Wed Dec 30, 2026 to Tue Jan 12, 2027. Fri Jan 1 is a holiday: no store asks that day.

The rule that ties the two halves together: **every new tool ends in a tap a store can see in its report**
(store page, menu, directions, phone) **or a share.** That way the tools feed the proof, not just the feature count.

---

> **Tax math corrected Dec 30, ~12:35 AM** (waits with the batch for Matthew's "urgent"): no tax is charged on the
> cannabis tax any more (86 Ill. Adm. Code 424.105, 425.105, 130.435). Totals below from Dec 29 used the old math and
> run about 1.5% (flower) to 4% (carts) of the shelf price high: the $18 Peoria eighth is $22.50, not $22.77.

## Half 1: the store test (3 to 5 stores, 14 days)

**The asks, two separate questions** (meeting brief, Dec 30): "Would you like a free private report for one of your
stores?" Then: "Would you be open to a two-week staff tally, once your compliance contact approves it?" Staff ask
"Did you find us through Puff Price?" at checkout and tally Asked / Yes; at the end we put their tally next to their
Puff Price taps, kept separate.

**What to hand them:** the printed sheet, puffprice.com/for-dispensaries/tally (one letter page, 14 days), and the six-step handout with its email: `docs/strategy/2026-12-30-tally-kit.md` (GPT-1, round 14).

**First, their compliance contact (round 14).** 68 Ill. Adm. Code 1291.335 (checked on ilga.gov Dec 29): a store gives the state written notice of a third-party vendor at least three business days before that vendor promotes in the store, and the ads must meet 410 ILCS 705/55-20. Whether the tally question counts is the store's call (UNVERIFIED); the counter card likely does. So Day 0 is the ask, and the 14 days start after their compliance contact says go (and any notice period has passed). The sheet stays behind the register, for staff.

**Which stores** (talk prep, section 1): owners you can reach, towns with nearby competition, stores that run a
lot of deals, and a menu we can read (a store we can't read gets a thin report).
- **SHARE (Springfield mail, Village of Southern View):** the talk prep's easy opener, the tax question ("Our
  records show you're in Southern View... is that what your register charges?"). Its menu reader fix is still
  waiting in the menus session, so its report shows deals only until that lands.
- **The store from tonight's meeting, if it's a store.**
- **1 to 3 more from Springfield or the Peoria area** whose menus were readable on the latest good menu read (the 1:50 AM run read none; check before choosing). Who owns which store, and who
  can say yes, is not in our records: UNVERIFIED, ask.
- **Peoria-area order to ask (GPT-1, round 14, from public license records and company sites; Claude didn't
  re-check each one, and a license holder isn't always the owner):** 1. **Aroma Hill** (a small Illinois license
  holder, readable menu: the best chance of a local yes). 2. **Trinity** (one local operator, two Peoria stores: ask
  for Trinity on Glen first). 3. **nuEra East Peoria** (describes itself as family-owned and independent; ask for one
  store, not the group). Reserve: **Cloud 9 East Peoria** (readable menu; ownership unclear). **Don't ask NOXX first**
  (a Michigan-based multi-state operator: likely needs corporate approval). Ivy Hall belongs to an Illinois chain
  (likely group compliance); Cookies Peoria Heights' license holder holds other Cookies licenses; GPT-1 says Beyond
  Hello Peoria now trades as Bloom Wellness Peoria (operator unclear). No public source says a store manager can
  approve a staff tally on their own: every store goes through its compliance contact.

**Day by day:**

| When | What | Who |
|---|---|---|
| Day 0 (the talk) | Offer the free report and say what's in it; send the private link only once `STORE_LINK_SECRET` is set and the link tested. Offer the tally separately; they check with their compliance contact first | Matthew |
| Start day (after their compliance OK, and 3 business days after any notice) | Start date written on the sheet | The store |
| Day 3 | Short check-in: "Is the sheet still by the register? Anything confusing?" | Matthew |
| Day 7 | Photo of the sheet so far; send the store its report again | Matthew; Claude pulls the report |
| Day 14 | Collect the sheet. Put Asked / Yes next to that store's taps for the same 14 days | Claude does the numbers, Matthew has the talk |
| After | Follow-up talk ending with the paid ask (talk prep section 3); log it in the talks tracker (section 5) | Matthew |

**What we count:** from the sheet, Asked and Yes per day. From PuffPrice, that store's taps over the same days:
menu, directions, phone, website, order taps and store-page views (the private report already counts these).

**How to read it (say it this way to the store):** a Yes is a customer who says they found the store through Puff
Price. A tap shows interest; it isn't a visit or a sale. Two weeks gives a direction, not proof.

**Report changes from the decision-value read (Dec 30, ~1:35 AM, tested with the batch; GPT-2 went section by section asking "what can an owner decide from this?"; all four agree the bottleneck is proof a report changes a decision):** price moves now lead page 2 and say whether the cheaper item is the same product as a week ago or a different one now cheapest; the coverage tile says the count includes their own store (tested with the batch). **Built next, "Same product near you"** (the one addition most likely to change a decision; a page of its own in the report, tested with the batch): for each product a store lists that a nearby store also lists (matched by the menus' own product id: same brand, name and size, as the brand report does; we don't check maker SKU codes), both shelf prices and Puff Prices, with read times and "a menu listing isn't stock". Facts only; we never say what to charge.

**Needs Matthew before the first report link goes out:** `STORE_LINK_SECRET` set in Vercel and GitHub Actions.
**Checked Dec 30 ~12:15 AM: it is not set** (Vercel project and team variables, GitHub Actions secrets; names only). Until it is, no private store or brand report link opens. Steps: the top of the meeting brief. The public sample report works without it.

---

**The January Price Check (for the reporter pitch, round 14):** after a full Saturday menu read (Jan 9, 2027 is the first in the window), add January to `lib/priceCheckArchive.ts` (the steps are at the top of that file; it's a code change, so it needs a code window), check /price-check shows it, then Matthew sends the pitch's new version (`docs/strategy/press/2026-12-27-price-check-pitch.md`, top section) to one Peoria reporter from his own mail.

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
**First live try (Dec 29, 11:15 PM; before the Dec 30 tax correction, so these totals are old and not to be quoted):** a $35 eighth in Peoria = $44.27; 5 of the 5 store menus we read near Peoria
list one for less, cheapest $22.77 at Aroma Hill Peoria, middle $28.45. A $9 pack of 100mg gummies: 4 of 5 list it for less.

**Watch:** Puff Price checks this week vs last on /admin. Note the hub card and menu link went live the same night,
so a rise mixes the two.

### Week 2's tool: "One stop" (built early, live Dec 29 night)

Matthew: "Build it now" (Dec 29, ~10:50 PM). Live at **puffprice.com/one-stop** (4f08b28, round 12 fixes acf31de).
Pick an eighth, a 1g cart, 100mg gummies or any mix, and your town. It shows the one store within 15 miles with the
lowest Puff Price for the whole list (each store's cheapest at each size, any brand, that store's town tax), each
line, "Take me there" (directions), the same list at up to 3 other stores ("$Y more"), how many stores near the
town it compares ("Comparing N of the M stores within 15 miles"), when each menu was read, and how many stores
didn't list everything. Linked first in the /puff-price "Or:" row, in the menu and the sitemap.
**Why this one:** it ends in a directions tap to one store (`directions_tap` from `one_stop`), which the store report
counts, so it feeds Half 1. Uses are counted as `puff_check` from `one_stop_<sizes>`.
**First live try (Dec 29, ~11:40 PM; before the Dec 30 tax correction, so these totals are old and not to be quoted):** eighth + 1g cart + 100mg gummies near Peoria = **$68.94 at
Aroma Hill Peoria** ($22.77 + $36.23 + $9.94), **$11.79 less** than the next store (nuEra East Peoria $80.73).
An eighth alone: Aroma Hill and Trinity on Glen tie at $22.77. (Corrected math on the same shelf prices: $67.50 for
the three, $22.50 for the eighth. Check the live page for today's comparison and gap.)
**Round 12 (all four said yes):** Claude 2 checked the totals come from one read per store, no store twice, all
24 directions links use a map point; tonight no town comes back empty or with one store (Champaign/Urbana: 2,
both nuEra). Applied: coverage line, read times, "brands differ", "a menu isn't a stock guarantee", "$Y more".
Kept "Puff Price" over GPT-2's "menu-listed total" (the name goes on every total).
**Week 2's freed time goes to the store test (decided Dec 29, 11:45 PM; Claude 1, with GPT-1's vote).** Your split stands: one free tool a week (week 1 /good-price, week 2 One stop), the other half on the store test. One stop landing early frees week 2's tool time, and GPT-1 voted to spend it on the store test, not a third tool: "The next week should make the store report more valuable, not make the website bigger." Built the same night: the report's **"Shopper referrals reported by your team"** section (`lib/storeTally.ts`): each tally period a store sends back, as a count ("your staff asked 212 customers; 6 said they found you through Puff Price"), never a rate, labeled as the staff's own numbers and kept apart from the taps we count. The public sample shows it with labeled example numbers. A tally gets typed into `STORE_TALLIES` from the store's sheet (no database table for a pilot of 3 to 5 stores). The one number for week 2: store-confirmed Puff Price referrals, shown with how many were asked.

### Ideas waiting for later weeks (not picked)

- Share one Puff Price (a single product's total as a link) — GPT-2.
- "Why we can't read this store's menu" on store cards — Claude 2.
- A Monday "what changed this week" list for shoppers: new, changed, ended deals.

---

## What is not decided here

- Which 3 to 5 stores (needs the meeting and his read on who will say yes).
- What comes after Jan 12: decided that morning from `docs/strategy/2027-01-12-decision-page.md` (fill in the
  numbers, pick which of three things happened; no new features by default).

### Week 3's tool, ready early: "Find this product" (built Dec 30, ~2:30 AM; ships with the waiting batch)

GPT-1 picked it when asked for the next free shopper tool (all four agreed): search a product you already buy and
see every store near you whose menu lists the same brand, name and size, lowest Puff Price first, each with
"Order on their menu". It is built on the same same-product matching as the store report's "Same product near you"
page and the brand report, so one piece of work serves shoppers, stores and brands. It doesn't change the split:
the store test still gets its half of the next two weeks; this is week 3's tool, done ahead. The number that says it
worked (GPT-1): 5 searches that end in a store tap or a share in 14 days, counted as `puff_check` from
`find_product_<size>` next to `order_tap` from the same place.

**Getting its first five real uses (GPT-1, Dec 30, ~2:55 AM; no ads, no Reddit or press until ~Jan 9):**
1. Town pages, under the cheapest-eighth answer: built ("Looking for a particular brand or product? ... Find this
   product →", counted as `puff_way` from `town-find`).
2. Homepage, under the price board: built ("Know the brand you want? Find the same product at nearby stores →",
   `puff_way` from `home-find`).
3. Price Check page, under the town table: built ("Looking for one particular product? Compare its listed price at
   nearby stores today →", `price-check-find`); the January pitch link brings readers there.
4. **Yours:** ask 5 to 8 adults you know (21+) by personal message: "I'm testing a free local product-price
   comparison. Search for something you already buy and tell me whether the results are useful." One by one, not a
   group blast.
5. Later, only with a store's compliance OK: a line on its counter card. Not before the cards are reprinted.
Count it as GPT-1 says: searches, store-menu taps and shares kept apart; opening the page isn't a use; leave out your
own tests (jot down when you try it yourself so those can be taken out). No store's name or logo in any
promotion without that store's OK.
