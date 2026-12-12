// Store descriptions in master_listings were written in 2025 with Google
// star counts baked in ("a top-rated dispensary with 4.8 stars and 812+
// reviews"). We don't show Google ratings, the numbers go stale, and the same
// store page says "No reviews yet" from our own reviews table. So every
// description we render goes through here: rating and review claims come
// out, the rest of the sentence stays. The only ratings PuffPrice shows are
// its own reviews (lib/reviews.ts), rendered separately.

// Anything still matching this after the targeted cuts drops its clause.
const CLAIM = /\b(?:\w+-)?rated\b|\bratings?\b|\breviews?\b|\bstars?\b|\b\d(?:\.\d)?-star\b/i;

const CUTS: Array<[RegExp, string]> = [
  // "with 4.8 stars and 812+ reviews", "with a 4.5-star rating from 333+ reviews",
  // "with a 4.8 Google rating"
  [/,?\s*(?:with|from|boasting)\s+(?:an?\s+)?\d(?:\.\d)?(?:[- ]stars?)?(?:\s+Google)?(?:\s+(?:rating|stars?))?(?:\s+(?:and|from)\s+[\d,]+\+?\s+(?:Google\s+)?reviews)?/gi, ""],
  // "one of Illinois's highest-rated dispensaries" -> "a dispensary"
  [/\bone of [\w’']+ (?:highest|top|best)-rated (dispensar)ies\b/gi, "a $1y"],
  // "top-rated", "highly-rated", "4.5-star" as adjectives
  [/\b(?:top|highly|highest|best|well|five-star)-rated\s+/gi, ""],
  [/\b\d(?:\.\d)?-star\s+/gi, ""],
];

function tidy(s: string): string {
  return s
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([,.;!?])/g, "$1")
    .trim();
}

/** Remove star-rating and review-count claims from listing copy. */
export function stripRatingClaims(text: string | null | undefined): string {
  const src = (text || "").trim();
  if (!src || !CLAIM.test(src)) return src;
  const sentences = src.split(/(?<=[.!?])\s+/);
  const kept: string[] = [];
  for (const sentence of sentences) {
    if (!CLAIM.test(sentence)) {
      kept.push(sentence);
      continue;
    }
    let s = sentence;
    for (const [re, to] of CUTS) s = s.replace(re, to);
    // Whatever claim survives the cuts takes its clause with it.
    const clauses = s.split(/;\s+/).filter((c) => !CLAIM.test(c));
    if (clauses.length === 0) continue;
    let out = tidy(clauses.join("; "));
    if (!/[.!?]$/.test(out)) out += ".";
    kept.push(out.charAt(0).toUpperCase() + out.slice(1));
  }
  return kept.join(" ");
}
