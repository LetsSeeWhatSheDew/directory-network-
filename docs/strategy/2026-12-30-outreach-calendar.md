# Outreach calendar, Jan 4 to Feb 15, 2027

Written Dec 30, 2026, ~1:40 AM CT. GPT-1 drafted it; Claude 1 checked the names against
`2026-12-30-prospects-by-owner.md` and added the coverage notes. Goal by Feb 15 (from
`2026-12-30-path-to-3000.md`): **8+ owner-group conversations, 5+ free reports reviewed with a
decision-maker, a specific plan and price offered in each review.** Count owner groups, not
storefronts. One free report per owner group, for one store they choose.

Time it assumes: 4 to 5 hours a week selling (calls, walk-ins, follow-ups), plus 1 to 2 hours
getting reports ready. **Rule: finish the conversations you have before starting new ones.** Ten
first contacts and no follow-up with the three who said yes is the way this fails.

## Week by week

| Week | Who | How | What goes out | Done when |
|---|---|---|---|---|
| Jan 4-10 | Aroma Hill, Trinity, nuEra | Walk-in, phone, a warm intro if you have one | The first-contact message below; the private report link once they agree to a 20-minute review, and only once `STORE_LINK_SECRET` is set and the link tested | 3 approaches, 2+ real conversations, reviews on the calendar |
| Jan 11-17 | Finish the first wave; Cloud 9 East Peoria, Ivy Hall | Walk-in, phone, email | Reports, the 20-minute reviews (`2026-12-30-report-review.md`), the tally sheet where their compliance contact says yes | First-wave reviews done, a plan and price offered in each |
| Jan 18-24 | Cookies (Project Equity), Bloom Wellness group | Warm intro, phone, email | Invitation to a free report; the link after they agree to review it | 2 more real conversations |
| Jan 25-31 | Maribis; second-wave follow-ups | Phone, email, meeting | Reports, reviews, plan offers | Running total: 6 conversations, 3 reviews |
| Feb 1-7 | Springfield: Ascend, SHARE, Shangri-La, High Profile | Warm intro first, then phone or email | First-contact messages, report invitations | 8 conversations, 4 reviews |
| Feb 8-14 | Anyone who needs a second talk | Scheduled calls, email | Remaining reports, plan offers, day-30 dates | 8+ conversations, 5+ reviews, a plan and price in each |
| Feb 15 | Matthew alone | Look at the tracker | | Keep going, change the offer, or change who we sell to |

## Coverage notes before each one (Claude 1)

**When their own menu is blocked (Bloom Wellness x3, NOXX, Ivy Hall), say this first (GPT-1, Dec 30, ~3:12 AM):**
1. "Before we start, I want to be upfront: we can read nearby dispensary menus, but your own menu currently blocks
   our reader. We respect that and don't get around Cloudflare or robots.txt, so your report won't show your own shelf
   prices, and in some cases your own deals either."
2. "It still shows nearby stores' prices and deals, which menus we could read, and activity on your own PuffPrice page.
   You get a useful picture of the market around your store, even though your own menu is missing."
3. "Your choice: ask your website or menu provider whether they can allow our reader or provide an approved feed of
   your own menu."
4. Never say "we track your prices" or "we can see what you're selling": neither is true until their menu is readable.

- **Bloom Wellness stores (Peoria, both Normal pages):** their own sites block our reader
  (Cloudflare; we don't get around it): no good read in 30 days on /status. Their report shows the
  market around them, not their own deals or shelf prices. Say so first, or the first thing they
  look for is missing.
- **NOXX East Peoria:** its deals get through on some runs and time out on others (/status, Dec 30
  ~2 AM: 33 deals live, last good read 21 hours before); its shelf prices aren't in (not among the 5
  menus read near East Peoria on /cheapest/east-peoria). Check /status the day before its review. The Bloom group
  is Bloom Wellness Peoria + Revolution Normal; Bloom Wellness Normal (our page ayr-wellness-normal)
  has a different license holder (Lincoln Dispensary, LLC): a separate prospect.
- **Ivy Hall:** its menu host disallows reading in robots.txt, so no shelf prices for Ivy Hall.
  Deals from its own site still count. Don't promise the same coverage.
- **Trinity, both Cloud 9s, Sunnyside:** readable, but cut by the menu reader's 11-minute limit until
  Claude 2's workflow change (d1999a5) is on main. Check /status before their review.
- **nuEra:** four stores; the $550 plan covers three they pick. Say it plainly.
- **Trinity:** one owner conversation, not two store sales.
- **Before every review:** open their private link in a second browser, and check which nearby
  stores were read in the last 36 hours (the report's last page lists them).

### What to say about a gap, before they notice it (GPT-2, round 16)

Say it before you show the coverage, never as a reply to "where's my store?". Show what's in, what's
missing and what the report can still tell them; never make it sound like their store is being marked down.

- **Their site blocks automated readers (Bloom Wellness stores; NOXX's menu):** "Your website's security
  system doesn't let our reader see its deals or menu, and we don't get around those protections."
  Offer: the stores around them and their prices, and "if you have another public menu or deals page
  that allows automated reading, send us the link and we'll check it." Never suggest they turn off
  their security.
- **Their menu provider says no to readers (Ivy Hall):** "We can read the deals on your website, but
  your menu provider doesn't allow automated reading, so your shelf prices aren't in yet." Offer: their
  deals still count, how nearby stores price, and "if you have another menu link that allows reading,
  we'll check that too."
- **Our reader runs out of time (Trinity on University, both Cloud 9s, Sunnyside, until the fix is
  live):** "We can read your menu, but sometimes our checks run out of time before reaching it, so some
  price updates are missed." Offer: the latest prices we did read, with their read times, and the
  nearby comparison; "we won't show a missed price as current." No date for the fix.

## First contact (email, or say it at a walk-in)

Subject: A free market report for [Store Name]

> Hi [Name],
>
> I'm Matthew. I'm local, and I run PuffPrice. We list the deals dispensaries post on their own
> websites and compare shelf prices from their online menus where we can read them. Our store
> reports show what's happening at nearby stores, and exactly which menus were included.
>
> I'd like to show you what we're seeing around [Store Name], and hear how you keep track of
> nearby stores today.
>
> Your first private market report is free: one location you choose (one per owner group). Would
> 20 minutes next week work to go through it together?
>
> Matthew

(GPT-1's draft; Claude 1 added the last question so the report comes with a meeting, GPT-1's own
main point: "Make every free report a scheduled conversation, not an email attachment that
disappears into someone's inbox." GPT-2's QA: deals and prices have different sources, so say
both; say one free report per owner group.) Sent from Matthew's own mail, when he chooses. GPT-2's
read: a direct business email isn't promotion in a store's public area, so 1291.335(b) isn't
triggered by sending it; the lawyer has the final word on 410 ILCS 705/55-20 and the linked pages.

## Walk-ins, when the person at the counter isn't the owner (GPT-1, round 16)

Most walk-ins. The goal is the right name and permission to follow up, nothing more.

1. **20 seconds:** "Hi, I'm Matthew. I'm local, and I run PuffPrice. We compare local dispensary prices
   and promotions, and give each store a private report on how it compares nearby. I'm looking for the
   person who handles pricing or store operations. Could you point me in the right direction?"
2. **The name:** "Who's the best person to talk to about pricing, promotions or competitor
   information? Would you be comfortable sharing their work email, or passing my information along?"
   If they hesitate: "No problem at all. I don't want to put you on the spot. Thanks for pointing me
   the right way." Get a name, a role and how they like to be reached. Never personal contact details.
3. **Leave nothing behind.** No flyers, counter cards or anything on a public counter. 68 Ill. Adm.
   Code 1291.335(b) needs the store's written notice to the state at least three business days before
   a third-party vendor promotes in its public access area, and a card handed to a manager isn't
   clearly exempt (GPT-1 corrected Claude 1 here). Default: ask permission to email. If a manager asks
   for a card, check with their compliance contact first.
4. **That afternoon** (from his own mail):

> Subject: Good meeting you today
>
> Hi [Name],
>
> Thanks for taking a moment to talk with me today. I run PuffPrice, a free Central Illinois deal and
> price comparison site for shoppers. We list deals from dispensaries' own websites and compare shelf
> prices from their online menus where we can read them.
>
> We also offer stores private reports on how their listed prices and promotions compare nearby;
> each owner group can start with one free report for one location. Would you be able to introduce
> me to whoever handles pricing or store operations?
>
> More about it: https://www.puffprice.com/for-dispensaries
>
> Matthew

(GPT-1's draft with GPT-2's fixes: "free for shoppers", since the store reports aren't free; the
two sources; one free report per owner group.)

## By phone (GPT-1, Dec 30 ~3:20 AM; Claude 1 tightened the voicemail and the email's ask)

1. **When someone answers:** "Hi, I'm Matthew. I'm local to Central Illinois and run PuffPrice. Could you point me to
   the person who handles pricing or marketing?"
2. **"Who is this? What is this?":** "I run PuffPrice, a free local site that compares dispensary prices and deals.
   I'm calling about a free report for one store you choose: nearby listed prices and deals, prices with tax where we
   can figure them, and taps on your PuffPrice page. Nobody pays to rank."
3. **Voicemail:** "Hi, this is Matthew. I run PuffPrice, a local deals site, and I'm calling about a free report for
   your store. You can reach me at [your phone]."
4. **The email after a voicemail.** Subject: *Following up: a free PuffPrice report*
   > Hi [Name],
   >
   > I left you a voicemail earlier. I'm local to Central Illinois and run PuffPrice. We offer one free report per
   > owner group, for a store you choose: it compares nearby stores' listed prices and deals, with tax where we can
   > figure it, and shows taps on your store's PuffPrice page.
   >
   > Would you like one? If so, we'd pick the store and a 20-minute time to walk through it together.
   >
   > Matthew

   No link in this email: the report link goes out only after they agree to the review and `STORE_LINK_SECRET` is set.
5. **"Just send me something.":** "Absolutely. What's the best email? I'll send a short note on what the free report
   includes, and we can pick the store and a 20-minute review from there."
6. **Never say** "we track your customers or sales." We count taps on your links; taps aren't customers, visits or
   sales.

## When the day job takes the week

Drop, in this order: new first contacts, then report polish (send it as is if the numbers are
checked), then the tracker notes (catch up Sunday). Never drop: a review already on the calendar,
or a follow-up you promised.

## Ready by Jan 4

- `STORE_LINK_SECRET` set in Vercel and GitHub Actions, and a private link opened in a second
  browser (Matthew's step; steps at the top of the meeting brief).
- The tested batch live (it fixes the tax math; the reports quote totals).
- Plan descriptions match `/for-dispensaries/plans`.
- The tally sheet, with "ask your compliance contact first".
- The tracker (`2026-12-29-talks-tracker.csv`) ready for real answers, who decides, and the next date.

## The shopper side, about 1 hour a week (GPT-1, round 16; Claude 1 checked what's built)

More local exposure may lead to more recorded taps on stores' links, which is what a store's report counts (we can't
promise every store gets taps). Three
moves for January, best first. No traffic forecast: 52 browsers in 30 days is too small a base.

1. **Counter cards at the first-wave stores** (30-45 min to arrange, $0-$20 to print). Ask Aroma Hill,
   Trinity and nuEra whether their compliance contact approves a store card: the contact approves the
   final print-ready card, the exact QR address and the spot (a public access area they confirm), and
   the store files written notice to the state naming PuffPrice (68 Ill. Adm. Code 1291.335(b), three
   business days before it goes up). Print only the approved card. Full steps: `2026-12-30-counter-card-test.md`. Print each from `puffprice.com/for-dispensaries/<store>/card` (live
   page; any store, Aroma Hill included) **after the batch ships** (the card wording from the legal
   read is in it). Counted already: each card's QR is tagged per store and a scan records `qr_scan`
   (`app/components/TrackListener.tsx`).
2. **Personal notes to people he knows** (20-30 min, $0): 8 to 10 individually written messages to
   adults 21+ he knows locally, with a link to One stop (`puffprice.com/one-stop`). One each, no mass
   message, no group posts. Matthew's own call and his own words.
3. **January Price Check to one Peoria reporter** (30-45 min): after the Jan 9 menu read and January's
   Price Check (`docs/strategy/press/2026-12-27-price-check-pitch.md`). Say he owns PuffPrice, how many
   menus it covers and the read date; offer the raw numbers. Not guaranteed to run.

**Reddit:** keep the draft; post only once the moderators say yes (one useful post, not repeats).
**No paid ads:** Google and Meta don't allow cannabis ads.
**Count:** QR scans (`qr_scan`, card-link opens once per browser session, per store), browsers from his notes and
from a story where the link is tagged; then menu, directions and phone taps on their own. A page view isn't a shopper and a tap isn't a store visit.
