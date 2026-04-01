"use client";
import styles from "./KpiCard.module.css";

export default function KpiCard({ label, value, icon, delta, deltaLabel, color }) {
  const isPositive = delta >= 0;

  return (
    <article className={styles.card}>
      <div className={styles.top}>
        <span className={styles.icon} style={{ color: color || "var(--color-accent)" }}>
          {icon}
        </span>
        <div className={styles.deltaWrap}>
          <span className={`${styles.delta} ${isPositive ? styles.pos : styles.neg}`}>
            {isPositive ? "↑" : "↓"} {Math.abs(delta)}%
          </span>
          <span className={styles.tooltip}>
            Simulated trend — {deltaLabel || "connect /etl-history for real data"}
          </span>
        </div>
      </div>
      <p className={styles.label}>{label}</p>
      <h2 className={styles.value}>{value}</h2>
    </article>
  );
}
