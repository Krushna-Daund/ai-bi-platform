import re
import sys
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Tuple

from pymongo.errors import PyMongoError

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.append(str(PROJECT_ROOT))

from backend.database.mongo import get_collection


PRICE_BUCKETS = ("0-30000", "30000-50000", "50000-80000", "80000+")
RATING_BUCKETS = ("0-3", "3-4", "4-5")


def resolve_brand(document: Dict[str, Any]) -> str:
    brand = str(document.get("brand", "")).strip()
    if brand:
        return brand

    product_name = str(document.get("product_name", "")).strip()
    if not product_name:
        return ""

    return product_name.split()[0]


def parse_price(value: Any) -> Optional[float]:
    if isinstance(value, (int, float)):
        return float(value)

    if value is None:
        return None

    digits = re.sub(r"[^\d.]", "", str(value))
    if not digits or digits == ".":
        return None

    try:
        return float(digits)
    except ValueError:
        return None


def parse_rating(value: Any) -> Optional[float]:
    if isinstance(value, (int, float)):
        return float(value)

    if value is None:
        return None

    match = re.search(r"\d+(?:\.\d+)?", str(value))
    if not match:
        return None

    try:
        return float(match.group())
    except ValueError:
        return None


def get_price_bucket(price: float) -> str:
    if price < 30000:
        return "0-30000"
    if price < 50000:
        return "30000-50000"
    if price < 80000:
        return "50000-80000"
    return "80000+"


def get_rating_bucket(rating: float) -> str:
    if rating < 3:
        return "0-3"
    if rating < 4:
        return "3-4"
    return "4-5"


def build_brand_stats(documents: Iterable[Dict[str, Any]]) -> List[Dict[str, Any]]:
    stats_by_brand: Dict[str, Dict[str, float]] = {}

    for document in documents:
        brand = resolve_brand(document)
        if not brand:
            continue

        price = parse_price(document.get("price"))
        rating = parse_rating(document.get("rating"))

        brand_stats = stats_by_brand.setdefault(
            brand,
            {
                "product_count": 0,
                "price_sum": 0.0,
                "price_count": 0,
                "rating_sum": 0.0,
                "rating_count": 0,
            },
        )

        brand_stats["product_count"] += 1

        if price is not None and price >= 0:
            brand_stats["price_sum"] += price
            brand_stats["price_count"] += 1

        if rating is not None and 0 <= rating <= 5:
            brand_stats["rating_sum"] += rating
            brand_stats["rating_count"] += 1

    records: List[Dict[str, Any]] = []
    for brand, stats in stats_by_brand.items():
        price_count = int(stats["price_count"])
        rating_count = int(stats["rating_count"])
        average_price = stats["price_sum"] / price_count if price_count else 0.0
        average_rating = stats["rating_sum"] / rating_count if rating_count else 0.0

        records.append(
            {
                "brand": brand,
                "product_count": int(stats["product_count"]),
                "average_price": round(average_price, 2),
                "average_rating": round(average_rating, 2),
            }
        )

    records.sort(key=lambda item: (-item["product_count"], item["brand"]))
    return records


def build_price_distribution(documents: Iterable[Dict[str, Any]]) -> List[Dict[str, Any]]:
    counts = {bucket: 0 for bucket in PRICE_BUCKETS}

    for document in documents:
        price = parse_price(document.get("price"))
        if price is None or price < 0:
            continue

        bucket = get_price_bucket(price)
        counts[bucket] += 1

    return [{"price_bucket": bucket, "count": counts[bucket]} for bucket in PRICE_BUCKETS]


def build_rating_distribution(documents: Iterable[Dict[str, Any]]) -> List[Dict[str, Any]]:
    counts = {bucket: 0 for bucket in RATING_BUCKETS}

    for document in documents:
        rating = parse_rating(document.get("rating"))
        if rating is None or rating < 0 or rating > 5:
            continue

        bucket = get_rating_bucket(rating)
        counts[bucket] += 1

    return [{"rating_bucket": bucket, "count": counts[bucket]} for bucket in RATING_BUCKETS]


def run() -> Tuple[int, int]:
    try:
        database = get_collection().database

        clean_products_collection = database["clean_products"]
        brand_stats_collection = database["brand_stats"]
        price_distribution_collection = database["price_distribution"]
        rating_distribution_collection = database["rating_distribution"]

        clean_documents = list(
            clean_products_collection.find(
                {},
                {"_id": 0, "brand": 1, "product_name": 1, "price": 1, "rating": 1},
            )
        )

        brand_stats_records = build_brand_stats(clean_documents)
        price_distribution_records = build_price_distribution(clean_documents)
        rating_distribution_records = build_rating_distribution(clean_documents)

        brand_stats_collection.delete_many({})
        price_distribution_collection.delete_many({})
        rating_distribution_collection.delete_many({})

        if brand_stats_records:
            brand_stats_collection.insert_many(brand_stats_records)
        if price_distribution_records:
            price_distribution_collection.insert_many(price_distribution_records)
        if rating_distribution_records:
            rating_distribution_collection.insert_many(rating_distribution_records)

        total_brands_analyzed = len(brand_stats_records)
        total_analytics_records_created = (
            len(brand_stats_records) + len(price_distribution_records) + len(rating_distribution_records)
        )
        return total_brands_analyzed, total_analytics_records_created
    except PyMongoError as exc:
        print(f"MongoDB error: {exc}")
        raise


if __name__ == "__main__":
    brands_analyzed, analytics_created = run()
    print(f"Total brands analyzed: {brands_analyzed}")
    print(f"Total analytics records created: {analytics_created}")
