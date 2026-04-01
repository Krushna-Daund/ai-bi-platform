"""Analytics routes — /brands, /stats, /price-distribution, /rating-distribution."""
from typing import Any, Dict, List

from bson import json_util
from fastapi import APIRouter, HTTPException
from pymongo.errors import PyMongoError

from backend.database.mongo import get_collection

router = APIRouter(tags=["analytics"])


def _db():
    return get_collection().database


def _js(data: Any) -> Any:
    return json_util.loads(json_util.dumps(data))


@router.get("/brands")
def list_brands() -> List[Dict[str, Any]]:
    try:
        documents = list(_db()["brand_stats"].find({}, {"_id": 0}))
        return _js(documents)
    except PyMongoError as exc:
        raise HTTPException(status_code=500, detail=f"MongoDB error: {exc}") from exc


@router.get("/price-distribution")
def price_distribution() -> List[Dict[str, Any]]:
    try:
        documents = list(_db()["price_distribution"].find({}, {"_id": 0}))
        return _js(documents)
    except PyMongoError as exc:
        raise HTTPException(status_code=500, detail=f"MongoDB error: {exc}") from exc


@router.get("/rating-distribution")
def rating_distribution() -> List[Dict[str, Any]]:
    try:
        documents = list(_db()["rating_distribution"].find({}, {"_id": 0}))
        return _js(documents)
    except PyMongoError as exc:
        raise HTTPException(status_code=500, detail=f"MongoDB error: {exc}") from exc


@router.get("/stats")
def get_stats() -> Dict[str, Any]:
    try:
        clean_products = _db()["clean_products"]
        total_products = clean_products.count_documents({})
        agg = list(
            clean_products.aggregate(
                [{"$group": {"_id": None, "average_price": {"$avg": "$price"}, "average_rating": {"$avg": "$rating"}}}]
            )
        )
        average_price = float(agg[0]["average_price"]) if agg else 0.0
        average_rating = float(agg[0]["average_rating"]) if agg else 0.0
        stats = {
            "total_products": total_products,
            "average_price": round(average_price, 2),
            "average_rating": round(average_rating, 2),
        }
        return _js(stats)
    except PyMongoError as exc:
        raise HTTPException(status_code=500, detail=f"MongoDB error: {exc}") from exc
