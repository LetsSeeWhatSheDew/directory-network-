"use client";
// Status picker for one listing claim. Posts to /api/admin/claims/[id]
// (admin cookie required). Sends no email.
import { useState } from "react";

const STATUSES = ["pending", "contacted", "approved", "rejected"];

export default function ClaimStatusPicker({ id, status }: { id: string; status: string }) {
  const [value, setValue] = useState(status);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <select
        aria-label="Claim status"
        value={value}
        disabled={busy}
        onChange={async (e) => {
          const next = e.target.value;
          const prev = value;
          setValue(next);
          setBusy(true);
          setMsg(null);
          try {
            const res = await fetch(`/api/admin/claims/${id}`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ status: next }),
            });
            const body = await res.json().catch(() => ({}));
            if (!res.ok) {
              setValue(prev);
              setMsg(body.error ?? `HTTP ${res.status}`);
            } else setMsg("Saved");
          } catch (err) {
            setValue(prev);
            setMsg((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
        style={{ padding: "4px 6px", borderRadius: 6, border: "1px solid var(--pp-border-2)", fontSize: "0.8rem" }}
      >
        {(STATUSES.includes(value) ? STATUSES : [value, ...STATUSES]).map((s) => (
          <option key={s} value={s}>{s}</option>
        ))}
      </select>
      {msg && <span style={{ fontSize: "0.7rem", color: msg === "Saved" ? "var(--pp-mark)" : "#b91c1c" }}>{msg}</span>}
    </div>
  );
}
