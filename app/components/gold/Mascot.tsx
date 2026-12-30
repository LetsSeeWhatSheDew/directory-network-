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

/** The cast (Dec 27, 2026; Matthew: "it doesn't always have to be the one guy with a
 *  thumbs up... I want it to feel fun and fresh"). Each character has one job, so
 *  the art always means something:
 *  - Deal Guy (thumbs up): "found it".   - Dot (wink + point): "look here".
 *  - The Emcee (presenting): "introducing". - Pops (two thumbs): "checked it".
 *  - Tip Gal (finger up): tips and alerts.
 *  Tip Gal is the cat-eye woman from Matthew's Dec 27 sheet (same hand as the rest).
 *  Only one character per page. The home hero rotates the first four by the
 *  Central Illinois date, so it changes daily and stays the same all day. */
export const CAST = {
  dealguy: { src: "/brand/mascot/deal-guy.webp", w: 481, h: 417, alt: "The PuffPrice Deal Guy giving a thumbs up",
    found: (c: string, near = false) => `Pal, here's my top pick ${near ? "near" : "in"} ${c} today.`,
    none: "Nothing worth the drive yet. I'll look again in the morning." },
  dot: { src: "/brand/mascot/dot.webp", w: 480, h: 392, alt: "Dot from PuffPrice, winking and pointing",
    found: (c: string, near = false) => `Psst. Over here: today's top pick ${near ? "near" : "in"} ${c}.`,
    none: "Nothing worth pointing at yet. Check back tomorrow, hon." },
  emcee: { src: "/brand/mascot/emcee.webp", w: 480, h: 382, alt: "The PuffPrice Emcee presenting today's deal",
    found: (c: string, near = false) => `Presenting: today's top pick ${near ? "near" : "in"} ${c}.`,
    none: "The show starts tomorrow morning. Nothing worth the drive yet." },
  pops: { src: "/brand/mascot/pops.webp", w: 480, h: 383, alt: "Pops from PuffPrice giving two thumbs up",
    found: (c: string, near = false) => `Checked it myself. Top pick ${near ? "near" : "in"} ${c} today.`,
    none: "Nothing I'd send you out for yet, kid. Tomorrow." },
} as const;
export type CastName = keyof typeof CAST;
export const HERO_ROTATION: readonly CastName[] = ["dealguy", "dot", "emcee", "pops"];

/** Today's host, by the Central Illinois calendar date (same all day, new each day). */
export function hostOfDay(now: Date = new Date()): CastName {
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" }).format(now);
  const day = Math.floor(Date.parse(`${ymd}T00:00:00Z`) / 86_400_000);
  return HERO_ROTATION[((day % HERO_ROTATION.length) + HERO_ROTATION.length) % HERO_ROTATION.length];
}

/** A small round portrait of one character, in a cream medallion with a gold
 *  ring. For empty states and page bands. Decorative unless `alt` is given. */
export function CastPortrait({ who, size = 104, alt = "", className, eager = false }: { who: CastName; size?: number; alt?: string; className?: string; eager?: boolean }) {
  const c = CAST[who];
  return (
    <span className={`g-cast${className ? ` ${className}` : ""}`} style={{ width: size, height: size }} data-cast={who}>
      <img src={c.src} alt={alt} aria-hidden={alt ? undefined : true} width={c.w} height={c.h} loading={eager ? "eager" : "lazy"} decoding="async" />
    </span>
  );
}

/** The home page hero: today's host. No line = no speech bubble (Dec 30, 2026: the ticket beside it already
 *  says "top pick"; the bubble only speaks when there's no deal to show). */
export function DealGuyPitch({ line, who = "dealguy" }: { line?: string | null; who?: CastName }) {
  const c = CAST[who];
  return (
    <div className={line ? "g-pitch" : "g-pitch g-pitch-quiet"} data-host={who}>
      <img
        className="g-pitch-guy"
        src={c.src}
        alt={c.alt}
        width={c.w}
        height={c.h}
        fetchPriority="high"
        decoding="async"
      />
      {line ? <p className="g-pitch-say">{line}</p> : null}
    </div>
  );
}

/** The wink seal: a trust stamp. It appears only on a deal we read on the store's
 *  own site today (see checkedToday in Kit.tsx), so shoppers can learn to look for it. */
export function DealGuySeal() {
  return (
    <span className="g-seal" title="Checked on the store's own site today" role="img" aria-label="PuffPrice seal: checked on the store's own site today">
      <img src="/brand/mascot/icons/wink.webp" alt="" aria-hidden="true" width={64} height={64} decoding="async" />
    </span>
  );
}

/** Option C: the Tip Gal, a 1950s newspaper-ad panel. */
export function TipGal({ tip, small, compact = false }: { tip: ReactNode; small?: ReactNode; compact?: boolean }) {
  return (
    <figure className={`g-tipgal${compact ? " g-tipgal-compact" : ""}`}>
      <img src="/brand/mascot/tip-gal.webp" alt="The PuffPrice Tip Gal with a tip" width={480} height={384} loading="lazy" decoding="async" />
      <figcaption>
        <span className="g-tipgal-say">{tip}</span>
        {small && <small>{small}</small>}
      </figcaption>
    </figure>
  );
}
