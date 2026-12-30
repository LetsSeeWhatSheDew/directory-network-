-- 2026-12-30-trim-menu-copies.sql  (one-time; Matthew runs it in the Supabase SQL editor)
-- ============================================================================
-- Keep the menu price history, drop the extra same-day copies.
--
-- Matthew, Dec 30 2026: "capture everything that we can ... keep less data or
-- less history would be good". The reader reads each store's menu 6 times a
-- day and every read was kept: 607,725 menu_items rows (oldest Jul 9 2026),
-- the free database at 441 MB of 500 MB.
--
-- Same rule as lib/scraper/menuTrim.ts (which keeps it this way after every
-- run from now on):
--   * every read from the last 3 days stays whole;
--   * before that, per store and Central-time day, the newest good ("ok") read
--     stays - the one the 30-day "usual price" lines read; a day with no good
--     read keeps its newest read of any kind;
--   * the other reads of that day lose their menu_items rows. menu_snapshots
--     rows stay (when each read ran, status, item count).
-- Nothing else is touched. This cannot be undone.
-- ============================================================================

-- STEP 1 (read-only): how many rows go and how many stay.
WITH ranked AS (
  SELECT id, scraped_at,
         row_number() OVER (
           PARTITION BY dispensary_id, (scraped_at AT TIME ZONE 'America/Chicago')::date
           ORDER BY (status = 'ok') DESC, scraped_at DESC, id ASC
         ) AS rn
  FROM public.menu_snapshots
), extra AS (
  SELECT id FROM ranked WHERE rn > 1 AND scraped_at < now() - interval '3 days'
)
SELECT count(*) FILTER (WHERE e.id IS NOT NULL) AS rows_to_remove,
       count(*) FILTER (WHERE e.id IS NULL)     AS rows_kept
FROM public.menu_items mi LEFT JOIN extra e ON e.id = mi.snapshot_id;

-- STEP 2: remove them (same rule as step 1).
WITH ranked AS (
  SELECT id, scraped_at,
         row_number() OVER (
           PARTITION BY dispensary_id, (scraped_at AT TIME ZONE 'America/Chicago')::date
           ORDER BY (status = 'ok') DESC, scraped_at DESC, id ASC
         ) AS rn
  FROM public.menu_snapshots
)
DELETE FROM public.menu_items mi
USING ranked r
WHERE mi.snapshot_id = r.id AND r.rn > 1 AND r.scraped_at < now() - interval '3 days';

-- STEP 3 (run on its own, after step 2): give the space back. Removing rows
-- alone leaves the table the same size; this rewrites it. It locks menu_items
-- while it runs (seconds to a minute), so price pages wait briefly.
-- VACUUM FULL public.menu_items;
