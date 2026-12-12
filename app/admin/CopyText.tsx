"use client";
// Copy-to-clipboard button for admin pages. Takes only the text to copy
// (e.g. an already-signed store link); no secrets are imported here.
import { useState } from "react";

export default function CopyText({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          window.prompt("Copy this link:", text);
        }
      }}
      style={{ border: "1px solid var(--pp-border-2)", background: "var(--pp-surface)", color: "var(--pp-ink)", borderRadius: 6, padding: "4px 10px", fontSize: "0.75rem", fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap" }}
    >
      {done ? "Copied" : label}
    </button>
  );
}
