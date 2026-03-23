"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import styles from "./dashboard.module.css";

const PIE_COLORS = ["#0f9aa8", "#f2c14e", "#ef6f6c", "#5f9d69"];

function formatNumber(value) {
  return new Intl.NumberFormat("en-US").format(value ?? 0);
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value ?? 0);
}

function formatFloat(value) {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(value ?? 0);
}

async function readPayload(response) {
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    return response.json();
  }

  const text = await response.text();
  return { detail: text || "Unknown API error." };
}

export default function DashboardPage() {
  const [hasMounted, setHasMounted] = useState(false);
  const [brands, setBrands] = useState([]);
  const [priceDistribution, setPriceDistribution] = useState([]);
  const [ratingDistribution, setRatingDistribution] = useState([]);
  const [stats, setStats] = useState({
    total_products: 0,
    average_price: 0,
    average_rating: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [question, setQuestion] = useState("");
  const [isAsking, setIsAsking] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "Ask about top laptop brands, price buckets, rating trends, or summary stats and I will answer from your analytics data.",
    },
  ]);

  useEffect(() => {
    setHasMounted(true);
  }, []);

  useEffect(() => {
    async function loadDashboardData() {
      setLoading(true);
      setError("");

      try {
        const [brandsResponse, priceDistributionResponse, ratingDistributionResponse, statsResponse] =
          await Promise.all([
            fetch("/api/backend/brands", { cache: "no-store" }),
            fetch("/api/backend/price-distribution", { cache: "no-store" }),
            fetch("/api/backend/rating-distribution", { cache: "no-store" }),
            fetch("/api/backend/stats", { cache: "no-store" }),
          ]);

        const responses = [
          brandsResponse,
          priceDistributionResponse,
          ratingDistributionResponse,
          statsResponse,
        ];

        if (responses.some((response) => !response.ok)) {
          const failedResponse = responses.find((response) => !response.ok) || responses[0];
          const failedPayload = await readPayload(failedResponse);
          throw new Error(failedPayload.detail || "Failed to load analytics data.");
        }

        const [brandsPayload, priceDistributionPayload, ratingDistributionPayload, statsPayload] =
          await Promise.all([
            brandsResponse.json(),
            priceDistributionResponse.json(),
            ratingDistributionResponse.json(),
            statsResponse.json(),
          ]);

        setBrands(Array.isArray(brandsPayload) ? brandsPayload : []);
        setPriceDistribution(
          Array.isArray(priceDistributionPayload) ? priceDistributionPayload : []
        );
        setRatingDistribution(
          Array.isArray(ratingDistributionPayload) ? ratingDistributionPayload : []
        );
        setStats(statsPayload ?? {});
      } catch (loadError) {
        const message = loadError instanceof Error ? loadError.message : "Unknown dashboard error.";
        setError(message);
      } finally {
        setLoading(false);
      }
    }

    loadDashboardData();
  }, []);

  const topBrands = useMemo(
    () =>
      [...brands]
        .sort((left, right) => Number(right.product_count) - Number(left.product_count))
        .slice(0, 10),
    [brands]
  );

  const priceDistributionTotal = useMemo(
    () => priceDistribution.reduce((sum, item) => sum + Number(item.count || 0), 0),
    [priceDistribution]
  );

  const ratingDistributionTotal = useMemo(
    () => ratingDistribution.reduce((sum, item) => sum + Number(item.count || 0), 0),
    [ratingDistribution]
  );

  async function handleAsk(event) {
    event.preventDefault();
    const cleanedQuestion = question.trim();
    if (!cleanedQuestion || isAsking) {
      return;
    }

    setQuestion("");
    setMessages((previous) => [...previous, { role: "user", content: cleanedQuestion }]);
    setIsAsking(true);

    try {
      const response = await fetch("/api/backend/ai/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: cleanedQuestion }),
      });
      const payload = await readPayload(response);

      if (!response.ok) {
        throw new Error(payload.detail || "AI query failed.");
      }

      setMessages((previous) => [
        ...previous,
        { role: "assistant", content: payload.answer || "No answer returned." },
      ]);
    } catch (queryError) {
      const message = queryError instanceof Error ? queryError.message : "Unknown AI error.";
      setMessages((previous) => [
        ...previous,
        { role: "assistant", content: `I could not answer right now: ${message}` },
      ]);
    } finally {
      setIsAsking(false);
    }
  }

  return (
    <div className={styles.page}>
      <main className={styles.shell}>
        <header className={styles.header}>
          <p className={styles.eyebrow}>AI BI Platform</p>
          <h1>Analytics Dashboard</h1>
          <p className={styles.subtitle}>
            Track laptop brand performance, price-range behavior, rating distribution, and ask
            natural-language questions with the embedded AI insights panel.
          </p>
        </header>

        {error ? <div className={styles.errorBanner}>{error}</div> : null}

        <section className={styles.statsGrid}>
          <article className={styles.statCard}>
            <p>Total Products</p>
            <h2>{formatNumber(stats.total_products)}</h2>
          </article>
          <article className={styles.statCard}>
            <p>Average Price</p>
            <h2>{formatCurrency(stats.average_price)}</h2>
          </article>
          <article className={styles.statCard}>
            <p>Average Rating</p>
            <h2>{formatFloat(stats.average_rating)}</h2>
          </article>
        </section>

        <section className={styles.grid}>
          <article className={styles.panel}>
            <div className={styles.panelHeader}>
              <h3>Top Laptop Brands</h3>
              <span>by product count</span>
            </div>
            {!hasMounted ? (
              <p className={styles.placeholder}>Loading chart data...</p>
            ) : loading ? (
              <p className={styles.placeholder}>Loading chart data...</p>
            ) : topBrands.length === 0 ? (
              <p className={styles.placeholder}>No brand data available.</p>
            ) : (
              <div className={styles.chartWrap}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={topBrands}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 12, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(18, 34, 42, 0.12)" />
                    <XAxis type="number" tick={{ fill: "#2d4c57", fontSize: 12 }} />
                    <YAxis dataKey="brand" type="category" width={120} tick={{ fill: "#2d4c57", fontSize: 12 }} />
                    <Tooltip
                      cursor={{ fill: "rgba(15, 154, 168, 0.08)" }}
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid rgba(18,34,42,0.18)",
                        boxShadow: "0 10px 24px rgba(18,34,42,0.12)",
                      }}
                    />
                    <Bar dataKey="product_count" fill="#0f9aa8" radius={[0, 8, 8, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </article>

          <article className={styles.panel}>
            <div className={styles.panelHeader}>
              <h3>Laptop Price Distribution</h3>
              <span>{formatNumber(priceDistributionTotal)} total products</span>
            </div>
            {!hasMounted ? (
              <p className={styles.placeholder}>Loading chart data...</p>
            ) : loading ? (
              <p className={styles.placeholder}>Loading chart data...</p>
            ) : priceDistribution.length === 0 ? (
              <p className={styles.placeholder}>No price distribution data available.</p>
            ) : (
              <>
                <div className={styles.chartWrap}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={priceDistribution}
                        dataKey="count"
                        nameKey="price_bucket"
                        innerRadius={62}
                        outerRadius={112}
                        paddingAngle={3}
                      >
                        {priceDistribution.map((entry, index) => (
                          <Cell
                            key={`${entry.price_bucket}-${entry.count}`}
                            fill={PIE_COLORS[index % PIE_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          borderRadius: "12px",
                          border: "1px solid rgba(18,34,42,0.18)",
                          boxShadow: "0 10px 24px rgba(18,34,42,0.12)",
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className={styles.legend}>
                  {priceDistribution.map((bucket, index) => (
                    <div className={styles.legendItem} key={bucket.price_bucket}>
                      <span
                        className={styles.legendDot}
                        style={{ backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }}
                      />
                      <p>{bucket.price_bucket}</p>
                      <strong>{formatNumber(bucket.count)}</strong>
                    </div>
                  ))}
                </div>
              </>
            )}
          </article>

          <article className={styles.panel}>
            <div className={styles.panelHeader}>
              <h3>Laptop Rating Distribution</h3>
              <span>{formatNumber(ratingDistributionTotal)} total ratings</span>
            </div>
            {!hasMounted ? (
              <p className={styles.placeholder}>Loading chart data...</p>
            ) : loading ? (
              <p className={styles.placeholder}>Loading chart data...</p>
            ) : ratingDistribution.length === 0 ? (
              <p className={styles.placeholder}>No rating distribution data available.</p>
            ) : (
              <>
                <div className={styles.chartWrap}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={ratingDistribution}
                        dataKey="count"
                        nameKey="rating_bucket"
                        innerRadius={62}
                        outerRadius={112}
                        paddingAngle={3}
                      >
                        {ratingDistribution.map((entry, index) => (
                          <Cell
                            key={`${entry.rating_bucket}-${entry.count}`}
                            fill={PIE_COLORS[index % PIE_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          borderRadius: "12px",
                          border: "1px solid rgba(18,34,42,0.18)",
                          boxShadow: "0 10px 24px rgba(18,34,42,0.12)",
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className={styles.legend}>
                  {ratingDistribution.map((bucket, index) => (
                    <div className={styles.legendItem} key={bucket.rating_bucket}>
                      <span
                        className={styles.legendDot}
                        style={{ backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }}
                      />
                      <p>{bucket.rating_bucket}</p>
                      <strong>{formatNumber(bucket.count)}</strong>
                    </div>
                  ))}
                </div>
              </>
            )}
          </article>
        </section>

        <section className={styles.chatPanel}>
          <div className={styles.panelHeader}>
            <h3>AI Insights Chat</h3>
            <span>POST /ai/query</span>
          </div>

          <div className={styles.chatLog}>
            {messages.map((message, index) => (
              <article
                key={`${message.role}-${index}`}
                className={`${styles.message} ${
                  message.role === "user" ? styles.userMessage : styles.assistantMessage
                }`}
              >
                <p className={styles.messageRole}>
                  {message.role === "user" ? "You" : "AI Insight Engine"}
                </p>
                <p>{message.content}</p>
              </article>
            ))}
          </div>

          <form className={styles.chatForm} onSubmit={handleAsk}>
            <input
              type="text"
              placeholder="Ask a question..."
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              disabled={isAsking}
            />
            <button type="submit" disabled={isAsking}>
              {isAsking ? "Thinking..." : "Ask"}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
