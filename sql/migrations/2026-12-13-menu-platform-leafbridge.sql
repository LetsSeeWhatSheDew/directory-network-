-- 2026-12-13-menu-platform-leafbridge.sql
-- ============================================================================
-- Menu prices: one new menu reader (lib/scraper/menuCapture.ts, #37).
-- Written by Code, NOT applied. Matthew reviews and runs it.
--
--   leafbridge  SHARE Springfield: the LeafBridge WordPress plugin's own
--               admin-ajax product call on everyoneshares.com.
--
-- The Dec 13 05:2x UTC run read SHARE (73 items, eighth $25.58 out the door)
-- but could not save it:
--   "menu_platform has no 'leafbridge' value yet"
-- Nothing else is affected. After this runs, the next scheduled scrape
-- saves SHARE's menu.
--
-- Safe to re-run (IF NOT EXISTS). Run on its own, outside BEGIN/COMMIT.
-- ============================================================================

ALTER TYPE menu_platform ADD VALUE IF NOT EXISTS 'leafbridge';

-- Check after the next scrape:
-- SELECT d.master_listing_slug, s.platform, s.status, s.item_count, s.scraped_at
--   FROM menu_snapshots s JOIN dispensaries d ON d.id = s.dispensary_id
--  WHERE d.master_listing_slug = 'share-springfield' ORDER BY s.scraped_at DESC LIMIT 3;
