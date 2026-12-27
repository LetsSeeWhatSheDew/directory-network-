"use client";
// Small square store image with a monogram fallback (no broken-image icons).
import { useEffect, useRef, useState } from "react";

export default function StoreAvatar({ src, name, size = 44 }: { src: string | null; name: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  // SSR'd <img> can fail before hydration attaches onError — check once mounted.
  useEffect(() => {
    const el = ref.current;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads browser-only state (storage/DOM) after hydration
    if (el && el.complete && el.naturalWidth === 0) setFailed(true);
  }, [src]);
  const initials = (name || "?").replace(/[^A-Za-z0-9 ]/g, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
  const box: React.CSSProperties = {
    width: size, height: size, flex: `0 0 ${size}px`, borderRadius: 10, overflow: "hidden",
    border: "1px solid var(--pp-border)", background: "var(--pp-best-tint)", display: "flex",
    alignItems: "center", justifyContent: "center",
  };
  // Our own logo files (lib/storeImage): shown as the store's mark in gold on
  // forest, the same look as the deal cards (Dec 27, 2026, Gold Leaf "mark" style).
  const own = src && !failed ? src.match(/^\/logos\/([a-z0-9-]+)\.webp$/) : null;
  if (own) {
    return (
      <span aria-hidden="true" style={{ ...box, background: "#10291c", border: "1px solid #10291c" }}>
        <span
          style={{
            width: "62%", height: "62%", background: "#d9ac4f",
            WebkitMask: `url(/logos/mark/${own[1]}.webp) center / contain no-repeat`,
            mask: `url(/logos/mark/${own[1]}.webp) center / contain no-repeat`,
          }}
        />
      </span>
    );
  }
  if (!src || failed) {
    return (
      <span aria-hidden="true" style={{ ...box, color: "var(--pp-mark)", fontFamily: "var(--font-body)", fontWeight: 700, fontSize: size * 0.36 }}>
        {initials}
      </span>
    );
  }
  return (
    <span style={{ ...box, background: "#fff" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={ref} src={src} alt="" referrerPolicy="no-referrer" width={size} height={size} loading="lazy" decoding="async" onError={() => setFailed(true)} style={{ width: "100%", height: "100%", objectFit: "contain" }} />
    </span>
  );
}
