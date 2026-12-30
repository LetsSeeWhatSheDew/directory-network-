// lib/scraper/menuClock.ts
// =============================================================================
// When the menu phase of the rendered scrape stops starting new stores.
//
// Why (2026-12-30): the menu deadline used to count from the START of the
// script. GitHub run #219 (2026-12-30 07:50 UTC) spent 12m21s on the deals
// pass, so the 11-minute menu deadline had already passed when the menu phase
// began, and all 22 menu stores were skipped: 0 menus read.
//
// Now the menu phase gets its own window, counted from the moment it starts,
// and it is capped so the last store can finish (its full store budget plus a
// margin for the database write and page close) before the hard deadline
// kills the process. The earlier of the two wins.
//
// Pure: no clock reads, no I/O. The script passes Date.now() values in.
// =============================================================================

export type MenuStopLimit = "window" | "hard_deadline";

export type MenuClock = {
  /** Epoch ms. A store may START only while Date.now() <= stopAt. */
  stopAt: number;
  /** Which limit set stopAt. */
  limit: MenuStopLimit;
};

export const MENU_CLOCK_MARGIN_MS = 90_000;

export function menuStopAt({
  runStart,
  menuStart,
  windowMs,
  hardDeadlineMs,
  storeBudgetMs,
  marginMs = MENU_CLOCK_MARGIN_MS,
}: {
  /** When the script started (the hard deadline counts from here). */
  runStart: number;
  /** When the menu phase started. */
  menuStart: number;
  /** The menu phase's own window, from menuStart (MENU_DEADLINE_MS). */
  windowMs: number;
  /** HARD_DEADLINE_MS, from runStart. */
  hardDeadlineMs: number;
  /** STORE_BUDGET_MS: the longest one store may take. */
  storeBudgetMs: number;
  /** Room for the write and page close after the last store. */
  marginMs?: number;
}): MenuClock {
  const byWindow = menuStart + windowMs;
  const byHard = runStart + hardDeadlineMs - storeBudgetMs - marginMs;
  return byWindow <= byHard ? { stopAt: byWindow, limit: "window" } : { stopAt: byHard, limit: "hard_deadline" };
}

/** "12m21s" — for the run log. */
export function fmtMinSec(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}m${String(s % 60).padStart(2, "0")}s`;
}
