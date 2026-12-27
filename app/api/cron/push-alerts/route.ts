// GET /api/cron/push-alerts: the daily phone notification (web push), Dec 27, 2026.
// Runs 16:00 UTC (10 AM CT, stores open), vercel.json. For each town people
// picked, finds the same pick as the home page coupon (best everyday deal at an
// open store near that town) and sends one notification to each phone, at most
// once a Central-Time day, and only when the pick changed since that phone's
// last one (no repeat pings for the same deal). Real totals only: the Out-the-Door
// Price is named only when the deal posts a price.
//
// Auth: Authorization: Bearer ${CRON_SECRET}. ?dry=1 plans only (no sends, no writes).
// Needs VAPID_PRIVATE_KEY in Vercel; without it the run reports that and sends nothing.
import { NextRequest, NextResponse } from "next/server";
import webpush from "web-push";
import { checkCronAuth } from "@/lib/cronAuth";
import { brand } from "@/lib/brand";
import { getGoldHome, pickOpenFirst } from "@/lib/home/goldData";
import { cityCenter } from "@/lib/cityProfiles";
import { ctDate } from "@/lib/dealWatch";
import { otdFor, usd } from "@/lib/otd";
import { saveLabel, cleanDealTitle } from "@/lib/exhale";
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
  const data = await getGoldHome();

  const byCity = new Map<string, PushRow[]>();
  for (const r of due) {
    const k = r.city || "";
    byCity.set(k, [...(byCity.get(k) || []), r]);
  }

  const report: { city: string; deal: string | null; due: number; sent: number; same: number; failed: number }[] = [];
  for (const [city, subs] of byCity) {
    const c = city ? cityCenter(city) : null;
    const pick = pickOpenFirst(data.pool, city ? { city, lat: c?.lat ?? null, lng: c?.lng ?? null } : null, data.open);
    if (!pick) { report.push({ city, deal: null, due: subs.length, sent: 0, same: 0, failed: 0 }); continue; }
    const d = pick.deal as typeof data.pool[number];
    const dealId = String(d.deal_id);
    const fresh = subs.filter((r) => r.last_deal_id !== dealId);
    const title = cleanDealTitle(d.deal_title);
    const save = saveLabel(d as never);
    const o = otdFor({ ...d, deal_title: title });
    const store = d.name || "a store near you";
    const payload = JSON.stringify({
      title: `Today's best deal ${city ? `near ${city}` : "in Central Illinois"}`,
      body: `${save ? `${save} · ` : ""}${title} at ${store}${o ? ` · ${usd(o.total)} out the door` : ""}`.slice(0, 180),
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
    report.push({ city, deal: `${title} @ ${store}`, due: subs.length, sent: dry ? 0 : sent, same: subs.length - fresh.length, failed });
  }
  // One summary line in the Vercel logs (counts only, no addresses or keys).
  console.log(`[push-alerts] ok day=${day} key=${priv ? "set" : "missing"} subscribers=${rows.length} sent=${report.reduce((n, r) => n + r.sent, 0)} failed=${report.reduce((n, r) => n + r.failed, 0)}`);
  return NextResponse.json({ ok: true, dry, day, subscribers: rows.length, report });
}
