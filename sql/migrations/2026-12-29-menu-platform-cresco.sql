-- 2026-12-29-menu-platform-cresco.sql
-- ============================================================================
-- Menu prices: one new menu reader (lib/scraper/menuCapture.ts, "cresco").
-- Written by Code, NOT applied. Matthew reviews and runs it.
--
--   cresco  Cresco Labs' ordering app on the stores' own sites:
--           cloud9dispensaries.shop (Cloud 9 East Peoria, Cloud 9 Springfield
--           = the old Shangri-La listing) and sunnyside.shop (Sunnyside
--           Champaign).
--
-- OPTIONAL. Nothing waits on it: until it runs, those stores' rows are saved
-- with menu_platform 'other' (withPlatformFallback), and the real reader is
-- still on every row (menu_snapshots.adapter_version 'rendered-cresco@…',
-- menu_items.raw_payload.platform 'cresco'). After it runs, new rows say
-- 'cresco'. The same goes for 2026-12-13-menu-platform-leafbridge.sql (SHARE).
--
-- Safe to re-run (IF NOT EXISTS). Run on its own, outside BEGIN/COMMIT.
-- ============================================================================

ALTER TYPE menu_platform ADD VALUE IF NOT EXISTS 'cresco';

-- Check after the next scrape:
-- SELECT d.master_listing_slug, s.platform, s.adapter_version, s.status, s.item_count, s.scraped_at
--   FROM menu_snapshots s JOIN dispensaries d ON d.id = s.dispensary_id
--  WHERE d.master_listing_slug IN ('cloud-9-east-peoria','shangri-la-springfield','sunnyside-champaign','share-springfield')
--  ORDER BY s.scraped_at DESC LIMIT 8;
