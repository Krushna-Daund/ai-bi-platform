"use client";
import SkeletonCard from "./SkeletonCard";

function SentimentBar({ score }) {
  const color = score < 50 ? "#ef4444" : score < 70 ? "#eab308" : "#22c55e";
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 4, color: "var(--color-text-muted)" }}>
        <span>Sentiment Score</span>
        <span style={{ fontWeight: 700, color }}>{score.toFixed(1)}/100</span>
      </div>
      <div style={{ background: "var(--color-bg-hover)", borderRadius: 99, height: 10, overflow: "hidden" }}>
        <div style={{ width: `${score}%`, height: "100%", background: color, borderRadius: 99, transition: "width 0.6s ease" }} />
      </div>
    </div>
  );
}

function KeywordChips({ keywords, positive }) {
  if (!keywords?.length) return null;
  const bg = positive ? "rgba(34,197,94,0.1)" : "rgba(239,68,68,0.08)";
  const color = positive ? "#15803d" : "#b91c1c";
  const border = positive ? "rgba(34,197,94,0.3)" : "rgba(239,68,68,0.25)";
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
      {keywords.map((kw) => (
        <span key={kw} style={{ background: bg, color, border: `0.5px solid ${border}`, borderRadius: 20, padding: "2px 10px", fontSize: 11, fontWeight: 500 }}>
          {kw}
        </span>
      ))}
    </div>
  );
}

export default function SentimentCard({ brand = "", data = null, loading = false }) {
  if (loading) return <SkeletonCard height={180} />;
  if (!data) return (
    <div style={{ textAlign: "center", padding: 32, color: "var(--color-text-muted)", fontSize: 13 }}>
      Select a brand to view sentiment.
    </div>
  );
  return (
    <div>
      <SentimentBar score={data.sentiment_score ?? 0} />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <div>
          <p style={{ fontSize: 11, fontWeight: 600, color: "#15803d", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.05em" }}>Positive</p>
          <KeywordChips keywords={data.positive_keywords} positive={true} />
        </div>
        <div>
          <p style={{ fontSize: 11, fontWeight: 600, color: "#b91c1c", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.05em" }}>Negative</p>
          <KeywordChips keywords={data.negative_keywords} positive={false} />
        </div>
      </div>
      <p style={{ fontSize: 11, color: "var(--color-text-muted)", marginTop: 8 }}>Based on ~{data.review_count} reviews</p>
    </div>
  );
}
