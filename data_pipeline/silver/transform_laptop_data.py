"""
Silver Layer — Transform & Clean Laptop Data
Reads raw bronze CSV, cleans and normalizes, outputs clean CSV.
"""

import csv
import logging
import re
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional

PROJECT_ROOT = Path(__file__).resolve().parents[2]

BRONZE_FILE = PROJECT_ROOT / "data_pipeline" / "bronze" / "amazon_laptops_raw.csv"
SILVER_DIR = PROJECT_ROOT / "data_pipeline" / "silver"
OUTPUT_FILE = SILVER_DIR / "amazon_laptops_clean.csv"

CSV_FIELDS = [
    "rank_position",
    "product_name",
    "brand",
    "price",
    "original_price",
    "discount_percent",
    "rating",
    "review_count",
    "product_url",
]

# Known brand name normalization map
BRAND_ALIASES = {
    "HP": "HP",
    "HEWLETT": "HP",
    "DELL": "DELL",
    "LENOVO": "LENOVO",
    "ASUS": "ASUS",
    "ACER": "ACER",
    "APPLE": "APPLE",
    "MSI": "MSI",
    "SAMSUNG": "SAMSUNG",
    "MICROSOFT": "MICROSOFT",
    "AVITA": "AVITA",
    "REALME": "REALME",
    "INFINIX": "INFINIX",
    "XIAOMI": "XIAOMI",
    "REDMI": "XIAOMI",
    "MI": "XIAOMI",
    "LG": "LG",
    "HONOR": "HONOR",
    "CHUWI": "CHUWI",
    "PRIMEBOOK": "PRIMEBOOK",
    "ULTIMUS": "ULTIMUS",
    "WINGS": "WINGS",
    "COCONICS": "COCONICS",
    "ZEBRONICS": "ZEBRONICS",
    "NOKIA": "NOKIA",
    "THOMSON": "THOMSON",
    "ALIENWARE": "DELL",
    "VAIO": "VAIO",
    "GIGABYTE": "GIGABYTE",
    "COLORFUL": "COLORFUL",
    "AXL": "AXL",
}

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger(__name__)


def _to_float(val: Optional[str]) -> Optional[float]:
    """Safely convert a string to float, removing ₹ and commas."""
    if val is None or str(val).strip() == "":
        return None
    cleaned = re.sub(r"[₹,\s]", "", str(val))
    try:
        return float(cleaned)
    except ValueError:
        return None


def _normalize_brand(raw_brand: str) -> str:
    """Normalize brand name to uppercase standard form."""
    upper = raw_brand.strip().upper()
    return BRAND_ALIASES.get(upper, upper)


def _compute_discount(price: Optional[float], original: Optional[float]) -> Optional[float]:
    """Compute discount % from price and original price."""
    if price is None or original is None:
        return None
    if original <= 0 or price >= original:
        return None
    return round((original - price) / original * 100, 1)


def transform(input_path: Path = BRONZE_FILE) -> List[Dict[str, Any]]:
    """Read bronze CSV, clean and transform data, return cleaned rows."""
    if not input_path.exists():
        logger.error(f"Bronze file not found: {input_path}")
        return []

    seen_urls = set()
    cleaned_rows: List[Dict[str, Any]] = []
    skipped = 0

    with open(input_path, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            # Clean price fields
            price = _to_float(row.get("price"))
            original_price = _to_float(row.get("original_price"))

            # Skip rows with no price at all
            if price is None:
                skipped += 1
                continue

            # Normalize brand
            raw_brand = row.get("brand", "")
            brand = _normalize_brand(raw_brand) if raw_brand else ""
            if not brand:
                # Try to extract from product name
                product_name = row.get("product_name", "")
                if product_name:
                    brand = _normalize_brand(product_name.split()[0])

            # Discount
            raw_discount = _to_float(row.get("discount_percent"))
            if raw_discount is None:
                raw_discount = _compute_discount(price, original_price)

            # Rating
            rating = _to_float(row.get("rating"))
            if rating is None:
                rating = 0.0

            # Review count
            review_str = row.get("review_count", "")
            review_count = int(_to_float(review_str) or 0)

            # Deduplicate by product URL
            product_url = (row.get("product_url") or "").strip()
            if product_url and product_url in seen_urls:
                skipped += 1
                continue
            if product_url:
                seen_urls.add(product_url)

            cleaned_rows.append({
                "rank_position": row.get("rank_position", ""),
                "product_name": (row.get("product_name") or "").strip(),
                "brand": brand,
                "price": price,
                "original_price": original_price,
                "discount_percent": raw_discount,
                "rating": round(rating, 1),
                "review_count": review_count,
                "product_url": product_url,
            })

    logger.info(f"Transformed {len(cleaned_rows)} products ({skipped} skipped/duplicates)")
    return cleaned_rows


def save_to_csv(rows: List[Dict[str, Any]], output_path: Path = OUTPUT_FILE) -> Path:
    """Save cleaned rows to silver CSV."""
    output_path.parent.mkdir(parents=True, exist_ok=True)

    with open(output_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=CSV_FIELDS)
        writer.writeheader()
        for row in rows:
            writer.writerow(row)

    logger.info(f"Saved {len(rows)} clean products to {output_path}")
    return output_path


def run() -> Path:
    """Run the full silver transformation."""
    rows = transform()
    return save_to_csv(rows)


if __name__ == "__main__":
    output = run()
    print(f"Silver layer output: {output}")
