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
// Shangri-La Springfield's own site now forwards to Cloud 9's Springfield menu,
// so it carries the Cloud 9 mark.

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

/** "/logos/nuera.webp" for a store slug, or null when we have no logo for it. */
export function storeLogo(slug: string | null | undefined): string | null {
  const f = slug ? BY_SLUG[slug] : undefined;
  return f ? `/logos/${f}.webp` : null;
}

export const LOGO_SLUGS = Object.keys(BY_SLUG);
