// The Deal Guy, the Tip Gal and the spot icons (Dec 14, 2026, Matthew's pick:
// the 1950s ad-man direction, options A + B + C together).
// Direction, rules and sources: docs/brand/2026-12-14-mascot-direction.md.
//
// Rules that keep this legal and on-brand:
// - No leaf, bud, smoke, matches or lighters anywhere in this art.
// - Adults only. The characters are grown-ups in 1950s ad style.
// - The art carries no text; words are set in code.
// - Spot icons have transparent backgrounds and light fills, so they sit
//   on cream. On forest, put them in a cream medallion (.g-band-art).

/* eslint-disable @next/next/no-img-element -- small, pre-sized webp art */
import type { ReactNode } from "react";

export const SPOTS = [
  "arrow",
  "binoculars",
  "clipboard",
  "coins",
  "compass",
  "coupon",
  "divider",
  "flourish",
  "glass",
  "palm",
  "pin",
  "point",
  "ribbon",
  "seal",
  "shield",
  "sparkle",
  "storefront",
  "sunrise",
  "tag",
  "thumb",
  "ting",
  "wink",
] as const;
export type SpotName = (typeof SPOTS)[number];

/** One hand-inked spot icon. Decorative unless given alt text. `eager` for
 *  icons above the fold (the page band), so they paint with the page. */
export function Spot({ name, size = 56, className, alt = "", eager = false }: { name: SpotName; size?: number; className?: string; alt?: string; eager?: boolean }) {
  return (
    <img
      src={`/brand/mascot/icons/${name}.webp`}
      alt={alt}
      aria-hidden={alt ? undefined : true}
      width={size}
      height={size}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      className={`g-spot${className ? ` ${className}` : ""}`}
    />
  );
}

/** Option A: the Deal Guy pitching from the home page hero. */
export function DealGuyPitch({ line }: { line: string }) {
  return (
    <div className="g-pitch">
      <img
        className="g-pitch-guy"
        src="/brand/mascot/deal-guy.webp"
        alt="The PuffPrice Deal Guy giving a thumbs up"
        width={481}
        height={417}
        fetchPriority="high"
        decoding="async"
      />
      <p className="g-pitch-say">{line}</p>
    </div>
  );
}

/** Option B: the Deal Guy's wink as the "approved" seal on the #1 deal. */
export function DealGuySeal() {
  return (
    <span className="g-seal" title="Deal Guy approved: the biggest saving we found">
      <img src="/brand/mascot/icons/wink.webp" alt="" aria-hidden="true" width={64} height={64} decoding="async" />
    </span>
  );
}

/** Option C: the Tip Gal, a 1950s newspaper-ad panel. */
export function TipGal({ tip, small, compact = false }: { tip: ReactNode; small?: ReactNode; compact?: boolean }) {
  return (
    <figure className={`g-tipgal${compact ? " g-tipgal-compact" : ""}`}>
      <img src="/brand/mascot/tip-gal.webp" alt="The PuffPrice Tip Gal with a tip" width={479} height={419} loading="lazy" decoding="async" />
      <figcaption>
        <span className="g-tipgal-say">{tip}</span>
        {small && <small>{small}</small>}
      </figcaption>
    </figure>
  );
}
