// POST /api/push/subscribe {subscription, city}: turn on phone alerts for this browser.
// DELETE /api/push/subscribe {endpoint}: turn them off. No account, no email.
import { NextRequest, NextResponse } from "next/server";
import { cleanSub, cleanCity, saveSub, dropSub } from "@/lib/push";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const sub = cleanSub(body?.subscription);
  if (!sub) return NextResponse.json({ ok: false, error: "bad subscription" }, { status: 400 });
  const ok = await saveSub(sub, cleanCity(body?.city));
  return NextResponse.json({ ok }, { status: ok ? 200 : 503 });
}

export async function DELETE(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const endpoint = typeof body?.endpoint === "string" ? body.endpoint : "";
  if (!/^https:\/\//.test(endpoint)) return NextResponse.json({ ok: false }, { status: 400 });
  const ok = await dropSub(endpoint);
  return NextResponse.json({ ok }, { status: ok ? 200 : 503 });
}
