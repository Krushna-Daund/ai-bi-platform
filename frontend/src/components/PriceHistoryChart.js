"use client";
import {
  Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import SkeletonCard from "./SkeletonCard";

function PriceTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: "var(--color-bg-card)", border: "0.5px solid var(--color-border)",
      borderRadius: 8, padding: "10px 14px", fontSize: 12,
    }}>
      <p style={{ fontWeight: 600, marginBottom: 4, color: "var(--color-text)" }}>{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color || "var(--color-text-muted)" }}>
          {p.name}: ₹{Number(p.value).toLocaleString("en-IN")}
        </p>
      ))}
    </div>
  );
}

export default function PriceHistoryChart({ brand = "", data = [], dataType = "live", loading = false }) {
  if (loading) return <SkeletonCard height={280} />;
  if (!data.length) return (
    <div style={{ textAlign: "center", padding: "40px 0", color: "var(--color-text-muted)", fontSize: 13 }}>
      No price history for <strong>{brand}</strong>. Select a brand above.
    </div>
  );

  return (
    <div>
      {dataType === "simulated" && (
        <div style={{
          background: "rgba(234,179,8,0.1)", border: "0.5px solid rgba(234,179,8,0.4)",
          borderRadius: 6, padding: "6px 12px", fontSize: 11, color: "#854d0e",
          marginBottom: 8,
        }}>
          ⚠ Simulated price data — connect a real /price-history endpoint to display live trends.
        </div>
      )}
      <ResponsiveContainer width="100%" height={260}>
        <AreaChart data={data} margin={{ top: 8, right: 16, left: 10, bottom: 8 }}>
          <defs>
            <linearGradient id="areaMin" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#378ADD" stopOpacity={0.15} />
              <stop offset="95%" stopColor="#378ADD" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
          <XAxis dataKey="date" tick={{ fill: "var(--color-text-muted)", fontSize: 10 }} tickCount={7} />
          <YAxis tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}K`} tick={{ fill: "var(--color-text-muted)", fontSize: 10 }} />
          <Tooltip content={<PriceTooltip />} contentStyle={{  background: "var(--color-tooltip-bg)", border: "0.5px solid var(--color-tooltip-border)", borderRadius: "8px", color: "var(--color-tooltip-text)" , boxShadow: "none" }} cursor={{ fill: "var(--color-bg-hover)" }} />
          <Area type="monotone" dataKey="min_price" name="Min" stroke="none" fill="url(#areaMin)" fillOpacity={1} isAnimationActive={true} />
          <Area type="monotone" dataKey="max_price" name="Max" stroke="none" fill="url(#areaMin)" fillOpacity={0.5} isAnimationActive={true} />
          <Area type="monotone" dataKey="avg_price" name="Avg" stroke="#378ADD" fill="none" strokeWidth={2} dot={false} isAnimationActive={true} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

