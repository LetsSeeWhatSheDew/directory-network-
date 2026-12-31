// GET /api/cron/push-alerts: the daily phone notification (web push), Dec 27, 2026.
// Runs 16:00 UTC (10 AM CT in winter, 11 AM in summer: stores open), vercel.json.
// For each town people picked, it finds today's top pick with the homepage's own
// function and data (lib/home/topPick + lib/home/homeDeals, Dec 30: before that it
// picked on its own and could name a sold-out special) and sends one notification
// to each phone, at most once a Central-Time day, and only when the pick changed
// since that phone's last one (no repeat pings for the same deal). Money: the
// ticket's own figure and label (lib/bigMoney), or none; never one made from a percent.
//
// Auth: Authorization: Bearer ${CRON_SECRET}. ?dry=1 plans only (no sends, no writes).
// Needs VAPID_PRIVATE_KEY in Vercel; without it the run reports that and sends nothing.
import { NextRequest, NextResponse } from "next/server";
import webpush from "web-push";
import { checkCronAuth } from "@/lib/cronAuth";
import { brand } from "@/lib/brand";
import { getHomeDeals } from "@/lib/home/homeDeals";
import { pickTopDeal, alertText } from "@/lib/home/topPick";
import { cityCenter } from "@/lib/cityProfiles";
import { ctDate } from "@/lib/dealWatch";
import { cleanDealTitle } from "@/lib/exhale";
import { activeSubs, markSent, markFailed, type PushRow } from "@/lib/push";
import { VAPID_PUBLIC_KEY } from "@/lib/pushKeys";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const auth = checkCronAuth(req, "push-alerts");
  if (!auth.ok) return auth.response;
  const dry = req.nextUrl.searchParams.get("dry") === "1";
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!priv && !dry) {
    console.log("[push-alerts] VAPID_PRIVATE_KEY is not set; nothing sent");
    return NextResponse.json({ ok: false, error: "VAPID_PRIVATE_KEY is not set in Vercel; nothing sent" }, { status: 200 });
  }
  if (priv) webpush.setVapidDetails(`${brand.url}/about`, VAPID_PUBLIC_KEY, priv);

  const day = ctDate();
  const { rows, error } = await activeSubs();
  if (error) {
    console.log(`[push-alerts] subscriptions read failed: ${error}`);
    return NextResponse.json({ ok: false, error }, { status: 200 });
  }
  const due = rows.filter((r) => r.last_sent_on !== day);
  const data = await getHomeDeals();

  const byCity = new Map<string, PushRow[]>();
  for (const r of due) {
    const k = r.city || "";
    byCity.set(k, [...(byCity.get(k) || []), r]);
  }

  const report: { city: string; deal: string | null; money: string | null; due: number; sent: number; same: number; failed: number }[] = [];
  for (const [city, subs] of byCity) {
    const c = city ? cityCenter(city) : null;
    const pick = pickTopDeal(data, city ? { city, lat: c?.lat ?? null, lng: c?.lng ?? null } : null);
    if (!pick) { report.push({ city, deal: null, money: null, due: subs.length, sent: 0, same: 0, failed: 0 }); continue; }
    const d = pick.deal as typeof data.pool[number];
    const dealId = String(d.deal_id);
    const fresh = subs.filter((r) => r.last_deal_id !== dealId);
    const text = alertText(d, city || null, pick);
    const store = d.name || "a store near you";
    const payload = JSON.stringify({
      title: text.title,
      body: text.body,
      url: `/deal/${dealId}?utm_source=push&utm_medium=notification&utm_campaign=daily`,
      tag: `puffprice-${day}`,
    });
    let sent = 0, failed = 0;
    const okIds: string[] = [];
    if (!dry) {
      for (let i = 0; i < fresh.length; i += 10) {
        await Promise.all(fresh.slice(i, i + 10).map(async (r) => {
          try {
            await webpush.sendNotification({ endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } }, payload, { TTL: 6 * 3600, urgency: "normal" });
            okIds.push(r.id); sent++;
          } catch (e) {
            const code = (e as { statusCode?: number }).statusCode;
            failed++;
            await markFailed(r, code === 404 || code === 410);
          }
        }));
      }
      await markSent(okIds, day, dealId);
    }
    report.push({ city, deal: `${cleanDealTitle(d.deal_title)} @ ${store}`, money: text.money, due: subs.length, sent: dry ? 0 : sent, same: subs.length - fresh.length, failed });
  }
  // One summary line in the Vercel logs (counts only, no addresses or keys).
  console.log(`[push-alerts] ok day=${day} key=${priv ? "set" : "missing"} subscribers=${rows.length} sent=${report.reduce((n, r) => n + r.sent, 0)} failed=${report.reduce((n, r) => n + r.failed, 0)}`);
  return NextResponse.json({ ok: true, dry, day, subscribers: rows.length, report });
}
