// lib/formerNames.ts: stores that changed their name, so searchers using the
// old name still find the page. Only names our own records document:
// - shangri-la-springfield: its own domain now forwards to Cloud9 Springfield,
//   same address (docs/session-reports/2026-12-29-menus-read.md, lib/storeLogos.ts).
// - beyond-hello-peoria: now Bloom Wellness Peoria on risecannabis.com
//   (ops snapshot, Dec 14, 2026).
export const FORMER_NAMES: Record<string, string> = {
  "shangri-la-springfield": "Shangri-La",
  "beyond-hello-peoria": "Beyond Hello",
};

const squash = (x: string) => x.toLowerCase().replace(/[^a-z0-9]/g, "");

/** The former name, unless the listing's current name still contains it. */
export function formerName(slug: string, currentName?: string | null): string | null {
  const was = FORMER_NAMES[slug];
  if (!was) return null;
  if (currentName && squash(currentName).includes(squash(was))) return null;
  return was;
}
