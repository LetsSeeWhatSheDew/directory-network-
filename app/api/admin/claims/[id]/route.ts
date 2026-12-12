// app/api/admin/claims/[id]/route.ts — set a listing claim's status
// (pending → contacted → approved / rejected). Admin only. Sends nothing:
// Matthew contacts the store himself.
import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/adminAuth";
import { CLAIM_STATUSES } from "@/lib/claims";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  const { id } = await ctx.params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Bad id" }, { status: 400 });
  const { status } = (await req.json().catch(() => ({}))) as { status?: string };
  if (!status || !(CLAIM_STATUSES as readonly string[]).includes(status)) {
    return NextResponse.json({ error: `status must be one of: ${CLAIM_STATUSES.join(", ")}` }, { status: 400 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) return NextResponse.json({ error: "Server not configured" }, { status: 500 });

  const res = await fetch(`${url}/rest/v1/listing_claims?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify({ status }),
    cache: "no-store",
  });
  if (!res.ok) return NextResponse.json({ error: `update failed (${res.status})` }, { status: 502 });
  const rows = (await res.json().catch(() => [])) as unknown[];
  if (!Array.isArray(rows) || rows.length === 0) return NextResponse.json({ error: "Claim not found" }, { status: 404 });
  return NextResponse.json({ ok: true, status });
}
