# Text alerts and the store-verified badge (Dec 27, 2026)

## Text alerts: not possible through normal texting services
- Twilio's own policy bars any message that markets or helps sell cannabis, even where it is legal, and that covers a deal alert. Carriers filter cannabis texts across the network, and a refused campaign can't be resubmitted. Sources: Twilio messaging policy (twilio.com/legal/messaging-policy), Twilio error 30940 (twilio.com/docs/api/errors/30940), and Telnyx's forbidden-use list (support.telnyx.com/en/articles/14286763).
- So "text me deals" would get the number shut off, sometimes without warning. **Recommendation: don't do SMS.**
- **The workable alternative is phone notifications (web push).** No carrier is involved and it's free. It works on Android, and on iPhone (iOS 16.4+) once PuffPrice is added to the home screen; the site already has an app manifest. Building it needs a push key pair, stored as a secret in Vercel by Matthew, plus a small table of subscriptions (a database change, so it needs Matthew's sign-off). **Built Dec 27 (Matthew: "Do this... just set it up"):** `public/push-sw.js`, `app/alerts/PushToggle.tsx` ("Ping my phone" on /alerts), `app/api/push/subscribe`, `lib/push.ts`, daily send `app/api/cron/push-alerts` at 16:00 UTC (10 AM CT): the home-page pick for each town, once a day at most, only when the pick changed. Table: `sql/migrations/2026-12-27-push-subscriptions.sql`. Public key in `lib/pushKeys.ts`; private key only in Vercel `VAPID_PRIVATE_KEY` (Matthew's copy `~/.config/puffprice/vapid-private.txt`).

## Store-verified badge: built (no database change)
- A store already claims its listing at /claim, and Matthew sets each claim's status in /admin/claims.
- When a claim is **approved**, the store page shows "Store-verified. <Store> confirmed this listing is theirs. It doesn't change the ranking." (`isStoreVerified` in lib/claims.ts). It's cached for an hour, and a failed read shows no badge.
- So **approving a claim now shows a public badge.** Only approve stores you've actually confirmed.

**Set up Dec 27 evening:** push_subscriptions table applied in Supabase (SQL editor; read back: 10 columns, RLS on, anon can't read, 0 rows). VAPID_PRIVATE_KEY saved in Vercel (Secret, Production) by Matthew.
