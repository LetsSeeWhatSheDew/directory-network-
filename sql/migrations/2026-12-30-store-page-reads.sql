-- 2026-12-30-store-page-reads.sql
-- ============================================================================
-- Keep a dated copy of every page and data response the readers load from a
-- store's own site. Written by Code, NOT applied. Matthew reviews and runs it
-- (Supabase dashboard -> SQL editor).
--
-- Why (Matthew, Dec 30, 2026): "shouldnt we be saving EVERYTHING, so we have
-- all of the information somoeone might want?" The readers kept a percent and
-- a name per deal, and three product types per menu. Everything else the store
-- published was read and thrown away.
--
-- What the code does without this file: lib/scraper/pageReads.ts logs ONE line
-- per run ("page copies: not kept this run — ... not applied yet") and keeps
-- nothing. The deal and menu readers work exactly as before.
--
-- What this file adds:
--   1. A PRIVATE Storage bucket `page-reads` for the gzip copies
--      (<store-slug>/<Central date>/<deals_page|menu>/<sha256-16>.<ext>.gz).
--      Only the service role (the readers) can read or write it.
--   2. Table `store_page_reads`: one row per page or data response read: which
--      store, which URL, when, HTTP status, size, sha256 of the content, and
--      where its copy is. An unchanged page points at its earlier copy
--      (changed = false); nothing is uploaded twice.
--   3. Row-level security ON with no policies: the public (anon) key can't
--      read it. Nothing on the site reads it yet.
--
-- Size: one copy per CHANGED page. Expect tens of MB a week in Storage, not in
-- the database. Check after a week:
--   SELECT count(*), sum(bytes) FILTER (WHERE changed) AS new_bytes FROM store_page_reads;
-- ============================================================================

BEGIN;

-- 1. Private bucket ------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('page-reads', 'page-reads', false)
ON CONFLICT (id) DO NOTHING;

-- 2. One row per read -----------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.store_page_reads (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  listing_slug  text        NOT NULL,                 -- master_listings.slug
  kind          text        NOT NULL CHECK (kind IN ('deals_page', 'menu')),
  source        text        NOT NULL CHECK (source IN ('rendered', 'static')),
  url           text        NOT NULL,
  read_at       timestamptz NOT NULL DEFAULT now(),
  status        integer,
  content_type  text,
  bytes         integer     NOT NULL,                 -- raw size, before gzip
  sha256        text        NOT NULL,                 -- of the content, scripts/styles/nonces removed
  storage_path  text        NOT NULL,                 -- object in bucket page-reads
  changed       boolean     NOT NULL,                 -- true = a new copy was uploaded
  project_tag   text        NOT NULL DEFAULT 'green'
);

CREATE INDEX IF NOT EXISTS store_page_reads_slug_read_idx ON public.store_page_reads (listing_slug, read_at DESC);
CREATE INDEX IF NOT EXISTS store_page_reads_url_read_idx  ON public.store_page_reads (url, read_at DESC);

-- 3. Private: no anon / authenticated policies. The service role bypasses RLS.
ALTER TABLE public.store_page_reads ENABLE ROW LEVEL SECURITY;

COMMIT;

-- ============================================================================
-- After the next reader run (GitHub Actions "Rendered scrape"), spot-check:
--
-- SELECT listing_slug, kind, count(*) AS reads, count(*) FILTER (WHERE changed) AS new_copies,
--        max(read_at) AS last_read
--   FROM store_page_reads
--  WHERE read_at > now() - interval '1 day'
--  GROUP BY 1, 2 ORDER BY 1, 2;
--
-- The run log also prints one line: "page copies: N reads kept · ..."
-- ============================================================================
