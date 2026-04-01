"""
Gold Layer — Laptop Market Metrics Aggregation
Reads clean silver CSV, aggregates by brand, outputs gold metrics CSV.
"""

import csv
import logging
from collections import defaultdict
from pathlib import Path
from typing import Any, Dict, List

PROJECT_ROOT = Path(__file__).resolve().parents[2]

SILVER_FILE = PROJECT_ROOT / "data_pipeline" / "silver" / "amazon_laptops_clean.csv"
GOLD_DIR = PROJECT_ROOT / "data_pipeline" / "gold"
OUTPUT_FILE = GOLD_DIR / "laptop_market_metrics.csv"

GOLD_FIELDS = [
    "brand",
    "total_products",
    "avg_price",
    "avg_rating",
    "total_reviews",
    "avg_discount",
]

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger(__name__)


def _safe_float(val: Any) -> float:
    """Safely convert to float, defaulting to 0.0."""
    try:
        return float(val) if val not in (None, "", "None") else 0.0
    except (ValueError, TypeError):
        return 0.0


def _safe_int(val: Any) -> int:
    """Safely convert to int, defaulting to 0."""
    try:
        return int(float(val)) if val not in (None, "", "None") else 0
    except (ValueError, TypeError):
        return 0


def aggregate(input_path: Path = SILVER_FILE) -> List[Dict[str, Any]]:
    """Read silver CSV and aggregate metrics by brand."""
    if not input_path.exists():
        logger.error(f"Silver file not found: {input_path}")
        return []

    brand_data: Dict[str, Dict[str, Any]] = defaultdict(
        lambda: {
            "total_products": 0,
            "price_sum": 0.0,
            "rating_sum": 0.0,
            "rating_count": 0,
            "total_reviews": 0,
            "discount_sum": 0.0,
            "discount_count": 0,
        }
    )

    with open(input_path, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            brand = (row.get("brand") or "UNKNOWN").strip()
            if not brand:
                brand = "UNKNOWN"

            stats = brand_data[brand]
            stats["total_products"] += 1

            price = _safe_float(row.get("price"))
            stats["price_sum"] += price

            rating = _safe_float(row.get("rating"))
            if rating > 0:
                stats["rating_sum"] += rating
                stats["rating_count"] += 1

            stats["total_reviews"] += _safe_int(row.get("review_count"))

            discount = _safe_float(row.get("discount_percent"))
            if discount > 0:
                stats["discount_sum"] += discount
                stats["discount_count"] += 1

    # Build output records
    records: List[Dict[str, Any]] = []
    for brand, stats in brand_data.items():
        n = stats["total_products"]
        records.append({
            "brand": brand,
            "total_products": n,
            "avg_price": round(stats["price_sum"] / n, 2) if n else 0,
            "avg_rating": round(stats["rating_sum"] / stats["rating_count"], 2) if stats["rating_count"] else 0,
            "total_reviews": stats["total_reviews"],
            "avg_discount": round(stats["discount_sum"] / stats["discount_count"], 1) if stats["discount_count"] else 0,
        })

    # Sort by total products descending
    records.sort(key=lambda x: (-x["total_products"], x["brand"]))

    logger.info(f"Aggregated {len(records)} brands from {sum(r['total_products'] for r in records)} products")
    return records


def save_to_csv(records: List[Dict[str, Any]], output_path: Path = OUTPUT_FILE) -> Path:
    """Save aggregated metrics to gold CSV."""
    output_path.parent.mkdir(parents=True, exist_ok=True)

    with open(output_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=GOLD_FIELDS)
        writer.writeheader()
        writer.writerows(records)

    logger.info(f"Saved {len(records)} brand metrics to {output_path}")
    return output_path


def run() -> Path:
    """Run the full gold aggregation."""
    records = aggregate()
    return save_to_csv(records)


if __name__ == "__main__":
    output = run()
    print(f"Gold layer output: {output}")
