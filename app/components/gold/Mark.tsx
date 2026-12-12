// The PuffPrice mark (Dec 2026 redraw of ChatGPT option #10): the wordmark
// sitting on an unlit pre-roll, with a few gold "deal" rays. No leaf, no bud,
// no smoke, no flame: Illinois bars leaf/bud images in cannabis advertising
// (410 ILCS 705/55-20(a)(6)); the roll stays unlit so nothing shows use.

/** The pre-roll that underlines the wordmark: thin twist at the left, the
 *  rolled end (paper spiral) at the right, tilted up a touch. */
export function PrerollRule({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 32" className={className} aria-hidden="true" preserveAspectRatio="none">
      {/* body: a fat cone, 8 units at the twist to 22 at the rolled end */}
      <path d="M7 18.5 202 5l3.4 24L7 27c-3 0-4.8-2-4.8-4.3S4 18.6 7 18.5Z" fill="var(--g-cream, #f4ead5)" />
      {/* paper seam */}
      <path d="M40 23.4l46-2.6M104 19.8l30-1.9" stroke="var(--g-forest, #10291c)" strokeOpacity=".28" strokeWidth="1.3" strokeLinecap="round" />
      {/* rolled end with the paper spiral */}
      <ellipse cx="204" cy="17" rx="7" ry="12.2" transform="rotate(-8 204 17)" fill="var(--g-gold, #d9ac4f)" />
      <path d="M204.3 17.3c1.1-.4 1.5-1.8.6-2.6-1.1-1-3-.3-3.3 1.2-.4 2 1.2 3.8 3.3 3.7 2.5-.1 4-2.6 3.6-5-.4-2.8-3.1-4.6-5.8-4"
        fill="none" stroke="var(--g-forest, #10291c)" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

/** Gold rays over the wordmark: "a deal", never fire. */
export function DealRays({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 16" className={className} aria-hidden="true">
      <g stroke="var(--g-gold, #d9ac4f)" strokeWidth="2.6" strokeLinecap="round">
        <path d="M6 14 3 9" />
        <path d="M14 11.5 12.5 4" />
        <path d="M20 11V2.5" />
        <path d="M26 11.5 27.5 4" />
        <path d="M34 14l3-5" />
      </g>
    </svg>
  );
}

/** Square icon for small places (tab icon, app icon, avatar): the pre-roll on
 *  a diagonal with rays at the rolled end. */
export function PrerollIcon({ className, bg = true }: { className?: string; bg?: boolean }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      {bg && <rect width="64" height="64" rx="14" fill="var(--g-forest, #10291c)" />}
      <g transform="rotate(-38 32 34)">
        <path d="M7 37.4c.2-1 .9-1.6 2-1.7L50 29.5l1.6 10.4L9.2 39.4C8 39.4 7.2 38.6 7 37.4Z" fill="var(--g-cream, #f4ead5)" />
        <ellipse cx="51.2" cy="34.6" rx="3.7" ry="5.4" transform="rotate(-9 51.2 34.6)" fill="var(--g-gold, #d9ac4f)" />
        <path d="M51.3 34.8c.6-.2.8-.9.3-1.3-.6-.5-1.6-.1-1.7.7-.2 1 .7 2 1.7 1.9 1.3-.1 2.1-1.3 1.9-2.6" fill="none" stroke="var(--g-forest, #10291c)" strokeWidth="1" strokeLinecap="round" />
      </g>
      <g stroke="var(--g-gold, #d9ac4f)" strokeWidth="3" strokeLinecap="round">
        <path d="M45 11.5l1.6-4.6" />
        <path d="M51.5 15.5l4.2-2.6" />
        <path d="M53.8 22.6h4.8" />
      </g>
    </svg>
  );
}

/** Header lockup: rays, wordmark, pre-roll underline. */
export function PrerollLockup() {
  return (
    <span className="g-mark">
      <DealRays className="g-mark-rays" />
      <b className="g-mark-word">PuffPrice</b>
      <PrerollRule className="g-mark-roll" />
    </span>
  );
}
