"use client";
import { useEffect, useMemo, useState } from "react";
import WatchlistTable from "../../components/WatchlistTable";
import SkeletonCard from "../../components/SkeletonCard";

function Card({ title, subtitle, children }) {
  return (
    <div style={{ background: "var(--color-bg-card)", border: "0.5px solid var(--color-border)", borderRadius: 12, padding: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 12 }}>
        <h3 style={{ fontSize: 14, fontWeight: 600, color: "var(--color-text)" }}>{title}</h3>
        {subtitle && <span style={{ fontSize: 11, color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.06em" }}>{subtitle}</span>}
      </div>
      {children}
    </div>
  );
}

export default function WatchlistPage() {
  const [brands, setBrands] = useState([]);
  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [aiDigest, setAiDigest] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiTimestamp, setAiTimestamp] = useState(null);

  useEffect(() => {
    fetch("/api/backend/brands")
      .then((r) => r.json())
      .then((d) => Array.isArray(d) && setBrands(d.map((b) => b.brand)))
      .catch(() => {});
    fetch("/api/backend/competitor/report/summary")
      .then((r) => r.json())
      .then((d) => setSummary(d))
      .catch(() => {})
      .finally(() => setSummaryLoading(false));
  }, []);

  async function generateDigest() {
    setAiLoading(true);
    try {
      const res = await fetch("/api/backend/ai/market-insight", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: "weekly market summary" }),
      });
      const d = await res.json();
      setAiDigest(d.insight || "No insight generated.");
      setAiTimestamp(new Date().toLocaleString("en-IN"));
    } catch {
      setAiDigest("⚠ Could not connect to AI engine.");
    } finally {
      setAiLoading(false);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: "var(--color-text)" }}>Watchlist & Alerts</h1>
        <p style={{ fontSize: 13, color: "var(--color-text-muted)", marginTop: 4 }}>Monitor brands, set price alerts, and track market health.</p>
      </div>

      <Card title="Brand Watchlist" subtitle="refreshes every 60s">
        <WatchlistTable brands={brands} />
      </Card>

      <Card title="Market Summary" subtitle="AI generated">
        {summaryLoading ? <SkeletonCard height={120} /> : summary ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 12, marginBottom: 16 }}>
            {[
              ["Total Brands", summary.total_brands],
              ["Total Products", summary.total_products?.toLocaleString("en-IN")],
              ["Avg Market Price", `₹${Number(summary.avg_market_price || 0).toLocaleString("en-IN")}`],
              ["Top by Volume", summary.top_brand_by_volume],
              ["Top by Rating", summary.top_brand_by_rating],
              ["Top by Value", summary.top_brand_by_value],
              ["Market Type", summary.market_concentration],
            ].map(([k, v]) => (
              <div key={k} style={{ background: "var(--color-bg-secondary)", borderRadius: 8, padding: "10px 12px", border: "0.5px solid var(--color-border)" }}>
                <p style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--color-text-muted)", marginBottom: 4 }}>{k}</p>
                <p style={{ fontWeight: 700, fontSize: 15, color: "var(--color-text)" }}>{v ?? "—"}</p>
              </div>
            ))}
          </div>
        ) : null}

        {aiDigest && (
          <div style={{ background: "var(--color-bg-secondary)", borderRadius: 8, border: "0.5px solid var(--color-border)", padding: "12px 14px", marginBottom: 12 }}>
            <p style={{ fontSize: 13, color: "var(--color-text)", lineHeight: 1.6 }}>{aiDigest}</p>
            {aiTimestamp && <p style={{ fontSize: 10, color: "var(--color-text-muted)", marginTop: 6 }}>Generated at {aiTimestamp}</p>}
          </div>
        )}

        <button onClick={generateDigest} disabled={aiLoading} style={{ padding: "8px 18px", borderRadius: 8, border: "none", background: "var(--color-accent)", color: "#fff", fontWeight: 600, cursor: "pointer", fontSize: 13 }}>
          {aiLoading ? "Generating..." : "↺ Regenerate AI Digest"}
        </button>
      </Card>
    </div>
  );
}
