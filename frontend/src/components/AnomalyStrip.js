"use client";
import { useState } from "react";

const SEVERITY_STYLES = {
  high:   { bg: "#fee2e2", color: "#991b1b", border: "#fca5a5" },
  medium: { bg: "#fef3c7", color: "#92400e", border: "#fcd34d" },
  low:    { bg: "#e0f2fe", color: "#075985", border: "#7dd3fc" },
};

export default function AnomalyStrip({ anomalies = [], loading = false }) {
  const [dismissed, setDismissed] = useState([]);

  const visible = anomalies.filter((_, i) => !dismissed.includes(i));

  if (loading) return (
    <div style={{ height: 36, background: "var(--color-bg-hover)", borderRadius: 8, animation: "shimmer 1.4s infinite" }} />
  );

  if (visible.length === 0) return (
    <div style={{
      padding: "8px 14px", borderRadius: 8, border: "0.5px solid var(--color-border)",
      fontSize: 12, color: "var(--color-text-muted)", background: "var(--color-bg-card)",
    }}>
      ✓ No anomalies detected
    </div>
  );

  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
      <span style={{ fontSize: 11, fontWeight: 600, color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
        Anomalies:
      </span>
      {anomalies.map((a, i) => {
        if (dismissed.includes(i)) return null;
        const s = SEVERITY_STYLES[a.severity] || SEVERITY_STYLES.low;
        return (
          <span key={i} className="anomalyWrap" style={{ position: "relative", display: "inline-block" }}>
            <span
              style={{
                display: "inline-flex", alignItems: "center", gap: 6,
                background: s.bg, color: s.color, border: `0.5px solid ${s.border}`,
                borderRadius: 20, padding: "3px 10px", fontSize: 12, fontWeight: 500,
              }}
            >
              {a.brand} — {a.anomaly_type}
              <button
                onClick={() => setDismissed((d) => [...d, i])}
                style={{ background: "none", border: "none", cursor: "pointer", color: "inherit", fontSize: 14, lineHeight: 1, padding: 0 }}
              >
                ×
              </button>
            </span>
            <span className="anomalyTooltip">
              {a.brand}: {a.anomaly_type} — value: {a.value}
            </span>
          </span>
        );
      })}
    </div>
  );
}
