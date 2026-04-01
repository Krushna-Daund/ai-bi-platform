"use client";
import { useEffect, useMemo, useState } from "react";
import {
  Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip,
} from "recharts";
import BrandBattle from "../../components/BrandBattle";
import PriceHistoryChart from "../../components/PriceHistoryChart";
import SentimentCard from "../../components/SentimentCard";
import SkeletonCard from "../../components/SkeletonCard";
import Navbar from "../../components/Navbar";

const PALETTE = ["#378ADD","#1D9E75","#7F77DD","#BA7517","#D85A30","#D4537E","#888780","#639922"];

function Card({ title, subtitle, children }) {
  return (
    <div style={{ background: "var(--color-bg-card)", border: "0.5px solid var(--color-border)", borderRadius: 12, padding: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 12 }}>
        <h3 style={{ fontSize: 14, fontWeight: 600 }}>{title}</h3>
        {subtitle && <span style={{ fontSize: 11, color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.06em" }}>{subtitle}</span>}
      </div>
      {children}
    </div>
  );
}

export default function CompetitorPage() {
  const [brands, setBrands] = useState([]);
  const [selectedBrand, setSelectedBrand] = useState("");
  const [priceHistory, setPriceHistory] = useState(null);
  const [priceHistoryBrand, setPriceHistoryBrand] = useState("");
  const [priceLoading, setPriceLoading] = useState(false);
  const [sentiment, setSentiment] = useState(null);
  const [sentimentLoading, setSentimentLoading] = useState(false);
  const [brandLoadLoading, setBrandLoadLoading] = useState(true);

  useEffect(() => {
    fetch("/api/backend/competitor/brands")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d)) {
          setBrands(d);
          if (d.length) { setSelectedBrand(d[0].brand); setPriceHistoryBrand(d[0].brand); }
        }
      })
      .catch(() => {})
      .finally(() => setBrandLoadLoading(false));
  }, []);

  const brandNames = useMemo(() => brands.map((b) => b.brand), [brands]);

  // Fetch price history when brand changes
  useEffect(() => {
    if (!priceHistoryBrand) return;
    setPriceLoading(true);
    fetch(`/api/backend/competitor/price-history?brand=${encodeURIComponent(priceHistoryBrand)}&days=30`)
      .then((r) => r.json())
      .then((d) => setPriceHistory(d))
      .catch(() => {})
      .finally(() => setPriceLoading(false));
  }, [priceHistoryBrand]);

  // Fetch sentiment when selected brand changes
  useEffect(() => {
    if (!selectedBrand) return;
    setSentimentLoading(true);
    fetch(`/api/backend/competitor/sentiment?brand=${encodeURIComponent(selectedBrand)}`)
      .then((r) => r.json())
      .then((d) => setSentiment(d))
      .catch(() => {})
      .finally(() => setSentimentLoading(false));
  }, [selectedBrand]);

  // Market share donut — top 8 + others
  const donutData = useMemo(() => {
    if (!brands.length) return [];
    const top8 = brands.slice(0, 8);
    const othersShare = brands.slice(8).reduce((s, b) => s + Number(b.market_share_pct || 0), 0);
    const slices = top8.map((b) => ({ name: b.brand, value: Number(b.market_share_pct || 0), product_count: b.product_count }));
    if (othersShare > 0) slices.push({ name: "Others", value: Math.round(othersShare * 100) / 100, product_count: null });
    return slices;
  }, [brands]);

  function DonutTooltip({ active, payload }) {
    if (!active || !payload?.length) return null;
    const d = payload[0];
    return (
      <div style={{ background: "var(--color-bg-card)", border: "0.5px solid var(--color-border)", borderRadius: 8, padding: "8px 12px", fontSize: 12 }}>
        <p style={{ fontWeight: 700 }}>{d.name}</p>
        <p>Share: {d.value?.toFixed(1)}%</p>
        {d.payload.product_count != null && <p>Products: {d.payload.product_count}</p>}
      </div>
    );
  }

  return (
    <>
      <Navbar title="Competitor Intelligence" />
      <div style={{ display: "flex", flexDirection: "column", gap: 16, padding: "16px 20px 40px", maxWidth: 1440, margin: "0 auto" }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: "var(--color-text)" }}>Competitor Intelligence</h1>
          <p style={{ fontSize: 13, color: "var(--color-text-muted)", marginTop: 4 }}>Head-to-head analysis, price trends, sentiment, and market share.</p>
        </div>

      {/* Brand Battle */}
      <Card title="Brand Battle" subtitle="Head-to-head">
        <BrandBattle brands={brandNames} loading={brandLoadLoading} />
      </Card>

      {/* Price History */}
      <Card title="Price History" subtitle="30-day trend">
        <div style={{ marginBottom: 10 }}>
          <select value={priceHistoryBrand} onChange={(e) => setPriceHistoryBrand(e.target.value)}
            style={{ padding: "7px 10px", borderRadius: 8, border: "0.5px solid var(--color-border)", background: "var(--color-bg-card)", color: "var(--color-text)", fontSize: 13 }}>
            {brandNames.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        </div>
        <PriceHistoryChart
          brand={priceHistoryBrand}
          data={priceHistory?.history || []}
          dataType={priceHistory?.data_type}
          loading={priceLoading}
        />
      </Card>

      {/* Sentiment + Market Share */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <Card title="Brand Sentiment" subtitle="AI signal">
          <div style={{ marginBottom: 12 }}>
            <select value={selectedBrand} onChange={(e) => setSelectedBrand(e.target.value)}
              style={{ padding: "7px 10px", borderRadius: 8, border: "0.5px solid var(--color-border)", background: "var(--color-bg-card)", color: "var(--color-text)", fontSize: 13, width: "100%" }}>
              {brandNames.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>
          <SentimentCard brand={selectedBrand} data={sentiment} loading={sentimentLoading} />
        </Card>

        <Card title="Market Share" subtitle="by product count">
          {brandLoadLoading ? <SkeletonCard height={280} /> : !donutData.length ? (
            <div style={{ textAlign: "center", padding: 32, color: "var(--color-text-muted)", fontSize: 13 }}>No data.</div>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={donutData} dataKey="value" nameKey="name" innerRadius={60} outerRadius={95} paddingAngle={2}>
                    {donutData.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{  background: "var(--color-tooltip-bg)", border: "0.5px solid var(--color-tooltip-border)", borderRadius: "8px", color: "var(--color-tooltip-text)" , boxShadow: "none" }} cursor={{ fill: "var(--color-bg-hover)" }} />
                </PieChart>
              </ResponsiveContainer>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4, marginTop: 8 }}>
                {donutData.map((d, i) => (
                  <div key={d.name} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11 }}>
                    <span style={{ width: 8, height: 8, borderRadius: "50%", background: PALETTE[i % PALETTE.length], flexShrink: 0 }} />
                    <span style={{ color: "var(--color-text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{d.name}</span>
                    <span style={{ fontWeight: 600, color: "var(--color-text)", marginLeft: "auto" }}>{d.value.toFixed(1)}%</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>
      </div>
      </div>
    </>
  );
}

