// EmptyBreath — the empty state for a filter, city or store with no deals.
// Since Dec 27, 2026 one of the cast fills the gap (Dot by default, pointing
// to the next step), we say so plainly, plus one helpful next step.
// Calm, warm, a little wry. No pot puns. Styles: .pp-held in globals.css.

import Link from "next/link";
import { CastPortrait, type CastName } from "./gold/Mascot";

type Step = { href: string; label: string };

export default function EmptyBreath({
  title = "Nothing worth the drive here yet.",
  children,
  steps = [],
  className = "",
  who = "dot",
}: {
  title?: string;
  /** Dec 27, 2026: an empty spot gets a character instead of a blank (Dot points the way by default). */
  who?: CastName;
  children?: React.ReactNode;
  steps?: Step[];
  className?: string;
}) {
  return (
    <div className={`pp-held ${className}`}>
      <CastPortrait who={who} size={96} className="pp-held-cast" />
      <p className="pp-held-t">{title}</p>
      {children && <div className="pp-held-s">{children}</div>}
      {steps.length > 0 && (
        <div className="pp-held-acts">
          {steps.map((s) => (
            <Link key={s.href + s.label} href={s.href}>
              {s.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
