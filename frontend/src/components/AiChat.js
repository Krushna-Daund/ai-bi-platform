"use client";
import { useEffect, useRef, useState } from "react";
import styles from "./AiChat.module.css";

const EXAMPLE_CHIPS = [
  "Which brand has best value under ₹50K?",
  "What's the price range for top-rated laptops?",
];

const INITIAL_MESSAGES = [
  {
    role: "ai",
    text: "Ask about top laptop brands, price buckets, rating trends, or summary stats and I will answer from your analytics data.",
  },
];

async function readPayload(res) {
  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/json")) return res.json();
  const t = await res.text();
  return { detail: t || "Unknown API error." };
}

export default function AiChat() {
  const [messages, setMessages] = useState(INITIAL_MESSAGES);
  const [input, setInput] = useState("");
  const [isAsking, setIsAsking] = useState(false);
  const logRef = useRef(null);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [messages, isAsking]);

  async function sendQuestion(q) {
    const question = q.trim();
    if (!question || isAsking) return;
    setInput("");
    setMessages((prev) => [...prev, { role: "user", text: question }]);
    setIsAsking(true);

    try {
      const res = await fetch("/api/backend/ai/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      const payload = await readPayload(res);
      if (!res.ok) throw new Error(payload.detail || "AI query failed.");
      setMessages((prev) => [
        ...prev,
        { role: "ai", text: payload.answer || "No answer returned." },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "ai",
          text: "⚠️ Could not reach the AI engine. Is the backend running?",
          error: true,
        },
      ]);
    } finally {
      setIsAsking(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    sendQuestion(input);
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.log} ref={logRef}>
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`${styles.msg} ${
              msg.role === "user" ? styles.user : msg.error ? styles.err : styles.ai
            }`}
          >
            <span className={styles.role}>
              {msg.role === "user" ? "You" : "AI Insight Engine"}
            </span>
            <p>{msg.text}</p>
          </div>
        ))}
        {isAsking && (
          <div className={`${styles.msg} ${styles.ai}`}>
            <span className={styles.role}>AI Insight Engine</span>
            <p className={styles.typing}>
              <span /><span /><span />
            </p>
          </div>
        )}
      </div>

      <div className={styles.chips}>
        {EXAMPLE_CHIPS.map((chip) => (
          <button
            key={chip}
            className={styles.chip}
            onClick={() => sendQuestion(chip)}
            disabled={isAsking}
          >
            {chip}
          </button>
        ))}
      </div>

      <form className={styles.form} onSubmit={handleSubmit}>
        <input
          type="text"
          placeholder="Ask a question..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={isAsking}
          className={styles.input}
        />
        <button type="submit" disabled={isAsking || !input.trim()} className={styles.sendBtn}>
          {isAsking ? "..." : "Ask"}
        </button>
      </form>
    </div>
  );
}
