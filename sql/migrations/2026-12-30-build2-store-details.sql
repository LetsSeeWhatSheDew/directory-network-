-- 2026-12-30-build2-store-details.sql
-- ============================================================================
-- Build 2: keep each deal in the STORE'S OWN WORDS, and every product on each
-- store's menu. Written by Code, NOT applied. Matthew reviews and runs it
-- (Supabase dashboard -> SQL editor -> paste -> Run).
--
-- Why (Matthew, Dec 30, 2026): "...we need to use THEIR information/products/
-- details....", "shouldnt we be saving EVERYTHING, so we have all of the
-- information somoeone might want?", "i want them right, accurate, not fake".
-- The Dec 30 audit of all 368 live deals: 51 lost detail, 277 had a real price
-- the site never showed, 362 showed "Ongoing deal" because no end date was
-- saved; the menu reader kept 3 product types and threw the rest away.
--
-- What the code does without this file: the readers log one line ("deal
-- details: not saved — ... not applied yet" / "store products: not saved —
-- ...") and keep working exactly as before.
--
-- What this file adds (nothing existing is changed or deleted):
--   1. deal_details — one row per live deal (deal_id): the store's own line,
--      fine print, stated prices (with "was"/"now" roles only when the store
--      says so), end date only when the store writes one exactly, days,
--      conditions, sold out, and the link to the deal on the store's page.
--      Public read (these are the store's public deal words we show anyway).
--   2. store_products — one row per product AND size on a store's menu, with
--      every detail the menu gives (brand, category, strain, size, THC/CBD,
--      regular / sale / medical price, the sale's own name, stock, product
--      link, image, raw data).
--      PRIVATE (no public policy): this is the data the store reports sell.
--   3. store_product_changes — a row each time a product's price or stock
--      changes. PRIVATE.
-- ============================================================================

BEGIN;

-- 1. Deals in the store's own words -------------------------------------------
CREATE TABLE IF NOT EXISTS public.deal_details (
  deal_id        uuid PRIMARY KEY REFERENCES public.deals(id) ON DELETE CASCADE,
  listing_slug   text        NOT NULL,
  store_text     text        NOT NULL,             -- the store's own line, verbatim
  fine_print     text,                             -- short lines right under it
  stated_prices  jsonb       NOT NULL DEFAULT '[]', -- [{amount, text, role: sale|regular|unknown}]
  ends_text      text,                             -- the store's words, e.g. "until Jan 3"
  ends_on        date,                             -- only when read exactly (Central)
  days           text[]      NOT NULL DEFAULT '{}',
  limits         text[]      NOT NULL DEFAULT '{}',
  sold_out       boolean     NOT NULL DEFAULT false,
  deal_url       text,                             -- the deal on the store's own page
  method         text        NOT NULL CHECK (method IN ('structured', 'pattern', 'audience')),
  source_url     text,
  read_at        timestamptz NOT NULL DEFAULT now(),
  project_tag    text        NOT NULL DEFAULT 'green'
);
CREATE INDEX IF NOT EXISTS deal_details_slug_idx ON public.deal_details (listing_slug);
ALTER TABLE public.deal_details ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS deal_details_public_read ON public.deal_details;
CREATE POLICY deal_details_public_read ON public.deal_details
  FOR SELECT TO anon, authenticated USING (project_tag = 'green');

-- 2. Every product on each store's menu ---------------------------------------
CREATE TABLE IF NOT EXISTS public.store_products (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  listing_slug     text        NOT NULL,
  platform         text        NOT NULL,           -- dutchie, jane, sweed, ...
  product_key      text        NOT NULL,           -- store's product id | size option
  store_product_id text,
  name             text        NOT NULL,
  brand            text,
  category         text,
  subcategory      text,
  strain_type      text,
  size_text        text,                           -- as the menu writes it: "3.5g", "5pk", "100mg"
  grams            numeric,
  mg_total         numeric,
  pack_count       integer,
  thc_text         text,                           -- as the menu writes it
  cbd_text         text,
  price_regular    numeric,
  price_sale       numeric,
  price_medical    numeric,
  sale_note        text,                           -- the special's own name / terms, when the menu gives them
  in_stock         boolean,
  qty              integer,
  product_url      text,
  image_url        text,
  description      text,
  raw              jsonb,
  first_seen_at    timestamptz NOT NULL DEFAULT now(),
  last_seen_at     timestamptz NOT NULL DEFAULT now(),
  last_changed_at  timestamptz NOT NULL DEFAULT now(),
  project_tag      text        NOT NULL DEFAULT 'green',
  UNIQUE (listing_slug, platform, product_key)
);
CREATE INDEX IF NOT EXISTS store_products_slug_seen_idx ON public.store_products (listing_slug, last_seen_at DESC);
CREATE INDEX IF NOT EXISTS store_products_brand_idx ON public.store_products (lower(brand));
ALTER TABLE public.store_products ENABLE ROW LEVEL SECURITY;

-- 3. Price / stock history ------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.store_product_changes (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  product_id     bigint      NOT NULL REFERENCES public.store_products(id) ON DELETE CASCADE,
  listing_slug   text        NOT NULL,
  seen_at        timestamptz NOT NULL DEFAULT now(),
  price_regular  numeric,
  price_sale     numeric,
  price_medical  numeric,
  in_stock       boolean,
  qty            integer,
  project_tag    text        NOT NULL DEFAULT 'green'
);
CREATE INDEX IF NOT EXISTS store_product_changes_product_idx ON public.store_product_changes (product_id, seen_at DESC);
ALTER TABLE public.store_product_changes ENABLE ROW LEVEL SECURITY;

COMMIT;

-- ============================================================================
-- After the next reader runs, spot-check:
--   SELECT listing_slug, count(*), count(*) FILTER (WHERE ends_on IS NOT NULL) AS with_end,
--          count(*) FILTER (WHERE jsonb_array_length(stated_prices) > 0) AS with_price
--     FROM deal_details GROUP BY 1 ORDER BY 1;
--   SELECT listing_slug, platform, count(*) AS products, max(last_seen_at)
--     FROM store_products GROUP BY 1, 2 ORDER BY 1;
-- ============================================================================
