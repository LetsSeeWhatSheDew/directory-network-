// app/api/admin/submissions/[id]/approve/route.ts — publish one reviewed
// store submission (deal_submissions → deals, source='store_submitted').
// Admin only. The row mapping lives in lib/storeDeals.ts.
import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { isAdmin } from "@/lib/adminAuth";
import { submissionToDeal, storeSiteProof } from "@/lib/storeDeals";

function supabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;
  return { url, key };
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await ctx.params;
  // The approver confirms they opened the store's page and it shows this deal.
  const sent = (await req.json().catch(() => ({}))) as { checkedStorePage?: unknown };
  if (sent.checkedStorePage !== true) {
    return NextResponse.json({ error: "Open the store's link first and tick that its own site shows this deal." }, { status: 422 });
  }
  const { url, key } = supabase();
  if (!url || !key) {
    return NextResponse.json({ error: "Server not configured" }, { status: 500 });
  }

  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
    Prefer: "return=representation",
  };

  // 1. Read the submission.
  const subRes = await fetch(
    `${url}/rest/v1/deal_submissions?select=*&id=eq.${encodeURIComponent(id)}`,
    { headers, cache: "no-store" }
  );
  if (!subRes.ok) {
    return NextResponse.json({ error: `fetch submission ${subRes.status}` }, { status: 500 });
  }
  const subs = (await subRes.json()) as Array<Record<string, unknown>>;
  if (subs.length === 0) {
    return NextResponse.json({ error: "Submission not found" }, { status: 404 });
  }
  const s = subs[0];
  if (s.approved || s.rejected_at) {
    return NextResponse.json({ error: "Submission already resolved" }, { status: 409 });
  }

  // 2. It must name a PuffPrice store (project_tag='green'); a free-text
  // store name can't be published until it's matched to a listing.
  const slug = typeof s.dispensary_slug === "string" ? s.dispensary_slug : "";
  if (!slug) {
    return NextResponse.json(
      { error: "This submission isn't linked to a listing (store typed in by hand). Reject it, or ask the store to resubmit choosing their store." },
      { status: 422 }
    );
  }
  const listingRes = await fetch(
    `${url}/rest/v1/master_listings?select=slug,website&project_tag=eq.green&slug=eq.${encodeURIComponent(slug)}&limit=1`,
    { headers, cache: "no-store" }
  );
  const listing = listingRes.ok ? ((await listingRes.json()) as Array<{ website?: string | null }>) : [];
  if (!Array.isArray(listing) || listing.length === 0) {
    return NextResponse.json({ error: `No PuffPrice listing with slug "${slug}".` }, { status: 422 });
  }
  // A posted deal shows only once the store's own website shows it (Matthew, Dec 29, 2026).
  const proof = storeSiteProof(typeof s.source_url === "string" ? s.source_url : null, [listing[0].website]);
  if (!proof.ok) {
    return NextResponse.json({ error: proof.why }, { status: 422 });
  }

  // Build the deals row: source='store_submitted', live now, project_tag='green'.
  const now = new Date().toISOString();
  const dealRow = submissionToDeal(s, new Date(now));

  // 3. Claim the submission first (only if still unresolved), so a double
  // click or two tabs can't publish the same deal twice.
  const subUrl = `${url}/rest/v1/deal_submissions?id=eq.${encodeURIComponent(id)}`;
  const claimRes = await fetch(`${subUrl}&approved=eq.false&rejected_at=is.null`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ approved: true, approved_at: now, approved_by: "admin", verified: true }),
  });
  const claimed = claimRes.ok ? ((await claimRes.json()) as unknown[]) : [];
  if (!Array.isArray(claimed) || claimed.length === 0) {
    return NextResponse.json({ error: claimRes.ok ? "Submission already resolved" : `claim ${claimRes.status}` }, { status: claimRes.ok ? 409 : 500 });
  }

  // 4. INSERT into deals. On failure, put the submission back in the queue.
  const dealRes = await fetch(`${url}/rest/v1/deals`, {
    method: "POST",
    headers,
    body: JSON.stringify(dealRow),
  });
  const inserted = dealRes.ok ? ((await dealRes.json()) as Array<{ id: string }>) : [];
  const newDealId = inserted[0]?.id;
  if (!newDealId) {
    const text = dealRes.ok ? "no id returned" : await dealRes.text();
    await fetch(subUrl, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ approved: false, approved_at: null, approved_by: null, verified: false }),
    }).catch(() => null);
    return NextResponse.json({ error: `deal insert ${dealRes.status}: ${text.slice(0, 300)}` }, { status: 500 });
  }

  // 5. Link the submission to the new deal.
  const patchRes = await fetch(subUrl, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ promoted_deal_id: newDealId }),
  });
  if (!patchRes.ok) {
    // Deal is live and the submission is marked approved; only the link is missing.
    console.error(`submission link failed: ${patchRes.status} ${(await patchRes.text()).slice(0, 200)}`);
  }

  revalidateTag("deals", "max");
  return NextResponse.json({ ok: true, deal_id: newDealId });
}
