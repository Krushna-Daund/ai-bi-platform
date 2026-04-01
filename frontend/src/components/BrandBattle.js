"use client";
import { useState } from "react";
import {
  PolarAngleAxis, PolarGrid, Radar, RadarChart, ResponsiveContainer, Tooltip,
} from "recharts";
import SkeletonCard from "./SkeletonCard";

const METRICS = [
  { key: "avg_price",       label: "Price",       higher_is_better: false, scale: (v) => Math.max(0, 100 - v / 2000) },
  { key: "avg_rating",      label: "Rating",      higher_is_better: true,  scale: (v) => (v / 5) * 100 },
  { key: "product_count",   label: "Volume",      higher_is_better: true,  scale: (v) => Math.min(100, v * 5) },
  { key: "value_score",     label: "Value",       higher_is_better: true,  scale: (v) => Math.min(100, v * 20) },
  { key: "sentiment_score", label: "Sentiment",   higher_is_better: true,  scale: (v) => v },
];

function MetricRow({ label, a, b, winnerA }) {
  const fmtA = typeof a === "number" && a > 1000 ? `₹${a.toLocaleString("en-IN")}` : typeof a === "number" ? a.toFixed(1) : a;
  const fmtB = typeof b === "number" && b > 1000 ? `₹${b.toLocaleString("en-IN")}` : typeof b === "number" ? b.toFixed(1) : b;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 80px 1fr", alignItems: "center", gap: 8, padding: "7px 0", borderBottom: "0.5px solid var(--color-border)" }}>
      <div style={{ textAlign: "right", fontSize: 13, color: "var(--color-text)", fontWeight: winnerA === true ? 700 : 400 }}>
        {fmtA} {winnerA === true && <span style={{ background: "#dcfce7", color: "#166534", border: "0.5px solid #86efac", borderRadius: 20, padding: "1px 6px", fontSize: 10, fontWeight: 700, marginLeft: 4 }}>W</span>}
      </div>
      <div style={{ textAlign: "center", fontSize: 11, fontWeight: 600, color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>{label}</div>
      <div style={{ textAlign: "left", fontSize: 13, color: "var(--color-text)", fontWeight: winnerA === false ? 700 : 400 }}>
        {winnerA === false && <span style={{ background: "#dcfce7", color: "#166534", border: "0.5px solid #86efac", borderRadius: 20, padding: "1px 6px", fontSize: 10, fontWeight: 700, marginRight: 4 }}>W</span>}
        {fmtB}
      </div>
    </div>
  );
}

export default function BrandBattle({ brands = [], loading = false }) {
  const [brandA, setBrandA] = useState("");
  const [brandB, setBrandB] = useState("");
  const [battle, setBattle] = useState(null);
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState("");

  async function fetchBattle() {
    if (!brandA || !brandB || brandA === brandB) return;
    setFetching(true);
    setError("");
    try {
      const res = await fetch(`/api/backend/competitor/brand-battle?brand_a=${encodeURIComponent(brandA)}&brand_b=${encodeURIComponent(brandB)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Error");
      setBattle(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setFetching(false);
    }
  }

  const radarData = battle ? METRICS.map((m) => ({
    metric: m.label,
    A: Math.round(m.scale(battle.brand_a[m.key] ?? 0)),
    B: Math.round(m.scale(battle.brand_b[m.key] ?? 0)),
  })) : [];

  if (loading) return <SkeletonCard height={300} />;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Brand selectors */}
      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <select value={brandA} onChange={(e) => setBrandA(e.target.value)} style={{ flex: 1, padding: "8px 10px", borderRadius: 8, border: "0.5px solid var(--color-border)", background: "var(--color-bg-card)", color: "var(--color-text)", fontSize: 13 }}>
          <option value="">Select Brand A</option>
          {brands.map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
        <span style={{ fontWeight: 700, color: "var(--color-text-muted)" }}>vs</span>
        <select value={brandB} onChange={(e) => setBrandB(e.target.value)} style={{ flex: 1, padding: "8px 10px", borderRadius: 8, border: "0.5px solid var(--color-border)", background: "var(--color-bg-card)", color: "var(--color-text)", fontSize: 13 }}>
          <option value="">Select Brand B</option>
          {brands.map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
        <button onClick={fetchBattle} disabled={!brandA || !brandB || brandA === brandB || fetching} style={{ padding: "8px 18px", borderRadius: 8, border: "none", background: "var(--color-accent)", color: "#fff", fontWeight: 600, fontSize: 13, cursor: "pointer" }}>
          {fetching ? "..." : "Compare"}
        </button>
      </div>

      {error && <p style={{ color: "#ef4444", fontSize: 12 }}>⚠ {error}</p>}

      {battle && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          {/* Metric table */}
          <div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 80px 1fr", gap: 8, marginBottom: 8 }}>
              <div style={{ textAlign: "right", fontWeight: 700, fontSize: 14, color: "#378ADD" }}>{battle.brand_a.brand}</div>
              <div />
              <div style={{ fontWeight: 700, fontSize: 14, color: "#1D9E75" }}>{battle.brand_b.brand}</div>
            </div>
            <MetricRow label="Price" a={battle.brand_a.avg_price} b={battle.brand_b.avg_price} winnerA={battle.winner_price === battle.brand_a.brand} />
            <MetricRow label="Rating" a={battle.brand_a.avg_rating} b={battle.brand_b.avg_rating} winnerA={battle.winner_rating === battle.brand_a.brand} />
            <MetricRow label="Products" a={battle.brand_a.product_count} b={battle.brand_b.product_count} winnerA={battle.winner_volume === battle.brand_a.brand} />
            <MetricRow label="Value" a={battle.brand_a.value_score} b={battle.brand_b.value_score} winnerA={battle.winner_value === battle.brand_a.brand} />
            <MetricRow label="Sentiment" a={battle.brand_a.sentiment_score} b={battle.brand_b.sentiment_score} winnerA={battle.winner_sentiment === battle.brand_a.brand} />
          </div>
          {/* Radar chart */}
          <div>
            <ResponsiveContainer width="100%" height={220}>
              <RadarChart data={radarData}>
                <PolarGrid stroke="var(--color-border)" />
                <PolarAngleAxis dataKey="metric" tick={{ fill: "var(--color-text-muted)", fontSize: 10 }} />
                <Radar name={battle.brand_a.brand} dataKey="A" stroke="#378ADD" fill="#378ADD" fillOpacity={0.25} />
                <Radar name={battle.brand_b.brand} dataKey="B" stroke="#1D9E75" fill="#1D9E75" fillOpacity={0.25} />
                <Tooltip contentStyle={{  background: "var(--color-tooltip-bg)", border: "0.5px solid var(--color-tooltip-border)", borderRadius: "8px", color: "var(--color-tooltip-text)" , boxShadow: "none" }} cursor={{ fill: "var(--color-bg-hover)" }} />
              </RadarChart>
            </ResponsiveContainer>
            <div style={{ display: "flex", justifyContent: "center", gap: 16, fontSize: 11, marginTop: 4 }}>
              <span style={{ color: "#378ADD" }}>● {battle.brand_a.brand}</span>
              <span style={{ color: "#1D9E75" }}>● {battle.brand_b.brand}</span>
            </div>
          </div>
        </div>
      )}

      {!battle && !fetching && (
        <div style={{ textAlign: "center", padding: "24px 0", color: "var(--color-text-muted)", fontSize: 13 }}>
          Select two brands above to start the comparison.
        </div>
      )}
    </div>
  );
}

