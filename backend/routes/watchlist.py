"""Watchlist CRUD endpoints — /competitor/watchlist/*"""
import os
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

from bson import json_util
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from pymongo.errors import PyMongoError

PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.append(str(PROJECT_ROOT))

from backend.database.mongo import get_collection
from backend.middleware.auth import require_api_key

router = APIRouter(prefix="/competitor/watchlist", tags=["watchlist"])


def _db():
    return get_collection().database


def _to_json(data: Any) -> Any:
    return json_util.loads(json_util.dumps(data))


class WatchlistAddRequest(BaseModel):
    brand: str
    alert_price_below: float


class WatchlistRemoveRequest(BaseModel):
    brand: str


@router.get("", dependencies=[Depends(require_api_key)])
def get_watchlist() -> List[Dict[str, Any]]:
    try:
        db = _db()
        items = list(db["watchlist"].find({}, {"_id": 0}))
        brand_stats = {
            b["brand"]: b
            for b in db["brand_stats"].find({}, {"_id": 0})
        }
        result = []
        for item in items:
            brand = item.get("brand", "")
            stats = brand_stats.get(brand, {})
            current_price = float(stats.get("avg_price", 0) or 0)
            threshold = float(item.get("alert_price_below", 0))
            result.append({
                "brand": brand,
                "current_avg_price": round(current_price, 2),
                "alert_price_below": threshold,
                "alert_triggered": current_price < threshold and threshold > 0,
                "added_at": item.get("added_at", ""),
            })
        return _to_json(result)
    except PyMongoError as exc:
        raise HTTPException(status_code=500, detail=f"MongoDB error: {exc}") from exc


@router.post("/add", dependencies=[Depends(require_api_key)])
def add_to_watchlist(payload: WatchlistAddRequest) -> Dict[str, Any]:
    try:
        db = _db()
        db["watchlist"].update_one(
            {"brand": payload.brand},
            {
                "$set": {
                    "brand": payload.brand,
                    "alert_price_below": payload.alert_price_below,
                    "added_at": datetime.now(timezone.utc).isoformat(),
                }
            },
            upsert=True,
        )
        return {"status": "ok", "brand": payload.brand}
    except PyMongoError as exc:
        raise HTTPException(status_code=500, detail=f"MongoDB error: {exc}") from exc


@router.post("/remove", dependencies=[Depends(require_api_key)])
def remove_from_watchlist(payload: WatchlistRemoveRequest) -> Dict[str, Any]:
    try:
        db = _db()
        result = db["watchlist"].delete_one({"brand": payload.brand})
        if result.deleted_count == 0:
            raise HTTPException(status_code=404, detail=f"Brand '{payload.brand}' not in watchlist.")
        return {"status": "ok", "brand": payload.brand}
    except PyMongoError as exc:
        raise HTTPException(status_code=500, detail=f"MongoDB error: {exc}") from exc
