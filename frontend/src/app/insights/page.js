"use client";
import { useRef, useState } from "react";
import InsightCard from "../../components/InsightCard";

const PRESET_CHIPS = [
  "Which brand offers the best value under ₹50,000?",
  "Who are the top 3 competitors to ASUS right now?",
  "Which brands are losing market share?",
  "What price range has the most competition?",
  "Which brand should I avoid stocking?",
];

const AUTO_INSIGHT_CARDS = [
  { title: "Biggest Price Gap",         topic: "biggest price gap between brands" },
  { title: "Best Value Brand",          topic: "best value brand overall" },
  { title: "Most Consistent Rating",    topic: "which brand has the most consistent rating" },
  { title: "Most Products",             topic: "which brand has the most products" },
  { title: "Riskiest to Stock",         topic: "riskiest brand to stock based on low reviews" },
  { title: "Best Budget Recommendation",topic: "recommended brand for budget customers" },
];

export default function InsightsPage() {
  const [question, setQuestion] = useState("");
  const [answer,   setAnswer]   = useState(null);
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState("");
  const [lastInsight, setLastInsight] = useState("");
  const textareaRef = useRef(null);

  async function ask(q) {
    const topic = q.trim();
    if (!topic || loading) return;
    setLoading(true);
    setError("");
    setAnswer(null);
    setQuestion(topic);
    try {
      const res = await fetch("/api/backend/ai/market-insight", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.detail || "AI error");
      setAnswer(d);
      setLastInsight(d.answer || "");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function downloadReport() {
    try {
      const res = await fetch("/api/backend/competitor/report/summary");
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement("a");
      const date = new Date().toISOString().slice(0, 10);
      a.href     = url;
      a.download = `market_report_${date}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      alert("Failed to download report.");
    }
  }

  function copyDigest() {
    if (lastInsight) navigator.clipboard.writeText(lastInsight);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: "var(--color-text)" }}>AI Market Insights</h1>
        <p style={{ fontSize: 13, color: "var(--color-text-muted)", marginTop: 4 }}>Deep competitive analysis powered by market data.</p>
      </div>

      {/* Query Panel */}
      <div style={{ background: "var(--color-bg-card)", border: "0.5px solid var(--color-border)", borderRadius: 12, padding: 16 }}>
        <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, color: "var(--color-text)" }}>Ask the Market</h3>
        <textarea
          ref={textareaRef}
          rows={3}
          placeholder="Ask anything about the market..."
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          style={{ width: "100%", borderRadius: 8, border: "0.5px solid var(--color-border)", padding: "10px 12px", fontSize: 13, resize: "vertical", background: "var(--color-bg-card)", color: "var(--color-text)", fontFamily: "inherit", outline: "none" }}
        />
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8, marginBottom: 12 }}>
          {PRESET_CHIPS.map((chip) => (
            <button key={chip} onClick={() => { setQuestion(chip); ask(chip); }}
              style={{ fontSize: 11, padding: "4px 12px", borderRadius: 20, border: "0.5px solid var(--color-border)", background: "var(--color-bg-hover)", color: "var(--color-accent)", cursor: "pointer", fontWeight: 500 }}>
              {chip}
            </button>
          ))}
        </div>
        <button onClick={() => ask(question)} disabled={loading || !question.trim()} style={{ padding: "9px 20px", borderRadius: 8, border: "none", background: "var(--color-accent)", color: "#fff", fontWeight: 600, fontSize: 13, cursor: "pointer" }}>
          {loading ? "Analyzing..." : "Get Insight →"}
        </button>

        {/* Answer card */}
        {error && <div style={{ marginTop: 12, color: "#ef4444", fontSize: 12 }}>⚠ {error}</div>}
        {answer && (
          <div style={{ marginTop: 14, background: "var(--color-bg-secondary)", borderRadius: 8, border: "0.5px solid var(--color-border)", padding: "14px 16px" }}>
            <p style={{ fontSize: 11, color: "var(--color-text-muted)", fontWeight: 600, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.06em" }}>
              AI Insight · {answer.brands_analyzed || 23} brands · {answer.products_analyzed || 590} products
            </p>
            <p style={{ fontSize: 13, color: "var(--color-text)", lineHeight: 1.7 }}>{answer.insight || answer.answer}</p>
          </div>
        )}
      </div>

      {/* Auto-generated Insight Cards */}
      <div>
        <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, color: "var(--color-text)" }}>Automated Insights</h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 12 }}>
          {AUTO_INSIGHT_CARDS.map((card) => (
            <InsightCard key={card.topic} title={card.title} topic={card.topic} />
          ))}
        </div>
      </div>

      {/* Export Panel */}
      <div style={{ background: "var(--color-bg-card)", border: "0.5px solid var(--color-border)", borderRadius: 12, padding: 16 }}>
        <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, color: "var(--color-text)" }}>Export</h3>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button onClick={downloadReport} style={{ padding: "9px 18px", borderRadius: 8, border: "none", background: "var(--color-accent)", color: "#fff", fontWeight: 600, fontSize: 13, cursor: "pointer" }}>
            ⬇ Download Market Report
          </button>
          <button onClick={copyDigest} disabled={!lastInsight} style={{ padding: "9px 18px", borderRadius: 8, border: "0.5px solid var(--color-border)", background: "var(--color-bg-secondary)", color: "var(--color-text)", fontWeight: 600, fontSize: 13, cursor: "pointer" }}>
            📋 Copy AI Digest
          </button>
          <button disabled title="Coming soon" style={{ padding: "9px 18px", borderRadius: 8, border: "0.5px solid var(--color-border)", background: "var(--color-bg-hover)", color: "var(--color-text-muted)", fontWeight: 600, fontSize: 13, cursor: "not-allowed", opacity: 0.6 }}>
            ✉ Email Report (coming soon)
          </button>
        </div>
      </div>
    </div>
  );
}
