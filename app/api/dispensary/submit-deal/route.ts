// app/api/dispensary/submit-deal/route.ts
// Receives a deal a store posts from /dispensary/submit-deal and puts it in
// the review queue (deal_submissions). Nothing reaches the site until an
// admin approves it at /admin/submissions; approval publishes it with
// source='store_submitted' (lib/storeDeals.ts).
//
// Until Dec 2026 this route wrote straight into `deals` (inactive) with
// columns `deals` doesn't have, so every submission failed. It now writes
// only to the queue, with the public anon key (anon may insert, never read).
//
// Anti-abuse: honeypot field, cross-site refusal, body cap, per-client rate
// limit (salted in-memory hash; no IP is stored or logged), and the same
// deal from the same address is stored once per hour.

import { NextRequest, NextResponse } from "next/server";
import { rateLimited, clientKey, firstTimeWithin, forgetSeen } from "@/lib/rateLimit";
import { readJsonBody, crossSiteRequest, honeypotTripped } from "@/lib/validation";
import { fromDispensaryForm, insertDealSubmission } from "@/lib/storeDeals";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    if (crossSiteRequest(req.headers)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    // Caps: 5 submissions per client per hour.
    if (rateLimited(`submit-deal:${clientKey(req.headers)}`, 5, 60 * 60 * 1000)) {
      return NextResponse.json(
        { error: "Too many submissions. Please wait before trying again." },
        { status: 429 }
      );
    }

    const parsed = await readJsonBody(req);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status });
    const body = parsed.body;

    // Honeypot — if filled, silently accept and throw away
    if (honeypotTripped(body)) {
      return NextResponse.json({ ok: true });
    }

    const mapped = fromDispensaryForm(body);
    if (!mapped.ok) return NextResponse.json({ error: mapped.error }, { status: 400 });
    const row = mapped.row;

    const onceKey = `submit-deal:${row.submitter_email}:${row.dispensary_slug || row.dispensary_name_freetext}:${row.deal_title.toLowerCase()}`;
    if (!firstTimeWithin(onceKey, 60 * 60 * 1000)) return NextResponse.json({ ok: true });

    const res = await insertDealSubmission(row);
    if (!res.ok) {
      forgetSeen(onceKey);
      console.error("[submit-deal] queue insert failed:", res.status, res.detail);
      return NextResponse.json(
        { error: "Could not save your deal. Please try again, or email hi@puffprice.com." },
        { status: res.status === 0 ? 502 : 500 }
      );
    }

    // No IP and no submitter email in logs.
    console.log("[submit-deal] queued for review:", { slug: row.dispensary_slug, deal: row.deal_title });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[submit-deal] unexpected error:", e);
    return NextResponse.json(
      { error: "Unexpected error. Please try again." },
      { status: 500 }
    );
  }
}
