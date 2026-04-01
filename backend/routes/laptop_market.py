"""Laptop Market Insights — /api/laptop-market-insights endpoint."""

import csv
import logging
from pathlib import Path
from typing import Any, Dict, List

from fastapi import APIRouter, HTTPException

router = APIRouter(prefix="/api", tags=["laptop-market"])

PROJECT_ROOT = Path(__file__).resolve().parents[2]
GOLD_FILE = PROJECT_ROOT / "data_pipeline" / "gold" / "laptop_market_metrics.csv"
SILVER_FILE = PROJECT_ROOT / "data_pipeline" / "silver" / "amazon_laptops_clean.csv"

logger = logging.getLogger(__name__)


def _safe_float(val: Any) -> float:
    try:
        return float(val) if val not in (None, "", "None") else 0.0
    except (ValueError, TypeError):
        return 0.0


def _safe_int(val: Any) -> int:
    try:
        return int(float(val)) if val not in (None, "", "None") else 0
    except (ValueError, TypeError):
        return 0


def _read_gold_metrics() -> List[Dict[str, Any]]:
    """Read the gold CSV and return list of brand records."""
    if not GOLD_FILE.exists():
        return []

    records = []
    with open(GOLD_FILE, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            records.append({
                "brand": row.get("brand", ""),
                "total_products": _safe_int(row.get("total_products")),
                "avg_price": _safe_float(row.get("avg_price")),
                "avg_rating": _safe_float(row.get("avg_rating")),
                "total_reviews": _safe_int(row.get("total_reviews")),
                "avg_discount": _safe_float(row.get("avg_discount")),
            })
    return records


def _read_top_products(limit: int = 10) -> List[Dict[str, Any]]:
    """Read silver CSV and return top products sorted by review_count."""
    if not SILVER_FILE.exists():
        return []

    products = []
    with open(SILVER_FILE, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            products.append({
                "product_name": row.get("product_name", ""),
                "brand": row.get("brand", ""),
                "price": _safe_float(row.get("price")),
                "rating": _safe_float(row.get("rating")),
                "review_count": _safe_int(row.get("review_count")),
                "discount_percent": _safe_float(row.get("discount_percent")),
                "product_url": row.get("product_url", ""),
            })

    products.sort(key=lambda x: x["review_count"], reverse=True)
    return products[:limit]


@router.get("/laptop-market-insights")
def laptop_market_insights() -> Dict[str, Any]:
    """Return aggregated laptop market insights from the data pipeline."""
    try:
        brand_metrics = _read_gold_metrics()
        top_products = _read_top_products(limit=10)

        if not brand_metrics:
            return {
                "status": "no_data",
                "message": "No pipeline data available. Run the data pipeline first.",
                "total_products": 0,
                "avg_price": 0,
                "avg_rating": 0,
                "total_reviews": 0,
                "brand_distribution": [],
                "top_products_by_reviews": [],
            }

        total_products = sum(b["total_products"] for b in brand_metrics)
        total_reviews = sum(b["total_reviews"] for b in brand_metrics)

        # Weighted averages
        total_price_weighted = sum(b["avg_price"] * b["total_products"] for b in brand_metrics)
        avg_price = round(total_price_weighted / total_products, 2) if total_products else 0

        rated_brands = [b for b in brand_metrics if b["avg_rating"] > 0]
        total_rated_products = sum(b["total_products"] for b in rated_brands)
        total_rating_weighted = sum(b["avg_rating"] * b["total_products"] for b in rated_brands)
        avg_rating = round(total_rating_weighted / total_rated_products, 2) if total_rated_products else 0

        # Brand distribution with market share
        brand_distribution = []
        for b in brand_metrics:
            share = round(b["total_products"] / total_products * 100, 1) if total_products else 0
            brand_distribution.append({
                **b,
                "market_share_pct": share,
            })

        return {
            "status": "ok",
            "total_products": total_products,
            "avg_price": avg_price,
            "avg_rating": avg_rating,
            "total_reviews": total_reviews,
            "total_brands": len(brand_metrics),
            "brand_distribution": brand_distribution,
            "top_products_by_reviews": top_products,
        }

    except Exception as exc:
        logger.error(f"Error reading pipeline data: {exc}")
        raise HTTPException(status_code=500, detail=f"Error reading pipeline data: {exc}") from exc
