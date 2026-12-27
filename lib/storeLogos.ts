// Store logos for the deal cards (Nov 29, 2026). Each file in public/logos is
// the store's own mark, taken from its own website, squared to 160px on white
// so it sits in a round badge. Kept as files here (not hot-linked) so a store
// site going down never breaks a card. Stores that share a brand share a file.
//
// Sources:
// - Store site icons: Beyond Hello, Cookies, High Haven, High Profile, Ivy Hall,
//   nuEra, The Dispensary, Trinity, Ascend, Maribis, NOXX.
// - Header logo marks: Bloom (Dutchie menu), Aroma Hill (the "O"), SHARE,
//   Cloud 9 (the c9 cloud), Sunnyside (the asterisk).
// Shangri-La Springfield is now Cloud 9 Springfield (its own site forwards to
// Cloud 9's); the slug kept the old name so links and the deal reader still work.

const BY_SLUG: Record<string, string> = {
  "aroma-hill-peoria": "aroma-hill",
  "ascend-cannabis-downtown-springfield": "ascend",
  "ascend-cannabis-horizon-drive": "ascend",
  "ayr-wellness-normal": "bloom",
  "revolution-dispensary-normal": "bloom",
  "beyond-hello-peoria": "bloom",
  "beyond-hello-bloomington": "beyond-hello",
  "beyond-hello-normal": "beyond-hello",
  "cloud-9-east-peoria": "cloud9",
  "shangri-la-springfield": "cloud9",
  "cookies-bloomington": "cookies",
  "cookies-peoria-heights": "cookies",
  "high-haven-normal": "high-haven",
  "high-profile-cannabis-springfield": "high-profile",
  "ivy-hall-dispensary": "ivy-hall",
  "maribis-springfield": "maribis",
  "noxx-east-peoria": "noxx",
  "nuera-champaign": "nuera",
  "nuera-east-peoria": "nuera",
  "nuera-pekin": "nuera",
  "nuera-urbana": "nuera",
  "share-springfield": "share",
  "sunnyside-champaign": "sunnyside",
  "the-dispensary-champaign": "the-dispensary",
  "trinity-on-glen": "trinity",
  "trinity-on-university": "trinity",
};

// Each brand's main color, sampled from its own logo (Nov 29). Used to tint the
// deal card so it reads as that store's coupon. Near-black brands stay near-black.
const COLOR: Record<string, string> = {
  "aroma-hill": "#c57452",
  ascend: "#538cb1",
  "beyond-hello": "#3f6283",
  bloom: "#2f7a49",
  cloud9: "#5b7184",
  cookies: "#1e9cc5",
  "high-haven": "#7d8784",
  "high-profile": "#6b6b6b",
  "ivy-hall": "#a8865f",
  maribis: "#1f7a72",
  noxx: "#1bd7cc",
  nuera: "#4a5794",
  share: "#6d6b78",
  sunnyside: "#fc8f10",
  "the-dispensary": "#2a6f9c",
  trinity: "#98c540",
};

/** Store logos that are leaf shapes (nuEra's is a cannabis leaf; Ascend's and
 *  Bloom's read as leaves). PuffPrice shows no leaf pictures (410 ILCS
 *  705/55-20(a)(6); Matthew Dec 27, 2026), so these never render as a mark,
 *  watermark or badge: the store's name carries the card instead. */
export const LEAF_SHAPED = new Set(["nuera", "ascend", "bloom"]);

export type StoreBrand = { logo: string; mark: string; color: string; leafShaped: boolean };

/** Logo, white watermark silhouette and brand color for a store, or null. */
export function storeBrand(slug: string | null | undefined): StoreBrand | null {
  const f = slug ? BY_SLUG[slug] : undefined;
  if (!f) return null;
  return { logo: `/logos/${f}.webp`, mark: `/logos/mark/${f}.webp`, color: COLOR[f] || "#d9ac4f", leafShaped: LEAF_SHAPED.has(f) };
}

/** "/logos/nuera.webp" for a store slug, or null when we have no logo for it. */
export function storeLogo(slug: string | null | undefined): string | null {
  const f = slug ? BY_SLUG[slug] : undefined;
  return f ? `/logos/${f}.webp` : null; // the file; cards check storeBrand().leafShaped before showing it
}

export const LOGO_SLUGS = Object.keys(BY_SLUG);
