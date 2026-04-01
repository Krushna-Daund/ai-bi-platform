"use client";
import { useEffect, useState } from "react";
import SkeletonCard from "./SkeletonCard";

export default function WatchlistTable({ brands = [] }) {
  const [watchlist, setWatchlist] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newBrand, setNewBrand] = useState("");
  const [threshold, setThreshold] = useState("");
  const [adding, setAdding] = useState(false);

  async function fetchWatchlist() {
    try {
      const res = await fetch("/api/backend/competitor/watchlist");
      if (res.ok) setWatchlist(await res.json());
    } catch {/* ignore */} finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchWatchlist();
    const interval = setInterval(fetchWatchlist, 60000);
    return () => clearInterval(interval);
  }, []);

  async function addBrand() {
    if (!newBrand || !threshold) return;
    setAdding(true);
    try {
      await fetch("/api/backend/competitor/watchlist/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brand: newBrand, alert_price_below: parseFloat(threshold) }),
      });
      setNewBrand("");
      setThreshold("");
      await fetchWatchlist();
    } finally {
      setAdding(false);
    }
  }

  async function removeBrand(brand) {
    await fetch("/api/backend/competitor/watchlist/remove", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ brand }),
    });
    await fetchWatchlist();
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Add form */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <input
          list="brand-options"
          placeholder="Brand name..."
          value={newBrand}
          onChange={(e) => setNewBrand(e.target.value)}
          style={{ flex: 2, padding: "8px 10px", borderRadius: 8, border: "0.5px solid var(--color-border)", background: "var(--color-bg-card)", color: "var(--color-text)", fontSize: 13 }}
        />
        <datalist id="brand-options">
          {brands.map((b) => <option key={b} value={b} />)}
        </datalist>
        <input
          type="number"
          placeholder="Alert below ₹..."
          value={threshold}
          onChange={(e) => setThreshold(e.target.value)}
          style={{ flex: 1, padding: "8px 10px", borderRadius: 8, border: "0.5px solid var(--color-border)", background: "var(--color-bg-card)", color: "var(--color-text)", fontSize: 13 }}
        />
        <button onClick={addBrand} disabled={adding || !newBrand || !threshold} style={{ padding: "8px 16px", borderRadius: 8, border: "none", background: "var(--color-accent)", color: "#fff", fontWeight: 600, cursor: "pointer", fontSize: 13 }}>
          {adding ? "..." : "+ Add"}
        </button>
      </div>

      {/* Table */}
      {loading ? <SkeletonCard height={180} /> : watchlist.length === 0 ? (
        <div style={{ textAlign: "center", padding: "32px 0", color: "var(--color-text-muted)", fontSize: 13 }}>
          No brands in watchlist. Add one above.
        </div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr>
                {["Brand", "Current Avg Price", "Alert Threshold", "Status", "Action"].map((h) => (
                  <th key={h} style={{ textAlign: "left", padding: "8px 12px", borderBottom: "0.5px solid var(--color-border)", fontSize: 11, fontWeight: 600, color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {watchlist.map((item) => (
                <tr key={item.brand} style={{ borderBottom: "0.5px solid var(--color-border)" }}>
                  <td style={{ padding: "10px 12px", fontWeight: 600, color: "var(--color-text)" }}>{item.brand}</td>
                  <td style={{ padding: "10px 12px", color: "var(--color-text)" }}>₹{Number(item.current_avg_price).toLocaleString("en-IN")}</td>
                  <td style={{ padding: "10px 12px", color: "var(--color-text-muted)" }}>₹{Number(item.alert_price_below).toLocaleString("en-IN")}</td>
                  <td style={{ padding: "10px 12px" }}>
                    {item.alert_triggered ? (
                      <span style={{ background: "#fee2e2", color: "#991b1b", border: "0.5px solid #fca5a5", borderRadius: 20, padding: "2px 10px", fontSize: 11, fontWeight: 600 }}>⚠ ALERT: Below Threshold</span>
                    ) : (
                      <span style={{ background: "#dcfce7", color: "#166534", border: "0.5px solid #86efac", borderRadius: 20, padding: "2px 10px", fontSize: 11, fontWeight: 600 }}>✓ On track</span>
                    )}
                  </td>
                  <td style={{ padding: "10px 12px" }}>
                    <button onClick={() => removeBrand(item.brand)} style={{ fontSize: 11, padding: "3px 10px", borderRadius: 6, border: "0.5px solid #fca5a5", background: "#fee2e2", color: "#991b1b", cursor: "pointer", fontWeight: 600 }}>Remove</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
