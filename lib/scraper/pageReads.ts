// lib/scraper/pageReads.ts
// =============================================================================
// Keep a dated copy of everything the readers load from a store's own site.
//
// Why (Matthew, Dec 30, 2026): "shouldnt we be saving EVERYTHING, so we have
// all of the information somoeone might want?" Until now the deal readers kept
// a percent and a name, and the menu reader kept three product types (an
// eighth, a 1g cart, 100mg gummies). Everything else the store published was
// read and thrown away.
//
// What this keeps: every page and data response the reader's own browser page
// (or the static fetch) loaded for a store: the HTML of its deals page, and the
// JSON its online menu loaded. One gzip copy per distinct content goes to the
// private Storage bucket `page-reads`, and one row per read goes to
// `store_page_reads` (url, when, status, size, sha256, where the copy is). When
// a page is the same as its last saved copy, the row points at that copy and
// nothing is uploaded again.
//
// Pulling products, prices and the store's own wording out of these copies is
// the next step. It can run over every copy kept from today on.
//
// Same rules as the readers: only what the reader already loaded from the
// store's own site (robots-checked, bot checks skipped upstream). Trackers,
// images, fonts, scripts and stylesheets are not kept.
//
// Needs sql/migrations/2026-12-30-store-page-reads.sql (written, NOT applied;
// Matthew applies it). Until then every flush logs ONE line and keeps nothing;
// the readers carry on exactly as before.
// =============================================================================

import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";

export const PAGE_READS_BUCKET = "page-reads";
export const PAGE_READS_TABLE = "store_page_reads";
export const PAGE_READS_MIGRATION = "sql/migrations/2026-12-30-store-page-reads.sql";

/** Largest single body kept (raw bytes). Bigger bodies are noted, not kept. */
export const MAX_BODY_BYTES = 8 * 1024 * 1024;
/** Most compressed bytes uploaded in one run (a guard, not a target). */
export const MAX_RUN_UPLOAD_BYTES = 300 * 1024 * 1024;

export type PageReadKind = "deals_page" | "menu";
export type PageReadSource = "rendered" | "static";

export type PageRead = {
  slug: string;
  kind: PageReadKind;
  url: string;
  status: number;
  contentType: string | null;
  body: string;
  readAt: string; // ISO
};

/** Anything that can take a read: the recorder, or a test double. */
export type PageReadSink = { add(read: Omit<PageRead, "readAt"> & { readAt?: string }): void };

// ---------------------------------------------------------------------------
// Pure helpers (tested).
// ---------------------------------------------------------------------------

const KEEP_RESOURCE = new Set(["document", "xhr", "fetch"]);
const TRACKER_HOST =
  /(^|\.)(doubleclick\.net|googletagmanager\.com|google-analytics\.com|analytics\.google\.com|facebook\.(com|net)|hotjar\.(com|io)|mathtag\.com|sitescout\.com|stackadapt\.com|nytrng\.com|segment\.(io|com)|sentry\.io|newrelic\.com|nr-data\.net|clarity\.ms|tiktok\.com|pinterest\.com|bing\.com|intercom\.io|klaviyo\.com|fullstory\.com|heapanalytics\.com|mixpanel\.com|amplitude\.com|googlesyndication\.com|adsrvr\.org|cloudflareinsights\.com)$/i;
const CHALLENGE_URL = /challenges\.cloudflare\.com|\/cdn-cgi\/challenge-platform\//i;
const KEEP_TYPE = /text\/html|application\/json|application\/[a-z.+-]*json|text\/plain|application\/graphql|text\/x-component/i;

/** Should a browser response be kept? Pages and data calls only; no trackers, media, code or challenge pages. */
export function keepResponse(r: { url: string; status: number; resourceType: string; contentType: string | null }): boolean {
  if (!KEEP_RESOURCE.has(r.resourceType)) return false;
  if (r.status < 200 || r.status >= 300) return false;
  let host: string;
  try {
    const u = new URL(r.url);
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    host = u.hostname;
  } catch {
    return false;
  }
  if (TRACKER_HOST.test(host) || CHALLENGE_URL.test(r.url)) return false;
  return KEEP_TYPE.test(r.contentType || "");
}

/**
 * What the change check hashes: the body without what changes on every load
 * but says nothing about the store (scripts, styles, comments, nonces, CSRF
 * tokens, build ids), whitespace collapsed. The SAVED copy is the raw body.
 */
export function normalizeForHash(body: string, contentType: string | null): string {
  if (!/html/i.test(contentType || "")) return body.trim();
  return body
    .replace(/<script\b[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[\s\S]*?<\/style>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\s(?:nonce|data-csrf|csrf-token|data-reactid|data-build-id)="[^"]*"/gi, "")
    .replace(/<meta[^>]+name=["']csrf-token["'][^>]*>/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function sha256(s: string): string {
  return createHash("sha256").update(s).digest("hex");
}

/** "noxx-east-peoria/2026-12-30/menu/1a2b3c4d5e6f7a8b.json.gz" (date is the Central day). */
export function storagePath(slug: string, kind: PageReadKind, hash: string, contentType: string | null, readAt: string): string {
  const day = new Date(readAt).toLocaleDateString("en-CA", { timeZone: "America/Chicago" });
  const ext = /html/i.test(contentType || "") ? "html" : /json|graphql/i.test(contentType || "") ? "json" : "txt";
  const safeSlug = slug.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "") || "unknown";
  return `${safeSlug}/${day}/${kind}/${hash.slice(0, 16)}.${ext}.gz`;
}

// ---------------------------------------------------------------------------
// The recorder.
// ---------------------------------------------------------------------------

type Env = { supabaseUrl: string; serviceKey: string };
export type FlushResult = { reads: number; uploaded: number; reused: number; tooBig: number; failed: number; disabled?: string };

type BrowserResponse = {
  url(): string;
  status(): number;
  headers(): Record<string, string>;
  text(): Promise<string>;
  request(): { resourceType(): string };
};
type WatchablePage = { on(event: "response", fn: (r: BrowserResponse) => void): unknown };

export class PageReadRecorder implements PageReadSink {
  private queue: PageRead[] = [];
  private pending = new Set<Promise<void>>();
  private disabled: string | null = null;
  private uploadedBytes = 0;
  private chain: Promise<unknown> = Promise.resolve();
  readonly totals: FlushResult = { reads: 0, uploaded: 0, reused: 0, tooBig: 0, failed: 0 };

  constructor(private env: Env | null, private source: PageReadSource, private log: (line: string) => void = console.log) {}

  /** Off for dry runs (no service key): nothing is kept, nothing is logged per read. */
  get enabled(): boolean {
    return !!this.env && !this.disabled;
  }

  add(read: Omit<PageRead, "readAt"> & { readAt?: string }): void {
    if (!this.enabled) return;
    if (!read.slug || !read.url) return;
    this.queue.push({ ...read, readAt: read.readAt ?? new Date().toISOString() });
  }

  /** Keep every page and data response this browser page loads for the store. */
  watch(page: WatchablePage, slug: string, kind: PageReadKind): void {
    if (!this.enabled) return;
    page.on("response", (res) => {
      let keep = false;
      let contentType: string | null = null;
      try {
        contentType = res.headers()["content-type"] ?? null;
        keep = keepResponse({ url: res.url(), status: res.status(), resourceType: res.request().resourceType(), contentType });
      } catch {
        keep = false;
      }
      if (!keep) return;
      const readAt = new Date().toISOString();
      const p: Promise<void> = res
        .text()
        .then((body) => this.add({ slug, kind, url: res.url(), status: res.status(), contentType, body, readAt }))
        .catch(() => {}) // body gone (page closed / redirect): nothing to keep
        .finally(() => this.pending.delete(p));
      this.pending.add(p);
    });
  }

  /** Wait (up to waitMs) for response bodies still being read — call before closing a page. */
  async settle(waitMs = 3000): Promise<void> {
    if (!this.pending.size) return;
    await Promise.race([Promise.allSettled([...this.pending]), new Promise((r) => setTimeout(r, waitMs))]);
  }

  /**
   * Upload what's queued. Calls are serialized; each waits up to waitMs for
   * response bodies still being read. Never throws.
   */
  flush(opts: { waitMs?: number; deadlineAt?: number } = {}): Promise<FlushResult> {
    const run = this.chain.then(() => this.flushNow(opts));
    this.chain = run.catch(() => {});
    return run;
  }

  private async flushNow({ waitMs = 5000, deadlineAt }: { waitMs?: number; deadlineAt?: number }): Promise<FlushResult> {
    const res: FlushResult = { reads: 0, uploaded: 0, reused: 0, tooBig: 0, failed: 0 };
    if (this.pending.size) {
      await Promise.race([Promise.allSettled([...this.pending]), new Promise((r) => setTimeout(r, waitMs))]);
    }
    const batch = this.queue.splice(0);
    if (!this.env || this.disabled || !batch.length) {
      if (this.disabled) res.disabled = this.disabled;
      return res;
    }
    const env = this.env;
    const rows: Record<string, unknown>[] = [];
    // The last saved copy per URL (last 7 days), so an unchanged page isn't uploaded again.
    const last = await this.lastCopies(env, [...new Set(batch.map((b) => b.slug))]);
    if (this.disabled) { res.disabled = this.disabled; return res; }
    for (const r of batch) {
      if (deadlineAt && Date.now() > deadlineAt) { res.failed += 1; continue; }
      res.reads += 1;
      const bytes = Buffer.byteLength(r.body, "utf8");
      if (bytes > MAX_BODY_BYTES) { res.tooBig += 1; continue; }
      const hash = sha256(normalizeForHash(r.body, r.contentType));
      const prev = last.get(r.url);
      let path: string;
      let changed: boolean;
      if (prev && prev.sha256 === hash) {
        path = prev.storage_path;
        changed = false;
        res.reused += 1;
      } else {
        path = storagePath(r.slug, r.kind, hash, r.contentType, r.readAt);
        const gz = gzipSync(Buffer.from(r.body, "utf8"));
        if (this.uploadedBytes + gz.length > MAX_RUN_UPLOAD_BYTES) { res.failed += 1; continue; }
        const up = await this.upload(env, path, gz);
        if (up === "disabled") { res.disabled = this.disabled!; break; }
        if (!up) { res.failed += 1; continue; }
        this.uploadedBytes += gz.length;
        changed = true;
        res.uploaded += 1;
        last.set(r.url, { sha256: hash, storage_path: path });
      }
      rows.push({
        listing_slug: r.slug, kind: r.kind, source: this.source, url: r.url.slice(0, 2000), read_at: r.readAt,
        status: r.status, content_type: r.contentType?.slice(0, 200) ?? null, bytes, sha256: hash,
        storage_path: path, changed, project_tag: "green",
      });
    }
    if (rows.length && !this.disabled) {
      for (let i = 0; i < rows.length; i += 200) {
        const ok = await this.insert(env, rows.slice(i, i + 200));
        if (ok === "disabled") { res.disabled = this.disabled!; break; }
        if (!ok) res.failed += Math.min(200, rows.length - i);
      }
    }
    for (const k of ["reads", "uploaded", "reused", "tooBig", "failed"] as const) this.totals[k] += res[k];
    if (res.disabled) this.totals.disabled = res.disabled;
    return res;
  }

  private turnOff(why: string) {
    if (this.disabled) return;
    this.disabled = why;
    this.totals.disabled = why;
    this.queue = [];
    this.log(`page copies: not kept this run — ${why}`);
  }

  private headers(env: Env, extra: Record<string, string> = {}): Record<string, string> {
    return { apikey: env.serviceKey, Authorization: `Bearer ${env.serviceKey}`, ...extra };
  }

  private async lastCopies(env: Env, slugs: string[]): Promise<Map<string, { sha256: string; storage_path: string }>> {
    const out = new Map<string, { sha256: string; storage_path: string }>();
    if (!slugs.length) return out;
    const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
    const inList = slugs.map((s) => `"${s.replace(/"/g, "")}"`).join(",");
    try {
      const r = await fetch(
        `${env.supabaseUrl}/rest/v1/${PAGE_READS_TABLE}?select=url,sha256,storage_path&listing_slug=in.(${encodeURIComponent(inList)})&read_at=gte.${encodeURIComponent(since)}&order=read_at.desc&limit=2000`,
        { headers: this.headers(env), signal: AbortSignal.timeout(20_000) }
      );
      if (!r.ok) {
        const t = await r.text().catch(() => "");
        if (missingTable(r.status, t)) this.turnOff(`table ${PAGE_READS_TABLE} not found (${PAGE_READS_MIGRATION} not applied yet)`);
        return out;
      }
      const rows = (await r.json()) as Array<{ url: string; sha256: string; storage_path: string }>;
      for (const row of Array.isArray(rows) ? rows : []) if (!out.has(row.url)) out.set(row.url, row);
    } catch {
      /* network blip: upload everything this time */
    }
    return out;
  }

  private async upload(env: Env, path: string, gz: Buffer): Promise<boolean | "disabled"> {
    try {
      const r = await fetch(`${env.supabaseUrl}/storage/v1/object/${PAGE_READS_BUCKET}/${path}`, {
        method: "POST",
        headers: this.headers(env, { "Content-Type": "application/gzip", "x-upsert": "true", "cache-control": "no-store" }),
        body: new Uint8Array(gz),
        signal: AbortSignal.timeout(30_000),
      });
      if (r.ok) return true;
      const t = await r.text().catch(() => "");
      if (/bucket not found/i.test(t)) {
        this.turnOff(`storage bucket ${PAGE_READS_BUCKET} not found (${PAGE_READS_MIGRATION} not applied yet)`);
        return "disabled";
      }
      return false;
    } catch {
      return false;
    }
  }

  private async insert(env: Env, rows: Record<string, unknown>[]): Promise<boolean | "disabled"> {
    try {
      const r = await fetch(`${env.supabaseUrl}/rest/v1/${PAGE_READS_TABLE}`, {
        method: "POST",
        headers: this.headers(env, { "Content-Type": "application/json", Prefer: "return=minimal" }),
        body: JSON.stringify(rows),
        signal: AbortSignal.timeout(20_000),
      });
      if (r.ok) return true;
      const t = await r.text().catch(() => "");
      if (missingTable(r.status, t)) {
        this.turnOff(`table ${PAGE_READS_TABLE} not found (${PAGE_READS_MIGRATION} not applied yet)`);
        return "disabled";
      }
      return false;
    } catch {
      return false;
    }
  }
}

/** PostgREST's answer when a table doesn't exist (PGRST205 / 42P01). */
export function missingTable(status: number, body: string): boolean {
  return (status === 404 || status === 400) && /PGRST205|42P01|could not find the table|does not exist/i.test(body);
}

/** One line for the run log. */
export function describeTotals(t: FlushResult): string {
  if (t.disabled) return `page copies: none kept — ${t.disabled}`;
  return `page copies: ${t.reads} reads kept · ${t.uploaded} new copies uploaded · ${t.reused} unchanged (reused)${t.tooBig ? ` · ${t.tooBig} too big` : ""}${t.failed ? ` · ${t.failed} failed` : ""}`;
}
