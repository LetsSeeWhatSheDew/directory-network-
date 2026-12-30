# Counter-card test: 14 days, 3 stores (shopper side)

Dec 30, 2026, ~3:10 AM CT. GPT-1's plan after its round 17 re-grade (foot traffic still 1/10); Claude 1 added
the facts marked below. This is the shopper half of the next two weeks: getting people to the tools already built.

**Stores:** Aroma Hill Peoria, Trinity on Glen, nuEra East Peoria (the same owner groups as the report outreach).
**Question it answers:** do store-specific QR cards bring people to PuffPrice and lead to taps on that store's links?

## Before you can start (Claude 1)

- Each store's own card (its QR code goes to its own PuffPrice page, so its scans count apart) prints from
  puffprice.com/for-dispensaries/<store>/card, e.g. /for-dispensaries/aroma-hill-peoria/card. No secret needed.
  Print it **after** the batch is live: the Dec 27 PDFs in `docs/sales-kit-2026-12-27/` have the older wording
  (and there's none for Aroma Hill); don't use them.
- The newer card wording is in the waiting batch, live after your "urgent". A store's own card now leads with that
  store (headline "This store's posted deals, on your phone"; under the code "Psst. Scan to see them."), because its
  code opens the store's own page, its deals first (GPT-2's compliance read, 3:50 AM: "posted" says it's what the
  store's site shows, and the old "Deals nearby in [town] are a tap away" advertised competitors on the store's own
  counter, the likeliest reason a GM says no); it was "Compare today's
  deals in [town]", which GPT-1, playing a GM, called the hardest sell. The general card keeps "Compare dispensary
  deals across Central Illinois" / "Psst. Scan to compare deals nearby." Small print on both: "We check dispensary
  deals on the stores' own websites; coverage varies by store." It's our own reading of
  410 ILCS 705/55-20 (GPT-2's check), not an approval: each store's compliance contact approves its card.

## Steps per store

| Day | What happens | Who |
|---|---|---|
| 1 | Ask the owner or manager; get their compliance contact's name | You |
| 2 | Send that contact the final print-ready card (all text and art), the exact address its QR code opens, and where you'd like it placed. Ask them to check it against 410 ILCS 705/55-20 (misleading or health claims, overconsumption, showing use, leaf or bud images, anything that could appeal to minors) and whether its placement rules apply. Get approval of the card and the spot before printing | You; they approve |
| Notice | The store gives the Department written notice naming PuffPrice as a third-party vendor at least 3 business days before the card goes up (68 Ill. Adm. Code 1291.335; it's required, not optional). Write down the date they sent it | The store |
| Placement | The store places the approved card only where its compliance contact confirms is a public access area (don't assume the register qualifies: the sales floor may be a restricted area). Its 14 days start that day | The store |
| Test day 7 | Check scans, browsers and taps; ask the manager if the card is still out | You |
| Test day 14 | Close the count and save each store's numbers | You |

**Ask for a proposal they can take to compliance, not for the card to go up (GPT-1, as Aroma Hill's GM: "maybe").**
Bring the exact card, a look at the page its code opens (their deals first), and one proposed spot. Their top three
worries and the honest answer to each:
1. *"Why send my customers to compare me with competitors?"* The code opens your own page, your deals first; nearby
   stores are a link. Nobody pays to rank. (Say it plainly; don't oversell it.)
2. *"What do I get?"* Your own page's scans and taps, counted apart, in your report. No promise of customers or sales.
3. *"Is this a compliance headache?"* Nothing goes up until your compliance contact approves the card and the spot,
   and the notice has been filed three business days ahead. No staff duties, no sales claims.

**What you say when asking (GPT-1):** "Would you be open to displaying your store's PuffPrice card for 14 days, after
your compliance contact approves it and handles the notice to the state? We'll report QR scans, browsers that opened your page and store taps
separately." (Say "scans" and "browsers"; never "customers" or "visits".)

## What to count (each store apart, then all three)

| Count | What it is |
|---|---|
| QR scans | Opens of that store's card link, counted once per browser session (`qr_scan` when a page loads with the card's link) |
| Browsers | Browsers that opened that store's PuffPrice page: not people, not store visits |
| Store taps | Taps to its menu, directions and phone |

Three separate numbers. Never call them customers, visits or sales.

**Starting target after 14 days, all three stores together (GPT-1's working numbers; not a benchmark, not proof of
customers):** 15+ QR scans, 10+ browsers, 3+ store taps.
- Scans but no browsers on the page: check where the QR code goes and the counting.
- Browsers but no taps: the page isn't producing store-link taps.
- Taps: measurable activity online, not proof of foot traffic.
- **Stop rule (GPT-1, Dec 30 ~4 AM):** if all three cards were out the full 14 days and the total is under 3 browsers
  with zero store taps, stop the card idea. GPT-1 also suggested a lower target (6 scans, 4 browsers, 1 tap) because
  the whole site drew about 52 browsers in 30 days; Claude 1 kept 15 / 10 / 3 as the "worth continuing" bar, because a
  card at a busy counter is in front of far more shoppers than search sends, so the site's count doesn't predict scans.
  Between the stop rule and the target: keep the cards out two more weeks and look at which store's card did best.

## The one rule

No card is printed or goes up before the store's compliance contact approves the final card and its spot, and the
written notice to the state has been given and its 3 business days have passed. No required warning line applies to
the card itself, as GPT-2 reads it (55-21's warnings are for product packaging); the compliance contact decides. You print the approved cards (about $0 to $20 in all).

## The one page they take to compliance (GPT-1, Dec 30 ~3:30 AM; Claude 1 fixed one overclaim)

Fill in the store and town, print it, hand it over with the card itself. Nothing goes up on the strength of this page:
the compliance contact's signature and the notice come first.

> **PuffPrice: proposed 14-day counter card test at [Store]**
>
> **Who we are:** PuffPrice is an independent local deals site. It isn't run by this store. Nobody pays us to rank.
> PuffPrice never takes orders or payments.
>
> **The card, word for word:**
> "This store's posted deals, on your phone" / "Psst. Scan to see them." /
> "PuffPrice is independent and isn't run by this store. We check dispensary deals on the stores' own websites;
> coverage varies by store. Confirm prices at the register. For adults 21 and over." /
> "Independent. Nobody pays us to rank. 21+."
>
> **Where the code goes:** puffprice.com/dispensary/[store], this store's own PuffPrice page.
>
> **Proposed spot:** ______________________________ (a public access area you confirm)
>
> **Test dates:** from ____ / ____ / ______ to ____ / ____ / ______ (14 days)
>
> **Notice:** the store files written notice with the Department naming PuffPrice as a third-party vendor
> (68 Ill. Adm. Code 1291.335) at least 3 business days before the card goes up.
>
> **What we count and share:** QR scans (once per browser session), browsers that opened the page, and taps on the
> store's links. We share totals only with the store: no names, no contact details, nothing that identifies a
> shopper. How the site handles visitors' data: puffprice.com/privacy.
>
> **Stopping it:** take the card down and let Matthew know. Nothing more is asked.
>
> **Compliance contact:** Printed name ____________________ Signature ____________________ Date __________
> Approved spot ______________________________ Notice filed on __________
