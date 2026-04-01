"use client";
import {
  Cell, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis,
} from "recharts";
import SkeletonCard from "./SkeletonCard";

const QUADRANT_COLORS = {
  "Premium":       "#378ADD",
  "Value Leader":  "#1D9E75",
  "Overpriced":    "#D85A30",
  "Budget":        "#888780",
};

function BubbleTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload;
  if (!d) return null;
  return (
    <div style={{
      background: "var(--color-bg-card)", border: "0.5px solid var(--color-border)",
      borderRadius: 8, padding: "10px 14px", fontSize: 12, color: "var(--color-text)",
      boxShadow: "0 4px 16px rgba(0,0,0,0.1)",
    }}>
      <p style={{ fontWeight: 700, marginBottom: 4 }}>{d.brand}</p>
      <p>Price: ₹{Number(d.avg_price).toLocaleString("en-IN")}</p>
      <p>Rating: {Number(d.avg_rating).toFixed(1)} ★</p>
      <p>Products: {d.product_count}</p>
      <p>Market Share: {d.market_share_pct}%</p>
      <p style={{ marginTop: 4 }}>
        <span style={{
          background: QUADRANT_COLORS[d.quadrant] + "22",
          color: QUADRANT_COLORS[d.quadrant],
          border: `1px solid ${QUADRANT_COLORS[d.quadrant]}44`,
          borderRadius: 4, padding: "1px 6px", fontWeight: 600,
        }}>{d.quadrant}</span>
      </p>
    </div>
  );
}

export default function MarketMapBubble({ data = [], loading = false, medianPrice = 50000 }) {
  if (loading) return <SkeletonCard height={360} />;
  if (!data.length) return (
    <div style={{ textAlign: "center", padding: "40px 0", color: "var(--color-text-muted)", fontSize: 13 }}>
      No market map data yet — run the ETL pipeline first.
    </div>
  );

  return (
    <div style={{ position: "relative" }}>
      <ResponsiveContainer width="100%" height={360}>
        <ScatterChart margin={{ top: 20, right: 30, left: 10, bottom: 40 }}>
          <XAxis
            dataKey="avg_price" type="number" name="Avg Price"
            tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}K`}
            tick={{ fill: "var(--color-text-muted)", fontSize: 11 }}
            label={{ value: "Average Price (₹)", position: "insideBottom", offset: -10, fill: "var(--color-text-muted)", fontSize: 11 }}
          />
          <YAxis
            dataKey="avg_rating" type="number" name="Avg Rating" domain={[0, 5]}
            tick={{ fill: "var(--color-text-muted)", fontSize: 11 }}
            label={{ value: "Avg Rating", angle: -90, position: "insideLeft", fill: "var(--color-text-muted)", fontSize: 11 }}
          />
          <ZAxis dataKey="product_count" range={[30, 600]} />
          <Tooltip content={<BubbleTooltip />} contentStyle={{  background: "var(--color-tooltip-bg)", border: "0.5px solid var(--color-tooltip-border)", borderRadius: "8px", color: "var(--color-tooltip-text)" , boxShadow: "none" }} cursor={{ fill: "var(--color-bg-hover)" }} />
          <ReferenceLine x={medianPrice} stroke="#94a3b8" strokeDasharray="4 4" label={{ value: "Median ₹", fontSize: 10, fill: "#94a3b8" }} />
          <ReferenceLine y={4.0} stroke="#94a3b8" strokeDasharray="4 4" label={{ value: "4.0 ★", fontSize: 10, fill: "#94a3b8" }} />
          <Scatter data={data} isAnimationActive={true}>
            {data.map((entry, i) => (
              <Cell key={i} fill={QUADRANT_COLORS[entry.quadrant] || "#888"} fillOpacity={0.75} />
            ))}
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
      {/* Quadrant corner labels */}
      <div style={{ position: "absolute", top: 22, right: 36, fontSize: 10, color: "#378ADD", fontWeight: 600, opacity: 0.7 }}>Premium</div>
      <div style={{ position: "absolute", top: 22, left: 60, fontSize: 10, color: "#1D9E75", fontWeight: 600, opacity: 0.7 }}>Value Leader</div>
      <div style={{ position: "absolute", bottom: 50, right: 36, fontSize: 10, color: "#D85A30", fontWeight: 600, opacity: 0.7 }}>Overpriced</div>
      <div style={{ position: "absolute", bottom: 50, left: 60, fontSize: 10, color: "#888780", fontWeight: 600, opacity: 0.7 }}>Budget</div>
      {/* Quadrant legend */}
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 8, justifyContent: "center" }}>
        {Object.entries(QUADRANT_COLORS).map(([q, c]) => (
          <span key={q} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, color: "var(--color-text-muted)" }}>
            <span style={{ width: 10, height: 10, borderRadius: "50%", background: c, display: "inline-block" }} />
            {q}
          </span>
        ))}
      </div>
    </div>
  );
}

