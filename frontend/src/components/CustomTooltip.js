"use client";

export function CustomTooltip({ active, payload, label, formatValue }) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div
      style={{
        background: 'var(--color-tooltip-bg)',
        border: '0.5px solid var(--color-tooltip-border)',
        borderRadius: '8px',
        padding: '10px 14px',
        fontSize: '12px',
        color: 'var(--color-tooltip-text)',
        boxShadow: 'none',
        minWidth: '120px',
      }}
    >
      {label && (
        <p style={{ fontWeight: 600, marginBottom: 4, color: "var(--color-text)" }}>
          {label}
        </p>
      )}
      {payload.map((entry, i) => (
        <p
          key={i}
          style={{ color: entry.color || "var(--color-text-muted)", margin: "2px 0" }}
        >
          <span style={{ fontWeight: 500 }}>{entry.name}: </span>
          {formatValue ? formatValue(entry.name, entry.value) : entry.value}
        </p>
      ))}
    </div>
  );
}

export function ScatterTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null;
  const d = payload[0]?.payload;
  if (!d) return null;

  return (
    <div
      style={{
        background: 'var(--color-tooltip-bg)',
        border: '0.5px solid var(--color-tooltip-border)',
        borderRadius: '8px',
        padding: '10px 14px',
        fontSize: '12px',
        color: 'var(--color-tooltip-text)',
        boxShadow: 'none',
      }}
    >
      <p style={{ fontWeight: 600, marginBottom: 4 }}>{d.brand}</p>
      <p>Price: ₹{Number(d.average_price).toLocaleString("en-IN")}</p>
      <p>Rating: {Number(d.average_rating).toFixed(1)} ★</p>
      <p>Products: {d.product_count}</p>
    </div>
  );
}
