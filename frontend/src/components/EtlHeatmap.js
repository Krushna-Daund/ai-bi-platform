"use client";
import { useMemo, useState } from "react";
import styles from "./EtlHeatmap.module.css";

// Seeded simple pseudo-random to keep values stable across renders
function seededRand(seed) {
  let s = seed;
  return function () {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

function getCellColor(value, max) {
  if (value === 0) return "var(--heatmap-empty)";
  const intensity = value / max;
  if (intensity < 0.25) return "#c6efce";
  if (intensity < 0.5) return "#70c97a";
  if (intensity < 0.75) return "#2d9e44";
  return "#166534";
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function EtlHeatmap() {
  const [tooltip, setTooltip] = useState(null);

  const cells = useMemo(() => {
    const rand = seededRand(42);
    const now = new Date("2026-03-23");
    return Array.from({ length: 28 }, (_, i) => {
      const d = new Date(now);
      d.setDate(d.getDate() - (27 - i));
      const val = Math.floor(rand() * 150);
      return {
        date: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
        day: DAYS[d.getDay()],
        value: val,
      };
    });
  }, []);

  const maxVal = useMemo(() => Math.max(...cells.map((c) => c.value), 1), [cells]);

  return (
    <div className={styles.wrap}>
      <div className={styles.grid}>
        {cells.map((cell, i) => (
          <div
            key={i}
            className={styles.cell}
            style={{ background: getCellColor(cell.value, maxVal) }}
            onMouseEnter={(e) =>
              setTooltip({ text: `${cell.date} (${cell.day}): ${cell.value} records`, x: e.clientX, y: e.clientY })
            }
            onMouseLeave={() => setTooltip(null)}
          />
        ))}
      </div>
      <div className={styles.legend}>
        <span>Less</span>
        {["#c6efce", "#70c97a", "#2d9e44", "#166534"].map((c) => (
          <span key={c} className={styles.legendCell} style={{ background: c }} />
        ))}
        <span>More</span>
      </div>
      <p className={styles.note}>
        Trend data — connect <code>/etl-history</code> endpoint to make live.
      </p>
      {tooltip && (
        <div
          className={styles.tooltip}
          style={{ top: tooltip.y - 36, left: tooltip.x + 8 }}
        >
          {tooltip.text}
        </div>
      )}
    </div>
  );
}
