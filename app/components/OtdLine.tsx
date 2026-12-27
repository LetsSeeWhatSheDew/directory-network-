// A deal's Out-the-Door Price, as the same tag the deal cards use (Dec 27,
// 2026): the real total when the deal states a price; for a percent deal, what
// a $10 tag rings up (a range when the product type is unknown). Renders
// nothing without the store's city tax rates (lib/otd.ts). No guesses.
import { otdFor, usd, otdParts } from "../../lib/otd";
import { OtdTag } from "./gold/Kit";

type DealLike = { deal_title?: string | null; title?: string | null; category?: string | null; city?: string | null; slug?: string | null; listing_slug?: string | null; discount_unit?: string | null; discount_type?: string | null; discount_value?: number | string | null };

export default function OtdLine({ deal, city, className = "" }: { deal: DealLike; city?: string | null; className?: string }) {
  const p = otdParts(deal, city);
  if (!p) return null;
  const o = otdFor(deal, city);
  const title = o
    ? `${usd(o.shelf)} on the shelf + ${usd(o.tax)} Illinois and ${o.city} tax`
    : `What a $10 tag rings up at the register in ${p.city}, after the deal and Illinois and local tax`;
  return (
    <span className={`pp-otd ${className}`}>
      <OtdTag value={p.value} note={p.note} title={title} />
    </span>
  );
}
