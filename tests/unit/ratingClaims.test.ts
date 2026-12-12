// Store blurbs must not claim Google stars or review counts we don't show.
import { test } from "node:test";
import assert from "node:assert/strict";
import { stripRatingClaims } from "../../lib/ratingClaims";

const cases: Array<[string, string]> = [
  [
    "High Profile Cannabis in Springfield, IL is a top-rated dispensary with 4.8 stars and 812+ reviews, known for friendly staff and excellent cannabis deals.",
    "High Profile Cannabis in Springfield, IL is a dispensary, known for friendly staff and excellent cannabis deals.",
  ],
  [
    "Lyfe Dispensary in Rockford, IL is a recreational cannabis dispensary open daily until 9:55PM with a 4.5-star rating from 333+ reviews.",
    "Lyfe Dispensary in Rockford, IL is a recreational cannabis dispensary open daily until 9:55PM.",
  ],
  [
    "Seven Point Danville is a highly-rated cannabis dispensary in Danville, IL with a 4.8 Google rating, opening as early as 7AM daily.",
    "Seven Point Danville is a cannabis dispensary in Danville, IL, opening as early as 7AM daily.",
  ],
  [
    "Revolution Cannabis Moline is a 4.8-star cannabis dispensary on 44th Ave serving the Quad Cities area.",
    "Revolution Cannabis Moline is a cannabis dispensary on 44th Ave serving the Quad Cities area.",
  ],
  [
    "Terrace Cannabis Moline is one of Illinois's highest-rated dispensaries with 4.9 stars and 4,200+ reviews on Avenue of the Cities.",
    "Terrace Cannabis Moline is a dispensary on Avenue of the Cities.",
  ],
  [
    "Open daily. The chain is operated by C3 Industries; the Springfield location is consistently among the highest-rated dispensaries in Central Illinois on Google reviews, with customers praising budtenders. Parking out front.",
    "Open daily. The chain is operated by C3 Industries. Parking out front.",
  ],
];

test("rating and review claims come out, the rest stays", () => {
  for (const [input, want] of cases) assert.equal(stripRatingClaims(input), want);
});

test("copy without claims is untouched; words like 'operated' are not claims", () => {
  const s = "nuEra is vertically integrated and operated by the Fitzsimmons family.";
  assert.equal(stripRatingClaims(s), s);
  assert.equal(stripRatingClaims(null), "");
});
