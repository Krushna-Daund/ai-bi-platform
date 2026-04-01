"use client";

export default function SkeletonCard({ height = 200, className = "" }) {
  return (
    <div
      className={className}
      style={{
        height,
        borderRadius: 10,
        background: "linear-gradient(90deg, var(--hover,#f0efec) 25%, var(--border,#e0ded8) 50%, var(--hover,#f0efec) 75%)",
        backgroundSize: "200% 100%",
        animation: "shimmer 1.4s infinite",
        width: "100%",
      }}
    />
  );
}
