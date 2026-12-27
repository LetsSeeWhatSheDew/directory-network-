// lib/storeImage.ts
// Public-safe store image URL. Google Places photo URLs in
// master_listings.logo_url historically carried `?key=…` (the Places API
// key rendered into page HTML). Never hand those to the browser: route
// them through /api/store-photo/[slug], which resolves the photo
// server-side and 302s to Google's key-free photo CDN URL.
// Since Dec 27, 2026 only our own files in public/logos are shown (see storeImageUrl).

import { storeBrand } from "./storeLogos";

export function isPlacesPhoto(url: string | null | undefined): boolean {
  return !!url && /places\.googleapis\.com\/v1\/places\/[^/]+\/photos\//.test(url);
}

export function storeImageUrl(
  logoUrl: string | null | undefined,
  slug: string | null | undefined
): string | null {
  // Dec 27, 2026: only our own checked logo files (public/logos, lib/storeLogos),
  // so every store looks the same and nothing unvetted shows. Leaf-shaped logos
  // (nuEra, Ascend, Bloom) and stores with no file get their initials instead:
  // PuffPrice shows no leaf pictures (410 ILCS 705/55-20(a)(6)). logoUrl from the
  // database (outside hot-links, old Places photos) is no longer shown.
  void logoUrl;
  const b = storeBrand(slug);
  return b && !b.leafShaped ? b.logo : null;
}

// "places/ChIJ…/photos/AU_…" from any stored Places URL (with or without
// /media and query string).
export function placesPhotoName(url: string): string | null {
  const m = url.match(/(places\/[^/?#]+\/photos\/[^/?#]+)/);
  return m ? m[1] : null;
}
