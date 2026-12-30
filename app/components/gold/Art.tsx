// Gold Leaf art: the signature mark and hand-drawn category pictures.
// Everything here is SVG drawn in code. Colors come from CSS variables so one
// palette rules all. (The Dec 14 mascot and spot icons are raster art from
// public/brand/mascot/, used through ./Mascot.tsx; they are AI drafts until
// an illustrator redraws them.)
//
// Dec 12, 2026: the signature is now the unlit pre-roll with gold "deal" rays
// (Matthew's pick, option #10). The cannabis leaf is gone: Illinois bars leaf
// and bud images in cannabis advertising (410 ILCS 705/55-20(a)(6)). The
// component keeps its old name and props so every page switched at once.

/** The signature mark, drawn large: an unlit pre-roll on a diagonal with
 *  rays at its rolled end. `tone` picks the treatment. */
export function Leaf({
  tone = "gold",
  className,
  title,
}: {
  tone?: "gold" | "line" | "cream" | "ghost";
  className?: string;
  title?: string;
}) {
  const id = `pr-${tone}`;
  const body =
    tone === "gold" ? `url(#${id})` : tone === "cream" ? "var(--g-cream)" : tone === "ghost" ? "currentColor" : "none";
  const end = tone === "gold" ? "#b3812c" : tone === "cream" ? "var(--g-gold)" : tone === "ghost" ? "currentColor" : "none";
  const line = tone === "line" ? "var(--g-gold)" : "none";
  const ray = tone === "ghost" ? "currentColor" : "var(--g-gold)";
  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      {tone === "gold" && (
        <defs>
          <linearGradient id={id} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#f8e3a1" />
            <stop offset=".55" stopColor="#e6c272" />
            <stop offset="1" stopColor="#d9ac4f" />
          </linearGradient>
        </defs>
      )}
      <g transform="rotate(-40 50 54)">
        <path
          d="M8 57.4c.3-1.7 1.5-2.7 3.3-2.9L80 44.6l2.6 17.3L11.6 60.9c-2 0-3.4-1.4-3.6-3.5Z"
          fill={body}
          stroke={line}
          strokeWidth={tone === "line" ? 2 : 0}
          strokeLinejoin="round"
        />
        <ellipse cx="81.3" cy="53.2" rx="5.2" ry="8.8" transform="rotate(-9 81.3 53.2)" fill={end} stroke={line} strokeWidth={tone === "line" ? 2 : 0} />
        {tone !== "line" && (
          <path
            d="M81.5 53.5c.8-.3 1.1-1.3.4-1.8-.8-.7-2.2-.2-2.4.9-.3 1.4.9 2.7 2.4 2.6 1.8-.1 2.9-1.9 2.6-3.6-.3-2-2.3-3.3-4.2-2.9"
            fill="none"
            stroke={tone === "gold" ? "rgba(40,28,8,.55)" : "rgba(0,0,0,.25)"}
            strokeWidth={1.3}
            strokeLinecap="round"
          />
        )}
      </g>
      <g stroke={ray} strokeWidth={4.2} strokeLinecap="round">
        <path d="M71 10.5l2.4-7" />
        <path d="M81.5 16l6.6-4.4" />
        <path d="M86 27h8" />
      </g>
    </svg>
  );
}

/** Small mark for tight spots (footer wordmark). */
export function LeafMark({ className }: { className?: string }) {
  return <Leaf tone="gold" className={className} />;
}

type ArtProps = { className?: string };
const S = { fill: "none", stroke: "currentColor", strokeWidth: 2.4, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

/** Flower: a sealed eighth jar, labelled 3.5g. Illinois bars leaf and bud
 *  images in cannabis advertising (410 ILCS 705/55-20(a)(6)), so flower is
 *  shown as the jar it's sold in, never the plant. */
export function BudArt({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect {...S} x="19" y="7" width="26" height="9" rx="2.5" fill="var(--g-art-leaf)" />
      <path {...S} d="M17 16h30v35a7 7 0 0 1-7 7H24a7 7 0 0 1-7-7V16Z" fill="var(--g-art-body)" />
      <rect {...S} x="21" y="27" width="22" height="16" rx="2" fill="var(--g-art-fill)" />
      <path d="M26 35h12M28 39h8" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" />
      <path d="M42 21v4" stroke="var(--g-art-hair)" strokeWidth={2} strokeLinecap="round" />
    </svg>
  );
}

/** A cart on a slim battery, oil level showing. */
export function VapeArt({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <path {...S} d="M28 5h8l1 6H27l1-6Z" fill="var(--g-art-leaf)" />
      <rect {...S} x="25" y="11" width="14" height="20" rx="3" />
      <path d="M26.5 20h11v8.5a1.5 1.5 0 0 1-1.5 1.5h-8a1.5 1.5 0 0 1-1.5-1.5V20Z" fill="var(--g-art-fill)" stroke="none" />
      <path {...S} d="M32 13v16" strokeWidth={1.6} />
      <rect {...S} x="24" y="31" width="16" height="4" rx="1" />
      <rect {...S} x="25" y="35" width="14" height="24" rx="4" fill="var(--g-art-body)" />
      <circle cx="32" cy="42" r="1.8" fill="var(--g-art-hair)" stroke="none" />
      <path {...S} d="M44 14c3 2 3 6 0 8M47 11c5 4 5 11 0 15" strokeWidth={1.8} opacity=".7" />
    </svg>
  );
}

/** Two sugared gummies, one tipped over. Squares, not cartoon animals. */
export function GummyArt({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect {...S} x="9" y="26" width="24" height="24" rx="7" transform="rotate(-12 21 38)" fill="var(--g-art-leaf)" />
      <rect {...S} x="29" y="18" width="26" height="26" rx="8" transform="rotate(10 42 31)" fill="var(--g-art-fill)" />
      <g fill="currentColor" stroke="none">
        <circle cx="36" cy="25" r="1.3" />
        <circle cx="45" cy="27" r="1.3" />
        <circle cx="40" cy="34" r="1.3" />
        <circle cx="49" cy="37" r="1.3" />
        <circle cx="16" cy="36" r="1.2" />
        <circle cx="23" cy="42" r="1.2" />
        <circle cx="14" cy="45" r="1.2" />
      </g>
      <path {...S} d="M8 56h48" strokeWidth={1.8} opacity=".5" />
    </svg>
  );
}

/** A small jar with a glossy dab and its tool. */
export function DabArt({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <path {...S} d="M22 26c2-8 8-13 12-12 5 1 7 7 4 12" fill="var(--g-art-fill)" />
      <path d="M28 20c1-2 3-3 5-3" stroke="#fff6d6" strokeWidth={2} fill="none" strokeLinecap="round" opacity=".85" />
      <rect {...S} x="15" y="26" width="34" height="8" rx="3" fill="var(--g-art-leaf)" />
      <path {...S} d="M17 34h30v16a7 7 0 0 1-7 7H24a7 7 0 0 1-7-7V34Z" fill="var(--g-art-body)" />
      <path {...S} d="M22 42h20" strokeWidth={1.6} opacity=".6" />
      <path {...S} d="M44 8 55 20" />
      <path d="M53.5 18.5 57 22" stroke="var(--g-art-hair)" strokeWidth={3} strokeLinecap="round" />
    </svg>
  );
}

/** Everything: a torn coupon (no plant imagery; see BudArt). */
export function AllArt({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <path {...S} d="M12 16H52a4 4 0 0 1 4 4V28a4 4 0 0 0 0 8V44a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4V36a4 4 0 0 0 0-8V20a4 4 0 0 1 4-4Z" fill="var(--g-art-fill)" />
      <path d="M22 20v24" stroke="currentColor" strokeWidth={1.8} strokeDasharray="2.4 3" strokeLinecap="round" />
      <path {...S} d="M30 26h16M30 32h16M30 38h10" strokeWidth={2.2} />
    </svg>
  );
}

/** The deal picture on every card (Dec 30, 2026 art build): the 1950s drawn
 *  objects from Matthew's clean sheet replace the code-drawn pictures of the same
 *  things. Flower and pre-rolls are the jar they're sold in; a storewide percent
 *  deal is the % tag; anything else is the shopping bag. Raster art, so it sits
 *  in a cream circle wherever the card is forest (gold.css .g-obj). */
const OBJECTS: Record<string, { src: string; w: number; h: number }> = {
  jar: { src: "/brand/mascot/objects/jar.webp", w: 183, h: 192 },
  vape: { src: "/brand/mascot/objects/vape.webp", w: 160, h: 192 },
  gummies: { src: "/brand/mascot/objects/gummies.webp", w: 172, h: 192 },
  dab: { src: "/brand/mascot/objects/dab.webp", w: 172, h: 192 },
  bag: { src: "/brand/mascot/objects/bag.webp", w: 191, h: 192 },
  pct: { src: "/brand/mascot/objects/pct.webp", w: 192, h: 188 },
};
export function objectFor(category: string | null | undefined, percent = false): keyof typeof OBJECTS {
  switch ((category || "").toLowerCase()) {
    case "flower":
    case "pre-rolls":
    case "prerolls":
    case "pre-roll":
    case "preroll":
      return "jar";
    case "vapes":
    case "vape":
      return "vape";
    case "edibles":
    case "edible":
      return "gummies";
    case "concentrate":
    case "concentrates":
      return "dab";
    default: {
      // The % tag means a storewide percent deal: a percent deal with no product type.
      const c = (category || "").toLowerCase();
      return percent && (!c || c === "all" || c === "other" || c === "storewide") ? "pct" : "bag";
    }
  }
}
export function CategoryArt({ category, className, percent = false, eager = false }: { category: string | null | undefined; className?: string; percent?: boolean; eager?: boolean }) {
  const o = OBJECTS[objectFor(category, percent)];
  return (
    // eslint-disable-next-line @next/next/no-img-element -- small, pre-sized webp art
    <img src={o.src} alt="" aria-hidden="true" width={o.w} height={o.h} loading={eager ? "eager" : "lazy"} decoding="async" className={`g-obj${className ? ` ${className}` : ""}`} />
  );
}

/** Film-grain overlay so flat color reads like ink on paper. */
export function Grain() {
  return <span className="g-grain" aria-hidden="true" />;
}
