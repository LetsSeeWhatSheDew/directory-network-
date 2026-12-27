// One quiet line under a deal: what it really costs at the register.
// The real total when the deal states a price; for a percent deal, what a $10
// tag rings up (a range when the product type is unknown). Renders nothing
// without the store's city tax rates (lib/otd.ts). No guesses.
import { otdFor, usd, payShareFor, payShareText } from "../../lib/otd";

type DealLike = { deal_title?: string | null; title?: string | null; category?: string | null; city?: string | null; slug?: string | null; listing_slug?: string | null; discount_unit?: string | null; discount_type?: string | null; discount_value?: number | string | null };

export default function OtdLine({ deal, city, className = "" }: { deal: DealLike; city?: string | null; className?: string }) {
  const o = otdFor(deal, city);
  if (!o) {
    // Percent deals: "$10 tag → $6.67 out the door" (Dec 27, 2026).
    const ps = payShareFor(deal, city);
    return ps ? <span className={`pp-otd ${className}`} title={`${Math.round(ps.pct)}% off, then Illinois and ${ps.city} tax on what you pay`}>{payShareText(ps)}</span> : null;
  }
  return (
    <span className={`pp-otd ${className}`} title={`${usd(o.shelf)} on the shelf + ${usd(o.tax)} Illinois and ${o.city} tax`}>
      About <b>{usd(o.total)}</b> out the door{o.each ? <> · {usd(o.each)} each</> : null}
    </span>
  );
}
