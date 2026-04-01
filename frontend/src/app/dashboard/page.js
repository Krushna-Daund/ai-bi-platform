"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import styles from "./dashboard.module.css";

import AiChat from "../../components/AiChat";
import AnomalyStrip from "../../components/AnomalyStrip";
import EtlHeatmap from "../../components/EtlHeatmap";
import KpiCard from "../../components/KpiCard";
import MarketMapBubble from "../../components/MarketMapBubble";
import Navbar from "../../components/Navbar";
import PipelineHealth from "../../components/PipelineHealth";
import { CustomTooltip, ScatterTooltip } from "../../components/CustomTooltip";

/* ── constants ─────────────────────────────────────────── */
const PALETTE = [
  "#378ADD", "#1D9E75", "#7F77DD", "#BA7517",
  "#D85A30", "#D4537E", "#888780", "#639922",
];
const GRAY = "#d0d0d0";
const FILTERS = [
  { key: "all",      label: "All" },
  { key: "0-30",     label: "₹0–30K" },
  { key: "30-50",    label: "₹30–50K" },
  { key: "50-80",    label: "₹50–80K" },
  { key: "80plus",   label: "₹80K+" },
  { key: "rating4",  label: "Rating 4+" },
];

/* filter helpers */
function brandMatchesFilter(brand, filter) {
  if (filter === "all") return true;
  const p = Number(brand.average_price ?? 0);
  if (filter === "0-30")    return p <= 30000;
  if (filter === "30-50")   return p > 30000 && p <= 50000;
  if (filter === "50-80")   return p > 50000 && p <= 80000;
  if (filter === "80plus")  return p > 80000;
  if (filter === "rating4") return Number(brand.average_rating ?? 0) >= 4;
  return true;
}

function priceBucketMatchesFilter(bucket, filter) {
  if (filter === "all" || filter === "rating4") return true;
  const b = bucket.price_bucket?.toLowerCase() ?? "";
  if (filter === "0-30")   return b.includes("0") || b.includes("30");
  if (filter === "30-50")  return b.includes("30") || b.includes("50");
  if (filter === "50-80")  return b.includes("50") || b.includes("80");
  if (filter === "80plus") return b.includes("80") || b.includes("above");
  return true;
}

function ratingBucketMatchesFilter(bucket, filter) {
  if (filter !== "rating4") return true;
  return bucket.rating_bucket?.includes("4") || bucket.rating_bucket?.includes("5");
}

/* formatters */
const fmtINR   = (v) => `₹${Number(v ?? 0).toLocaleString("en-IN")}`;
const fmtRating= (v) => `${Number(v ?? 0).toFixed(1)} ★`;
const fmtNum   = (v) => Number(v ?? 0).toLocaleString("en-IN");

/* skeleton */
function Skeleton({ h = 200 }) {
  return <div className={styles.skeleton} style={{ height: h }} />;
}

/* ── main component ─────────────────────────────────────── */
export default function DashboardPage() {
  const [hasMounted, setHasMounted] = useState(false);
  const [activeFilter, setActiveFilter] = useState("all");

  const [brands, setBrands]                       = useState([]);
  const [stats, setStats]                         = useState({});
  const [priceDistribution, setPriceDist]         = useState([]);
  const [ratingDistribution, setRatingDist]       = useState([]);
  const [loading, setLoading]                     = useState(true);
  const [error, setError]                         = useState("");
  const [anomalies, setAnomalies]                 = useState([]);
  const [marketMap, setMarketMap]                 = useState([]);
  const [ciLoading, setCiLoading]                 = useState(true);

  useEffect(() => { setHasMounted(true); }, []);

  /* ── fetch ───────────────────────────────────────────── */
  useEffect(() => {
    async function load() {
      setLoading(true);
      setError("");
      try {
        const [bRes, sRes, pdRes, rdRes] = await Promise.all([
          fetch("/api/backend/brands",             { cache: "no-store" }),
          fetch("/api/backend/stats",              { cache: "no-store" }),
          fetch("/api/backend/price-distribution", { cache: "no-store" }),
          fetch("/api/backend/rating-distribution",{ cache: "no-store" }),
        ]);
        // Fetch CI data in background (non-blocking)
        fetch("/api/backend/competitor/anomalies").then(r => r.ok ? r.json() : []).then(d => { if (Array.isArray(d)) setAnomalies(d); }).catch(() => {});
        fetch("/api/backend/competitor/market-map").then(r => r.ok ? r.json() : []).then(d => { if (Array.isArray(d)) setMarketMap(d); setCiLoading(false); }).catch(() => { setCiLoading(false); });

        const anyFailed = [bRes, sRes, pdRes, rdRes].some((r) => !r.ok);
        if (anyFailed) setError("⚠️ Some data failed to load — check FastAPI is running on port 8001");

        const [b, s, pd, rd] = await Promise.all([
          bRes.ok  ? bRes.json()  : [],
          sRes.ok  ? sRes.json()  : {},
          pdRes.ok ? pdRes.json() : [],
          rdRes.ok ? rdRes.json() : [],
        ]);

        setBrands(Array.isArray(b) ? b : []);
        setStats(s ?? {});
        setPriceDist(Array.isArray(pd) ? pd : []);
        setRatingDist(Array.isArray(rd) ? rd : []);
      } catch {
        setError("⚠️ Some data failed to load — check FastAPI is running on port 8001");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  /* ── derived data ────────────────────────────────────── */
  const topBrandsByCount = useMemo(
    () => [...brands].sort((a, b) => b.product_count - a.product_count).slice(0, 10),
    [brands]
  );

  const topBrandsByPrice = useMemo(
    () => [...brands].sort((a, b) => b.average_price - a.average_price).slice(0, 8),
    [brands]
  );

  const topBrandsByRating = useMemo(
    () => [...brands].sort((a, b) => b.average_rating - a.average_rating).slice(0, 10),
    [brands]
  );

  const scatterData = useMemo(
    () => brands.map((b) => ({
      brand: b.brand,
      average_price: Number(b.average_price ?? 0),
      average_rating: Number(b.average_rating ?? 0),
      product_count: Number(b.product_count ?? 10),
    })),
    [brands]
  );

  const avgReviewCount = useMemo(
    () => brands.length ? Math.round(brands.reduce((s, b) => s + (b.product_count ?? 0), 0) / brands.length) : 0,
    [brands]
  );

  /* scatter trend line midpoints */
  const scatterMid = useMemo(() => {
    if (!scatterData.length) return { x: 0, y: 0 };
    const avgX = scatterData.reduce((s, d) => s + d.average_price, 0) / scatterData.length;
    const avgY = scatterData.reduce((s, d) => s + d.average_rating, 0) / scatterData.length;
    return { x: Math.round(avgX), y: parseFloat(avgY.toFixed(2)) };
  }, [scatterData]);

  /* ── filter-aware cell color getters ─────────────────── */
  function brandCountColor(entry, index) {
    const active = brandMatchesFilter(entry, activeFilter);
    return active ? PALETTE[index % PALETTE.length] : GRAY;
  }
  function brandPriceColor(entry, index) {
    const active = brandMatchesFilter(entry, activeFilter);
    if (!active) return GRAY;
    // gradient: green (cheap) → red (expensive)
    const ratio = index / Math.max(topBrandsByPrice.length - 1, 1);
    const r = Math.round(56 + ratio * (214 - 56));
    const g = Math.round(158 + (1 - ratio) * (153 - 158) + ratio * (38 - 158));
    return `rgb(${Math.round(56 + ratio * (214 - 56))}, ${Math.round(158 - ratio * 120)}, ${Math.round(117 - ratio * 90)})`;
  }
  function priceSliceColor(entry, index) {
    const active = priceBucketMatchesFilter(entry, activeFilter);
    return active ? PALETTE[index % PALETTE.length] : GRAY;
  }
  function ratingSliceColor(entry, index) {
    const active = ratingBucketMatchesFilter(entry, activeFilter);
    return active ? PALETTE[index % PALETTE.length] : GRAY;
  }
  function scatterDotColor(entry) {
    const active = brandMatchesFilter(entry, activeFilter);
    return active ? "#378ADD" : GRAY;
  }

  /* ── render ──────────────────────────────────────────── */
  return (
    <div className={styles.page}>
      {/* ── NAVBAR ─────────────────────────────────────── */}
      <Navbar title="AI BI Platform">
        <div className={styles.filterPills}>
          {FILTERS.map((f) => (
            <button
              key={f.key}
              className={`${styles.pill} ${activeFilter === f.key ? styles.pillActive : ""}`}
              onClick={() => setActiveFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </Navbar>

      <div className={styles.body}>
        {/* ── ERROR BANNER ───────────────────────────────── */}
        {error && <div className={styles.warnBanner}>{error}</div>}

        {/* ── ANOMALY STRIP ───────────────────────────────── */}
        <section>
          <AnomalyStrip anomalies={anomalies} loading={ciLoading} />
        </section>

        {/* ── KPI STRIP ──────────────────────────────────── */}
        <section className={styles.kpiStrip}>
          <KpiCard label="Total Products"     value={fmtNum(stats.total_products)}  icon="📦" delta={12}  color="#378ADD" />
          <KpiCard label="Average Price"      value={fmtINR(stats.average_price)}   icon="💰" delta={-3}  color="#D85A30" />
          <KpiCard label="Average Rating"     value={fmtRating(stats.average_rating)} icon="★"  delta={8}  color="#BA7517" />
          <KpiCard label="Total Brands"       value={fmtNum(brands.length)}         icon="🏷️" delta={5}  color="#1D9E75" />
          <KpiCard label="Avg Product / Brand" value={fmtNum(avgReviewCount)}       icon="📊" delta={2}  color="#7F77DD" />
          <KpiCard label="Last ETL Run"       value="Live"                          icon="⚡" delta={0}  color="#639922" />
        </section>

        {/* ── ROW 1: Brand Count | Price Donut | Rating Donut ── */}
        <section className={styles.row3}>
          {/* Brand count bar */}
          <article className={`${styles.card} ${styles.wideCard}`}>
            <div className={styles.cardHeader}>
              <h3>Top 10 Brands</h3>
              <span>by product count</span>
            </div>
            {!hasMounted || loading ? (
              <Skeleton h={300} />
            ) : topBrandsByCount.length === 0 ? (
              <p className={styles.empty}>No brand data available.</p>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={topBrandsByCount} layout="vertical" margin={{ top: 4, right: 20, left: 10, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis type="number" tick={{ fill: "var(--color-text-muted)", fontSize: 11 }} axisLine={{ stroke: 'var(--color-border)' }} tickLine={false} />
                  <YAxis dataKey="brand" type="category" width={110} tick={{ fill: "var(--color-text-muted)", fontSize: 11 }} />
                  <Tooltip content={<CustomTooltip formatValue={(name, v) => fmtNum(v)} />} contentStyle={{  background: "var(--color-tooltip-bg)", border: "0.5px solid var(--color-tooltip-border)", borderRadius: "8px", color: "var(--color-tooltip-text)" , boxShadow: "none" }} cursor={{ fill: "var(--color-bg-hover)" }} />
                  <Bar dataKey="product_count" radius={[0, 6, 6, 0]} isAnimationActive={true}>
                    {topBrandsByCount.map((entry, i) => (
                      <Cell key={entry.brand} fill={brandCountColor(entry, i)} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </article>

          {/* Price donut */}
          <article className={styles.card}>
            <div className={styles.cardHeader}>
              <h3>Price Distribution</h3>
              <span>{fmtNum(priceDistribution.reduce((s, d) => s + Number(d.count ?? 0), 0))} products</span>
            </div>
            {!hasMounted || loading ? (
              <Skeleton h={220} />
            ) : priceDistribution.length === 0 ? (
              <p className={styles.empty}>No data.</p>
            ) : (
              <>
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={priceDistribution} dataKey="count" nameKey="price_bucket" innerRadius={55} outerRadius={90} paddingAngle={3} isAnimationActive={true}>
                      {priceDistribution.map((entry, i) => (
                        <Cell key={entry.price_bucket} fill={priceSliceColor(entry, i)} />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip formatValue={(name, v) => fmtNum(v)} />} contentStyle={{  background: "var(--color-tooltip-bg)", border: "0.5px solid var(--color-tooltip-border)", borderRadius: "8px", color: "var(--color-tooltip-text)" , boxShadow: "none" }} cursor={{ fill: "var(--color-bg-hover)" }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className={styles.legend}>
                  {priceDistribution.map((b, i) => (
                    <div className={styles.legendRow} key={b.price_bucket}>
                      <span className={styles.dot} style={{ background: priceSliceColor(b, i) }} />
                      <span className={styles.legendLabel}>{b.price_bucket}</span>
                      <span className={styles.legendVal}>{Math.round((b.count / priceDistribution.reduce((s, d) => s + d.count, 0)) * 100)}%</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </article>

          {/* Rating donut */}
          <article className={styles.card}>
            <div className={styles.cardHeader}>
              <h3>Rating Distribution</h3>
              <span>{fmtNum(ratingDistribution.reduce((s, d) => s + Number(d.count ?? 0), 0))} ratings</span>
            </div>
            {!hasMounted || loading ? (
              <Skeleton h={220} />
            ) : ratingDistribution.length === 0 ? (
              <p className={styles.empty}>No data.</p>
            ) : (
              <>
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={ratingDistribution} dataKey="count" nameKey="rating_bucket" innerRadius={55} outerRadius={90} paddingAngle={3} isAnimationActive={true}>
                      {ratingDistribution.map((entry, i) => (
                        <Cell key={entry.rating_bucket} fill={ratingSliceColor(entry, i)} />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip formatValue={(name, v) => fmtNum(v)} />} contentStyle={{  background: "var(--color-tooltip-bg)", border: "0.5px solid var(--color-tooltip-border)", borderRadius: "8px", color: "var(--color-tooltip-text)" , boxShadow: "none" }} cursor={{ fill: "var(--color-bg-hover)" }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className={styles.legend}>
                  {ratingDistribution.map((b, i) => (
                    <div className={styles.legendRow} key={b.rating_bucket}>
                      <span className={styles.dot} style={{ background: ratingSliceColor(b, i) }} />
                      <span className={styles.legendLabel}>{b.rating_bucket}</span>
                      <span className={styles.legendVal}>{Math.round((b.count / ratingDistribution.reduce((s, d) => s + d.count, 0)) * 100)}%</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </article>

          {/* Top Brands by Rating bar */}
          <article className={`${styles.card} ${styles.wideCard}`}>
            <div className={styles.cardHeader}>
              <h3>Top 10 Brands</h3>
              <span>by average rating</span>
            </div>
            {!hasMounted || loading ? (
              <Skeleton h={300} />
            ) : topBrandsByRating.length === 0 ? (
              <p className={styles.empty}>No brand data available.</p>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={topBrandsByRating} layout="vertical" margin={{ top: 4, right: 20, left: 10, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis type="number" domain={[0, 5]} tick={{ fill: "var(--color-text-muted)", fontSize: 11 }} axisLine={{ stroke: 'var(--color-border)' }} tickLine={false} />
                  <YAxis dataKey="brand" type="category" width={110} tick={{ fill: "var(--color-text-muted)", fontSize: 11 }} />
                  <Tooltip content={<CustomTooltip formatValue={(name, v) => fmtRating(v)} />} contentStyle={{  background: "var(--color-tooltip-bg)", border: "0.5px solid var(--color-tooltip-border)", borderRadius: "8px", color: "var(--color-tooltip-text)" , boxShadow: "none" }} cursor={{ fill: "var(--color-bg-hover)" }} />
                  <Bar dataKey="average_rating" radius={[0, 6, 6, 0]} isAnimationActive={true}>
                    {topBrandsByRating.map((entry, i) => (
                      <Cell key={entry.brand} fill="#BA7517" />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </article>
        </section>

        {/* ── MARKET MAP ─────────────────────────────────── */}
        <section className={styles.card}>
          <div className={styles.cardHeader}>
            <h3>Market Position Map</h3>
            <span>by Price, Rating & Volume</span>
          </div>
          <MarketMapBubble data={marketMap} loading={ciLoading} />
        </section>

        {/* ── ROW 2: Scatter | Avg Price Bar | AI Chat ─────── */}
        <section className={styles.row3}>
          {/* Scatter */}
          <article className={styles.card}>
            <div className={styles.cardHeader}>
              <h3>Price vs Rating</h3>
              <span>per brand</span>
            </div>
            {!hasMounted || loading ? (
              <Skeleton h={280} />
            ) : scatterData.length === 0 ? (
              <p className={styles.empty}>No data.</p>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <ScatterChart margin={{ top: 10, right: 20, left: 0, bottom: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="average_price" type="number" name="Price" tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}K`} tick={{ fill: "var(--color-text-muted)", fontSize: 11 }} label={{ value: "Avg Price", position: "insideBottom", offset: -4, fill: "var(--color-text-muted)", fontSize: 11 }} />
                  <YAxis dataKey="average_rating" type="number" name="Rating" tickFormatter={(v) => v.toFixed(1)} tick={{ fill: "var(--color-text-muted)", fontSize: 11 }} label={{ value: "Avg Rating", angle: -90, position: "insideLeft", fill: "var(--color-text-muted)", fontSize: 11 }} />
                  <ZAxis dataKey="product_count" range={[40, 400]} />
                  <Tooltip content={<ScatterTooltip />} contentStyle={{  background: "var(--color-tooltip-bg)", border: "0.5px solid var(--color-tooltip-border)", borderRadius: "8px", color: "var(--color-tooltip-text)" , boxShadow: "none" }} cursor={{ fill: "var(--color-bg-hover)" }} />
                  <ReferenceLine x={scatterMid.x} stroke="#378ADD" strokeDasharray="4 4" strokeOpacity={0.5} />
                  <ReferenceLine y={scatterMid.y} stroke="#1D9E75" strokeDasharray="4 4" strokeOpacity={0.5} />
                  <Scatter data={scatterData} isAnimationActive={true}>
                    {scatterData.map((entry, i) => (
                      <Cell key={entry.brand} fill={scatterDotColor(entry)} fillOpacity={0.8} />
                    ))}
                  </Scatter>
                </ScatterChart>
              </ResponsiveContainer>
            )}
          </article>

          {/* Avg price per brand */}
          <article className={styles.card}>
            <div className={styles.cardHeader}>
              <h3>Avg Price / Brand</h3>
              <span>top 8</span>
            </div>
            {!hasMounted || loading ? (
              <Skeleton h={280} />
            ) : topBrandsByPrice.length === 0 ? (
              <p className={styles.empty}>No data.</p>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={topBrandsByPrice} layout="vertical" margin={{ top: 4, right: 20, left: 10, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis type="number" tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}K`} tick={{ fill: "var(--color-text-muted)", fontSize: 11 }} />
                  <YAxis dataKey="brand" type="category" width={110} tick={{ fill: "var(--color-text-muted)", fontSize: 11 }} />
                  <Tooltip content={<CustomTooltip formatValue={(name, v) => fmtNum(v)} />} contentStyle={{  background: "var(--color-tooltip-bg)", border: "0.5px solid var(--color-tooltip-border)", borderRadius: "8px", color: "var(--color-tooltip-text)" , boxShadow: "none" }} cursor={{ fill: "var(--color-bg-hover)" }} />
                  <Bar dataKey="average_price" radius={[0, 6, 6, 0]} isAnimationActive={true}>
                    {topBrandsByPrice.map((entry, i) => (
                      <Cell key={entry.brand} fill={brandPriceColor(entry, i)} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </article>

          {/* AI Chat */}
          <article className={`${styles.card} ${styles.chatCard}`}>
            <div className={styles.cardHeader}>
              <h3>AI Insights Chat</h3>
              <span>POST /ai/query</span>
            </div>
            <AiChat />
          </article>
        </section>

        {/* ── ROW 3: ETL Heatmap | Pipeline Health ─────────── */}
        <section className={styles.row2}>
          <article className={styles.card}>
            <div className={styles.cardHeader}>
              <h3>ETL Run Activity</h3>
              <span>last 28 days (mock)</span>
            </div>
            <EtlHeatmap />
          </article>

          <article className={styles.card}>
            <div className={styles.cardHeader}>
              <h3>Pipeline Health</h3>
              <span>live status</span>
            </div>
            {loading ? <Skeleton h={180} /> : (
              <PipelineHealth
                totalProducts={stats.total_products ?? 0}
                totalBrands={brands.length}
              />
            )}
          </article>
        </section>
      </div>
    </div>
  );
}

