// app/api/cron/scrape-deals/route.ts
// Vercel Cron handler — direct-source CIL deal scraper.
// Scheduled daily via vercel.json crons entry (Hobby plan limits cron
// to once per day).
//
// Auth: requires `Authorization: Bearer ${CRON_SECRET}` header.
//       Vercel Cron passes this header automatically when the env var
//       is set; manual curl calls must supply it.
//
// Call runCilScrape from lib/scraper/cil-deal-scraper.ts — the same
// module the CLI script uses. Returns a JSON summary.

import { NextRequest, NextResponse } from "next/server";
import { runCilScrape } from "@/lib/scraper/cil-deal-scraper";
import { runDailyVerificationSweep } from "@/lib/scraper/dailyVerification";
import { checkCronAuth } from "@/lib/cronAuth";
import { insertScraperRun, patchScraperRun, finishScraperRun } from "@/lib/scraper/runLog";
import { dispatchRenderedScrape } from "@/lib/githubDispatch";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
// Vercel default function timeout is 300s (5min). 26 listings × 2s ×
// up to 3 candidate paths ~= 160s worst-case. Well inside budget.
export const maxDuration = 300;

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  "https://hnbjufmtmrhexmdrfubw.supabase.co";
const SERVICE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;

async function handle(req: NextRequest): Promise<NextResponse> {
  const auth = checkCronAuth(req, "scrape-deals");
  if (!auth.ok) return auth.response;

  // Kick off the real-browser reader on GitHub too (its own schedule runs
  // hours late). No-op without GITHUB_DISPATCH_TOKEN. lib/githubDispatch.ts
  const rendered = await dispatchRenderedScrape();
  console.log("[scrape-deals] rendered reader dispatch:", rendered);

  if (!SERVICE_KEY) {
    return NextResponse.json(
      {
        skipped: true,
        reason: "Supabase service key not configured (SUPABASE_SERVICE_KEY or SUPABASE_SERVICE_ROLE_KEY)",
        ran_at: new Date().toISOString(),
      },
      { status: 200 }
    );
  }

  const startMs = Date.now();
  const runId = await insertScraperRun(SUPABASE_URL, SERVICE_KEY, "cron");
  try {
    const summary = await runCilScrape({
      supabaseUrl: SUPABASE_URL,
      serviceKey: SERVICE_KEY,
      mode: "live",
      apply: true,
      maxListings: 30,
    });

    // Post-scrape sweep: bump verified_at on active deals the scraper
    // didn't touch this run (within-48h trust tier) and deactivate ones
    // that have gone 7+ days without an independent verification. See
    // lib/scraper/dailyVerification.ts for the tier policy.
    if (runId) await finishScraperRun(SUPABASE_URL, SERVICE_KEY, runId, summary, startMs);

    const verification = await runDailyVerificationSweep({
      supabaseUrl: SUPABASE_URL,
      serviceKey: SERVICE_KEY,
    });

    console.log("[scrape-deals]", JSON.stringify({
      mode: summary.mode,
      listings_processed: summary.listings_processed,
      deals_inserted: summary.deals_inserted.length,
      deals_updated: summary.deals_updated.length,
      deals_aged: summary.deals_aged.length,
      deals_deduped: summary.deals_deduped.length,
      fetch_errors: summary.fetch_errors.length,
      rate_limited_hosts: summary.rate_limited_hosts,
      verification: {
        scanned: verification.scanned,
        // bumped is always 0 since Dec 30 (the sweep never moves verified_at);
        // trusted = deals at stores read in the last 48 h, kept active as they were.
        trusted: verification.trusted,
        held: verification.held,
        deactivated: verification.deactivated,
        skipped: verification.skipped ?? false,
        reason: verification.reason ?? null,
        errors: verification.errors.length,
      },
    }));
    return NextResponse.json({ ...summary, verification, rendered });
  } catch (err) {
    console.error("[scrape-deals] fatal", err);
    if (runId) {
      await patchScraperRun(SUPABASE_URL, SERVICE_KEY, runId, {
        status: "failed",
        finished_at: new Date().toISOString(),
        duration_ms: Date.now() - startMs,
        error_summary: String((err as Error).message).slice(0, 500),
      });
    }
    return NextResponse.json(
      { error: String((err as Error).message), ran_at: new Date().toISOString() },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  return handle(req);
}

export async function POST(req: NextRequest) {
  return handle(req);
}
