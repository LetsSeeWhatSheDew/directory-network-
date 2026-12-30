-- 2026-12-27 push_subscriptions: phone notifications from the site (web push).
-- Matthew, Dec 27: "Do this... just set it up" (in answer to "your sign-off on a
-- small new database table"). PuffPrice only; no personal data: a browser's push
-- address and keys, the town picked, and send bookkeeping. No email, no phone number.
-- Only the server (service key) reads or writes it: RLS on, no anon/auth policies.
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  city text,
  created_at timestamptz not null default now(),
  last_sent_on date,
  last_deal_id text,
  fail_count int not null default 0,
  is_active boolean not null default true
);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;
create index if not exists push_subscriptions_active_idx on public.push_subscriptions (is_active, city);
