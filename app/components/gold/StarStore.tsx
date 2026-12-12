"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MAX_STARS, STARS_COOKIE, parseStars, toggleStar } from "../../../lib/stars";
import { track } from "../../../lib/track";

function readStars(): string[] {
  try {
    const m = document.cookie.match(new RegExp(`(?:^|;\\s*)${STARS_COOKIE}=([^;]*)`));
    return parseStars(m ? m[1] : "");
  } catch {
    return [];
  }
}

function writeStars(list: string[]) {
  try {
    const maxAge = list.length ? 365 * 24 * 60 * 60 : 0;
    document.cookie = `${STARS_COOKIE}=${encodeURIComponent(list.join(","))}; path=/; max-age=${maxAge}; samesite=lax`;
  } catch {}
}

/** "Add to my stores" toggle. Saved on this phone only (a cookie), so home
 *  opens on these stores' deals next time. No account, no email. */
export default function StarStore({ slug, name, tone = "dark" }: { slug: string; name: string; tone?: "dark" | "light" }) {
  const router = useRouter();
  const [on, setOn] = useState(false);
  const [full, setFull] = useState(false);
  useEffect(() => {
    const list = readStars();
    setOn(list.includes(slug));
    setFull(!list.includes(slug) && list.length >= MAX_STARS);
  }, [slug]);

  const click = () => {
    const next = toggleStar(readStars(), slug);
    writeStars(next);
    const nowOn = next.includes(slug);
    setOn(nowOn);
    setFull(false);
    track(nowOn ? "star_add" : "star_remove", { slug });
    router.refresh();
  };

  return (
    <button
      type="button"
      className={`g-btn g-btn-sm ${tone === "dark" ? "g-btn-ghost" : "g-btn-line"} g-star${on ? " is-on" : ""}`}
      aria-pressed={on}
      aria-label={on ? `Remove ${name} from my stores` : `Add ${name} to my stores`}
      onClick={click}
      title={full ? `You can keep ${MAX_STARS} stores; adding this drops the oldest` : undefined}
    >
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path
          d="M12 3.2l2.6 5.5 6 .7-4.4 4.1 1.2 5.9L12 16.5 6.6 19.4l1.2-5.9L3.4 9.4l6-.7L12 3.2Z"
          fill={on ? "var(--g-gold, #d9ac4f)" : "none"}
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
      <span>{on ? "In my stores" : "Add to my stores"}</span>
    </button>
  );
}
