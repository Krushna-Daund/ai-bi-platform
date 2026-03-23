import re
import sys
import unicodedata
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Iterable, List, Set, Tuple

from pymongo.errors import PyMongoError

PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.append(str(PROJECT_ROOT))

from analytics.gold_metrics import run as run_gold_metrics
from backend.database.mongo import get_collection


WHITESPACE_RE = re.compile(r"\s+")
NON_ALNUM_RE = re.compile(r"[^A-Z0-9]")


def normalize_whitespace(value: str) -> str:
    normalized = unicodedata.normalize("NFKC", value)
    return WHITESPACE_RE.sub(" ", normalized).strip()


def parse_price(value: Any) -> int | None:
    if isinstance(value, (int, float)):
        return int(float(value))

    if value is None:
        return None

    digits_only = re.sub(r"[^\d]", "", str(value))
    if not digits_only:
        return None

    try:
        return int(digits_only)
    except ValueError:
        return None


def parse_rating(value: Any) -> float:
    if isinstance(value, (int, float)):
        return float(value)

    if value is None:
        return 0.0

    match = re.search(r"\d+(?:\.\d+)?", str(value))
    if not match:
        return 0.0

    try:
        return float(match.group())
    except ValueError:
        return 0.0


def parse_review_count(value: Any) -> int:
    if isinstance(value, int):
        return value
    if isinstance(value, float):
        return int(value)

    digits_only = re.sub(r"[^\d]", "", str(value))
    return int(digits_only) if digits_only else 0


def extract_brand(product_name: str) -> str:
    first_token = product_name.split()[0].upper()
    brand = NON_ALNUM_RE.sub("", first_token)
    return brand.strip()


def clean_documents(
    raw_documents: Iterable[Dict[str, Any]],
    ) -> Tuple[int, int, List[Dict[str, Any]]]:
    processed_count = 0
    brand_set: Set[str] = set()
    cleaned_documents: List[Dict[str, Any]] = []

    for raw_doc in raw_documents:
        processed_count += 1

        product_name = normalize_whitespace(str(raw_doc.get("product_name", "")))
        if not product_name:
            continue

        brand = extract_brand(product_name)
        if not brand:
            continue
        brand_set.add(brand)

        price = parse_price(raw_doc.get("price"))
        if price is None:
            continue

        rating = parse_rating(raw_doc.get("rating"))
        review_count = parse_review_count(raw_doc.get("review_count"))
        product_url = normalize_whitespace(str(raw_doc.get("product_url", "")))

        cleaned_documents.append(
            {
                "brand": brand,
                "product_name": product_name,
                "price": int(price),
                "rating": round(float(rating), 2),
                "review_count": review_count,
                "product_url": product_url,
                "ingested_at": datetime.now(timezone.utc),
            }
        )

    return processed_count, len(brand_set), cleaned_documents


def run() -> Tuple[int, int, int]:
    try:
        database = get_collection().database
        raw_collection = database["raw_products"]
        clean_collection = database["clean_products"]

        # Rebuild Silver layer from scratch for each ETL run.
        clean_collection.delete_many({})

        raw_documents = raw_collection.find({})
        processed, brands_extracted, cleaned_documents = clean_documents(raw_documents)

        inserted_count = 0
        if cleaned_documents:
            result = clean_collection.insert_many(cleaned_documents)
            inserted_count = len(result.inserted_ids)

        return processed, inserted_count, brands_extracted
    except PyMongoError as exc:
        print(f"MongoDB error: {exc}")
        raise


if __name__ == "__main__":
    processed, inserted, brands_extracted = run()
    print(f"Total raw products processed: {processed}")
    print(f"Total cleaned products inserted: {inserted}")
    print(f"Brands extracted: {brands_extracted}")

    brands_analyzed, analytics_created = run_gold_metrics()
    print(f"Total brands analyzed: {brands_analyzed}")
    print(f"Total analytics records created: {analytics_created}")
