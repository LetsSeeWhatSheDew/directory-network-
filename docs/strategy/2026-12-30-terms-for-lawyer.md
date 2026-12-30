# Store service agreement: business terms for the lawyer (Dec 30, 2026)

For Matthew to hand his lawyer, so the agreement goes fast. **Business requirements, not legal
language or legal advice.** GPT-1 drafted it (round 16); Claude 1 checked it against the site and
the talk prep and made three corrections (marked); GPT-2 then read it as a store owner's lawyer would
and six fixes went in (round 16, ~2:10 AM). Nobody pays until this agreement is signed.
Advertising, mascot and privacy questions from Dec 27: `docs/brand/illustrator/2026-12-27-questions-for-a-lawyer.md`.

Dec 30, 12:30 PM: two plans now ($300 Market Watch, one store; $550 Market Intelligence, up to 3 stores), each with a 30-minute quarterly call (Matthew: 'change it from three down to two').

## 1. Store plans and prices

Month to month, invoiced, cancel any time with the notice the agreement sets.

| Plan | Price | What the store gets |
|---|---|---|
| Market Watch | $300/month | One store's private monthly market report, emailed in the first week as a link and a PDF: nearby stores' listed prices and deals, the store's own PuffPrice page counts (views; taps to open its online menu, get directions, phone the store or open its website), which are taps, not orders or visits, and the Google searches PuffPrice showed up for. Plus a Monday email briefing, a watchlist of up to five nearby stores it picks, same-product matches where the menus allow, 30 days of deal history now (60- and 90-day deal-history views as the history builds), and a 30-minute call each quarter |
| Market Intelligence | $550/month | For each of up to three of its own stores: its own report, Monday briefing and watchlist; plus one combined summary across them, one custom question answered a month, and a 30-minute call each quarter that covers all of them |

The agreement should set: billing dates, payment terms, the cancellation notice, when a cancellation
takes effect, and what happens to unpaid invoices. Words on the site: `lib/storePlans.ts`,
`/for-dispensaries/plans`.

The plans page also lists five features as "Coming to both plans" (changes at watched stores, whole menu priced,
what nearby stores list that you don't, nearby deals in the stores' own words, which days stores post deals). They
are not part of what a store buys today: the agreement should cover only the features in the table above, and say
that new features may be added at no extra cost without promising which or when.

## 2. The first report is free

One free first report per owner group, for one store it picks. It has no charge and no obligation,
doesn't start a subscription, and doesn't include monthly reports or briefings. It's built like a
Market Watch report (the plans page says so). A paid plan needs its own signed agreement.

## 3. Where the information comes from

- Each store's own public website and online menu, including the menu provider the store uses on its
  own site (Claude 1's correction: many store menus are hosted by a menu provider). Never Leafly,
  Weedmaps or other aggregators.
- We never get around CAPTCHAs, Cloudflare or other blocks, and we respect robots.txt. Only menus we
  can read are included, and each report names the stores and read times it used.
- Listed prices and the store's own promotional prices. Puff Prices (with tax) are **calculated** from
  the shelf price and the store's location tax rules; the register has the final word.
- A menu listing shows what's listed online, not stock, what a store bought, what sold, or sales.

## 4. What PuffPrice never does

Never takes money to change rankings. Never sells personal data. Never takes cannabis orders or money
for cannabis products: shoppers finish their purchase with the store. Never promises store visits,
sales or more revenue.

## 5. Private reports

Each report is meant for the store and the people it chooses to share it with. Anyone holding an active link can
open it: access isn't checked by identity. **What stays private:**
its report, its own page counts (views and taps) and its staff tally, never shared with another store.
**What doesn't:** its publicly listed prices and deals appear in other stores' reports as nearby
comparisons, as they do on the public site (GPT-2's fix: the old line read like a promise that even
public prices stay out of competitors' reports).
- **Links:** reports open through signed private links. Today a link can carry an expiry date, and
  there's no way to switch off one link early: changing the key switches off every link at once
  (`lib/storeLink.ts`). The agreement should say who may receive a link, what happens when one is
  forwarded, and access after cancelling; per-link expiry or shutoff would need building first. Don't
  promise an expiry period the code doesn't set. The agreement should say who may see a
report, whether the store may share it internally or with its advisers, whether it may be passed on
outside, how long reports and account details are kept, and what happens to access when the
agreement ends.

## 6. Who owns what

The store may download, print and use its reports internally. PuffPrice keeps its website, software,
templates, methods and its compilation of the public data. The lawyer sets the rights in each
store's report, the public-source information under it, and aggregated or non-identifying data
PuffPrice keeps using.

## 7. Accuracy and corrections

Reports show what store sites and menus showed at the stated read times. Prices change. Some menus
can't be read and are left out. Puff Prices are calculated; the register has the final word. Stores
can report a suspected error; PuffPrice aims to fix confirmed errors, usually within one business day.
The agreement should set reasonable limits and a correction process, without promising perfect
accuracy or that a source will always be readable.

## 8. Counter cards and the two-week staff tally

Both optional, and they may not be treated the same way: the card is third-party material in the
public area; the tally is a question staff ask, with the sheet kept behind the register. The store's
compliance contact approves each before it starts. Any covered third-party promotion in the public
area needs the store's written notice to the state first (68 Ill. Adm. Code 1291.335, three business
days ahead). Nothing starts until the store's steps are done. The tally records only how
many customers were asked and how many said yes to "Did you find us through Puff Price?": no names
or personal details. PuffPrice reports the staff's tally apart from its own counted taps; neither is
presented as visits or sales.

## 9. The brand pilot: a separate, short agreement

$400, one brand, 30 days, across the Central Illinois menus we can read: same-product comparisons by
listed brand, product name and size (we don't check maker SKU codes), store-by-store shelf prices before tax, sale listings, a second read about 30 days later,
and a review conversation. It doesn't measure stock, sell-through, store orders or market share. No
invoice before it's signed. Offer wording: `docs/strategy/2026-12-29-store-and-brand-talks.md`, section 4.

## 10. When paid service starts

No paid service and no invoice until both sides sign. The agreement should say when the first paid
period starts and what happens if a report or briefing can't be made because its source data isn't
available.

## Six questions for the lawyer

1. **Cancelling:** what notice is reasonable for month to month, and how do mid-month cancellations and
   unpaid invoices work?
2. **Report rights:** can the store use its reports internally while PuffPrice keeps its methods,
   templates and aggregated, non-identifying data?
3. **Privacy:** what do we owe on email addresses, alert sign-ups, analytics, private report links and
   store account details, given we never sell personal data?
4. **Accuracy and liability:** how do we describe calculated tax, partial menu coverage, changing
   prices, correction times and limits on responsibility for other sites' information?
5. **Advertising rules:** how should the agreement split responsibility for 1291.335 notices,
   counter-card approval, 410 ILCS 705/55-20 and the staff tally?
6. **The tally question (GPT-2):** does staff asking "Did you find us through Puff Price?" for an
   internal tally count as third-party promotion under 1291.335, when the sheet stays behind the
   register and nothing promotional is shown to customers?

GPT-1's advice: ask for the store agreement first, keep the brand pilot separate and simple, and
don't let a perfect agreement hold up a usable, reviewed first version.
