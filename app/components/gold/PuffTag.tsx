// app/components/gold/PuffTag.tsx: the Puff Price tag, one look everywhere
// (Matthew Dec 29, 2026: "Choose your shit, click the thing, and then we
// provide them with their 'Puff Price'"; the tag "stitches the brand name into
// the experience"). Two parts like a ticket stub: "Your Puff Price" on the
// dark side, the number and a short note on the cream side. "stub" stacks the
// two parts for narrow price columns (budget rows). No hooks, no server-only
// imports: safe in server and client components alike.
import { brand } from "../../../lib/brand";

export function OtdTag({
  value,
  note,
  tone = "cream",
  size = "sm",
  stub = false,
  className = "",
  title,
}: {
  value: string;
  note?: string | null;
  tone?: "cream" | "forest";
  size?: "sm" | "md";
  stub?: boolean;
  className?: string;
  title?: string;
}) {
  return (
    <span className={`g-otdtag g-otdtag-${tone} g-otdtag-${size}${stub ? " g-otdtag-stub" : ""} ${className}`} title={title}>
      <span className="g-otdtag-k">{brand.otd.tag}</span>
      <span className="g-otdtag-v">
        <b>{value}</b>
        {note && <small>{note}</small>}
      </span>
    </span>
  );
}
