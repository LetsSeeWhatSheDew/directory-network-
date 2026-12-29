"use client";

import { useMemo, useState } from "react";

type Freq = "weekly" | "biweekly" | "monthly";
type Spend = "low" | "mid" | "high";
type DealHabit = "always" | "sometimes" | "never";

// Baseline: weekly + high spend + never checks deals = $15/week overpaid.
// Spec-provided numbers per combo:
//   weekly + $80+   + never = $15/wk
//   weekly + $40-80 + never = $9/wk
//   weekly + $20-40 + never = $5/wk
const WEEKLY_BY_SPEND: Record<Spend, number> = { high: 15, mid: 9, low: 5 };
const FREQ_MULT: Record<Freq, number> = { weekly: 1, biweekly: 0.5, monthly: 0.25 };
const HABIT_MULT: Record<DealHabit, number> = { always: 0.2, sometimes: 0.6, never: 1 };

export default function AlertsCalculator() {
  const [freq, setFreq] = useState<Freq | null>(null);
  const [spend, setSpend] = useState<Spend | null>(null);
  const [habit, setHabit] = useState<DealHabit | null>(null);

  const result = useMemo(() => {
    if (!freq || !spend || !habit) return null;
    const weekly = Math.max(1, Math.round(WEEKLY_BY_SPEND[spend] * FREQ_MULT[freq] * HABIT_MULT[habit]));
    const annual = weekly * 52;
    const eighths = Math.floor(annual / 40);
    return { weekly, annual, eighths };
  }, [freq, spend, habit]);

  return (
    <div style={wrap}>
      <div style={eyebrow}>Quick math</div>
      <h3 style={h3}>How much are you leaving on the table?</h3>

      <Row
        label="How often do you visit a dispensary?"
        value={freq}
        onChange={(v) => setFreq(v)}
        options={[
          { v: "weekly" as Freq, l: "Weekly" },
          { v: "biweekly" as Freq, l: "Twice a month" },
          { v: "monthly" as Freq, l: "Monthly" },
        ]}
      />
      <Row
        label="What's your typical spend per visit?"
        value={spend}
        onChange={(v) => setSpend(v)}
        options={[
          { v: "low" as Spend, l: "$20–$40" },
          { v: "mid" as Spend, l: "$40–$80" },
          { v: "high" as Spend, l: "$80+" },
        ]}
      />
      <Row
        label="Do you check for deals before you go?"
        value={habit}
        onChange={(v) => setHabit(v)}
        options={[
          { v: "always" as DealHabit, l: "Always" },
          { v: "sometimes" as DealHabit, l: "Sometimes" },
          { v: "never" as DealHabit, l: "Never" },
        ]}
      />

      {result ? (
        <div style={resultCard} aria-live="polite">
          <div style={resultBig}>
            You&apos;re probably overpaying <span style={{ color: "var(--pp-mark)", fontFamily: "var(--font-mono)", fontWeight: 500, letterSpacing: "-.03em" }}>~${result.weekly}/week</span>
          </div>
          <div style={resultSmall}>
            That&apos;s <strong>${result.annual}/year</strong>
            {result.eighths > 0 && <> — enough for <strong>{result.eighths} free eighth{result.eighths === 1 ? "" : "s"}</strong></>}.
          </div>
          <div style={{ ...resultSmall, opacity: 0.75, fontSize: 12 }}>A rough estimate from your answers, not your real savings.</div>
          <button
            type="button"
            onClick={() => {
              try {
                const w = window;
                if (typeof w.gtag === "function") w.gtag("event", "calculator_cta", { weekly: result.weekly });
              } catch {}
              const card = document.querySelector(".tier");
              card?.scrollIntoView({ behavior: "smooth", block: "center" });
            }}
            style={cta}
          >
            Get the free Monday deals email →
          </button>
        </div>
      ) : (
        <div style={{ fontSize: ".82rem", color: "var(--pp-muted)", fontFamily: "var(--font-body)" }}>
          Pick all three to see your number.
        </div>
      )}
    </div>
  );
}

function Row<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { v: T; l: string }[];
  value: T | null;
  onChange: (v: T) => void;
}) {
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={rowLabel}>{label}</div>
      <div style={pillRow}>
        {options.map((o) => {
          const active = value === o.v;
          return (
            <button
              key={o.v}
              type="button"
              onClick={() => onChange(o.v)}
              style={{ ...pill, ...(active ? pillActive : {}) }}
            >
              {o.l}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const wrap: React.CSSProperties = {
  background: "var(--pp-surface)",
  border: "1px solid var(--pp-border)",
  borderRadius: 16,
  padding: 24,
  marginTop: 12,
};
const eyebrow: React.CSSProperties = {
  fontSize: ".7rem",
  fontWeight: 700,
  letterSpacing: ".14em",
  textTransform: "uppercase",
  color: "var(--pp-signal)",
  fontFamily: "var(--font-body)",
  marginBottom: 6,
};
const h3: React.CSSProperties = {
  fontSize: "1.3rem",
  fontWeight: 700,
  letterSpacing: "-.02em",
  marginBottom: 18,
  lineHeight: 1.2,
};
const rowLabel: React.CSSProperties = {
  fontSize: ".88rem",
  fontWeight: 700,
  color: "var(--pp-ink)",
  fontFamily: "var(--font-body)",
  marginBottom: 8,
};
const pillRow: React.CSSProperties = { display: "flex", gap: 8, flexWrap: "wrap" };
const pill: React.CSSProperties = {
  padding: "9px 16px",
  border: "1px solid var(--pp-border)",
  borderRadius: 100,
  background: "var(--pp-surface)",
  color: "var(--pp-body)",
  cursor: "pointer",
  fontFamily: "var(--font-body)",
  fontSize: ".86rem",
  fontWeight: 500,
  transition: "transform calc(150ms * var(--pp-pace)), opacity calc(150ms * var(--pp-pace))",
};
const pillActive: React.CSSProperties = {
  background: "var(--pp-btn)",
  borderColor: "var(--pp-btn-border)",
  color: "var(--pp-btn-fg)",
  fontWeight: 700,
};
const resultCard: React.CSSProperties = {
  marginTop: 12,
  padding: "22px",
  background: "var(--pp-haze)",
  border: "1px solid var(--pp-haze-border)",
  borderRadius: 14,
  textAlign: "center",
};
const resultBig: React.CSSProperties = {
  fontSize: "1.4rem",
  fontWeight: 700,
  color: "var(--pp-ink)",
  fontFamily: "var(--font-body)",
  letterSpacing: "-.02em",
  marginBottom: 8,
  lineHeight: 1.3,
};
const resultSmall: React.CSSProperties = {
  fontSize: ".95rem",
  color: "var(--pp-body)",
  fontFamily: "var(--font-body)",
  marginBottom: 16,
  lineHeight: 1.5,
};
const cta: React.CSSProperties = {
  background: "var(--pp-btn)",
  color: "var(--pp-btn-fg)",
  border: "1px solid var(--pp-btn-border)",
  borderRadius: 14,
  padding: "11px 20px",
  fontFamily: "var(--font-body)",
  fontWeight: 700,
  fontSize: ".92rem",
  cursor: "pointer",
};
