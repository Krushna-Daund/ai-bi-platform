"use client";
import styles from "./PipelineHealth.module.css";

const STATUS_COLORS = {
  OK: { bg: "#dcfce7", color: "#166534", border: "#86efac" },
  Stale: { bg: "#fef9c3", color: "#854d0e", border: "#fde047" },
  Error: { bg: "#fee2e2", color: "#991b1b", border: "#fca5a5" },
};

export default function PipelineHealth({ totalProducts, totalBrands }) {
  const stages = [
    {
      stage: "Scraper",
      status: "OK",
      records: totalProducts ?? "—",
      lastRun: "2 hours ago",
    },
    {
      stage: "Silver ETL",
      status: "OK",
      records: totalProducts ?? "—",
      lastRun: "2 hours ago",
    },
    {
      stage: "Gold Metrics",
      status: "OK",
      records: totalBrands ?? "—",
      lastRun: "2 hours ago",
    },
    {
      stage: "Vector Store",
      status: "Stale",
      records: "—",
      lastRun: "6 hours ago",
    },
  ];

  return (
    <div className={styles.wrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Stage</th>
            <th>Status</th>
            <th>Records</th>
            <th>Last Run</th>
          </tr>
        </thead>
        <tbody>
          {stages.map((row) => {
            const s = STATUS_COLORS[row.status] || STATUS_COLORS.OK;
            return (
              <tr key={row.stage}>
                <td className={styles.stageName}>{row.stage}</td>
                <td>
                  <span
                    className={styles.badge}
                    style={{
                      background: s.bg,
                      color: s.color,
                      border: `1px solid ${s.border}`,
                    }}
                  >
                    {row.status}
                  </span>
                </td>
                <td className={styles.records}>
                  {typeof row.records === "number"
                    ? row.records.toLocaleString("en-IN")
                    : row.records}
                </td>
                <td className={styles.lastRun}>{row.lastRun}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
