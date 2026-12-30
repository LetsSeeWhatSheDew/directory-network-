"use client";

// Share a page (Dec 29, 2026, round 8: "People shouldn't have to explain
// PuffPrice to a friend. They should be able to send them today's useful
// information."). Native share sheet on phones; on desktop the link is
// copied and the button says so. Counted as share_tap with where it came from.

import { useState } from "react";
import { track } from "../../lib/track";

export default function ShareLink({
  url,
  title,
  text,
  label,
  from,
  city,
  className,
}: {
  url: string;
  title: string;
  text: string;
  label: string;
  from: string;
  city?: string | null;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function onClick(e: React.MouseEvent) {
    e.preventDefault();
    track("share_tap", { city: city ?? null, meta: { from } });
    try {
      const nav = typeof navigator !== "undefined" ? (navigator as Navigator) : null;
      if (nav && typeof nav.share === "function") {
        await nav.share({ title, text, url });
        return;
      }
      if (nav?.clipboard && typeof nav.clipboard.writeText === "function") {
        await nav.clipboard.writeText(`${text}\n${url}`);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2200);
      }
    } catch {
      // The share sheet was dismissed: nothing to do.
    }
  }

  return (
    <button type="button" className={className} onClick={onClick} aria-live="polite">
      {copied ? "Link copied" : label}
    </button>
  );
}
