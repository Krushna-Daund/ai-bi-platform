"""
track_history.py — Reads brand_stats and upserts today's price_history + market_snapshots.
Run after gold_metrics.py: python -m analytics.track_history
"""
import sys
from datetime import datetime, timezone
from pathlib import Path
from statistics import mean

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.append(str(PROJECT_ROOT))

from backend.database.mongo import get_collection


def run():
    db = get_collection().database
    brand_stats = list(db["brand_stats"].find({}, {"_id": 0}))
    if not brand_stats:
        print("No brand_stats found. Run gold_metrics.py first.")
        return

    today = datetime.now(timezone.utc).date().isoformat()
    price_history_col = db["price_history"]
    market_snapshots_col = db["market_snapshots"]

    # Upsert price history for each brand
    upserted = 0
    for b in brand_stats:
        brand = b.get("brand", "")
        avg_price = float(b.get("average_price", 0) or 0)
        min_price = float(b.get("min_price", 0) or 0)
        max_price = float(b.get("max_price", 0) or 0)

        price_history_col.update_one(
            {"brand": brand, "date": today},
            {"$set": {
                "brand": brand,
                "date": today,
                "avg_price": round(avg_price, 2),
                "min_price": round(min_price, 2),
                "max_price": round(max_price, 2),
                "recorded_at": datetime.now(timezone.utc).isoformat(),
            }},
            upsert=True,
        )
        upserted += 1

    # Ensure indexes
    price_history_col.create_index([("brand", 1), ("date", 1)])

    # Write market snapshot
    prices = [float(b.get("average_price", 0) or 0) for b in brand_stats if b.get("average_price")]
    ratings = [float(b.get("average_rating", 0) or 0) for b in brand_stats if b.get("average_rating")]
    total_products = sum(int(b.get("product_count", 0)) for b in brand_stats)

    market_snapshots_col.update_one(
        {"snapshot_date": today},
        {"$set": {
            "snapshot_date": today,
            "total_products": total_products,
            "avg_price": round(mean(prices), 2) if prices else 0,
            "avg_rating": round(mean(ratings), 2) if ratings else 0,
            "brand_count": len(brand_stats),
            "recorded_at": datetime.now(timezone.utc).isoformat(),
        }},
        upsert=True,
    )

    print(f"[track_history] Upserted {upserted} brand price records for {today}.")
    print(f"[track_history] Market snapshot written: {total_products} products, {len(brand_stats)} brands.")


if __name__ == "__main__":
    run()
