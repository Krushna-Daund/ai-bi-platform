"use client";
import { useState, useEffect, useCallback } from "react";
import SkeletonCard from "./SkeletonCard";

export default function InsightCard({ title, topic, onRefresh }) {
  const [insight, setInsight] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const fetchInsight = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/backend/ai/market-insight", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "AI error");
      setInsight(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [topic]);

  // Auto-fetch on mount securely via useEffect
  useEffect(() => {
    if (!insight) {
      fetchInsight();
    }
  }, [fetchInsight, insight]);

  const confidence = insight ? ((insight.brands_analyzed || 23) > 10 ? "High" : "Medium") : null;

  return (
    <div style={{
      background: "var(--color-bg-card)", border: "0.5px solid var(--color-border)",
      borderRadius: 12, padding: 16, display: "flex", flexDirection: "column", gap: 10,
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
        <h4 style={{ fontSize: 13, fontWeight: 600, color: "var(--color-text)", lineHeight: 1.3 }}>{title}</h4>
        {confidence && (
          <span style={{
            fontSize: 10, fontWeight: 700, borderRadius: 20, padding: "2px 8px", flexShrink: 0,
            background: confidence === "High" ? "#dcfce7" : "#fef9c3",
            color: confidence === "High" ? "#166534" : "#854d0e",
            border: `0.5px solid ${confidence === "High" ? "#86efac" : "#fde047"}`,
          }}>{confidence}</span>
        )}
      </div>

      {loading && <SkeletonCard height={60} />}
      {error && <p style={{ fontSize: 12, color: "#ef4444" }}>⚠ {error}</p>}
      {insight && !loading && (
        <p style={{ fontSize: 12, color: "var(--color-text-muted)", lineHeight: 1.6, flex: 1 }}>
          {insight.insight || insight.answer}
        </p>
      )}

      <button
        onClick={fetchInsight}
        disabled={loading}
        style={{
          alignSelf: "flex-end", fontSize: 11, fontWeight: 600,
          background: "var(--color-bg-hover)", border: "0.5px solid var(--color-border)",
          borderRadius: 6, padding: "4px 12px", cursor: "pointer",
          color: "var(--color-text-muted)", transition: "background 0.15s",
        }}
      >
        {loading ? "..." : "↺ Refresh"}
      </button>
    </div>
  );
}
