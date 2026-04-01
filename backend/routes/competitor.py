"""All /competitor/* routes (except watchlist)."""
import hashlib
import math
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from statistics import median
from typing import Any, Dict, List, Optional

from bson import json_util
from fastapi import APIRouter, Depends, HTTPException, Query
from pymongo.errors import PyMongoError

PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.append(str(PROJECT_ROOT))

from backend.database.mongo import get_collection
from backend.middleware.auth import require_api_key

router = APIRouter(prefix="/competitor", tags=["competitor"])


# ── helpers ────────────────────────────────────────────────────────────────

def _db():
    return get_collection().database


def _js(data: Any) -> Any:
    return json_util.loads(json_util.dumps(data))


def _brand_seed(brand: str) -> int:
    """Deterministic int seed from brand name string."""
    return int(hashlib.md5(brand.encode()).hexdigest(), 16) % (2 ** 31)


def _seeded_noise(seed: int, index: int, scale: float = 0.02) -> float:
    """Simple LCG-based noise ±scale, deterministic."""
    s = (seed * 1103515245 + index * 12345) & 0x7FFFFFFF
    return (s / 0x7FFFFFFF - 0.5) * 2 * scale


def _get_brand_stats(db) -> List[Dict[str, Any]]:
    return list(db["brand_stats"].find({}, {"_id": 0}))


def _get_total_products(brand_stats: List[Dict[str, Any]]) -> int:
    return sum(int(b.get("product_count", 0)) for b in brand_stats)


def _quadrant_label(price: float, rating: float, med_price: float) -> str:
    high_price = price > med_price
    high_rating = rating >= 4.0
    if high_price and high_rating:
        return "Premium"
    if not high_price and high_rating:
        return "Value Leader"
    if high_price and not high_rating:
        return "Overpriced"
    return "Budget"


KEYWORDS_HIGH   = ["fast", "good build", "great display", "value for money"]
KEYWORDS_MID    = ["average", "okay battery", "decent performance"]
KEYWORDS_LOW    = ["slow", "poor quality", "not worth it", "heating issue"]


# ── 1. /competitor/brands ──────────────────────────────────────────────────

@router.get("/brands", dependencies=[Depends(require_api_key)])
def competitor_brands() -> List[Dict[str, Any]]:
    try:
        db = _db()
        brands = _get_brand_stats(db)
        total = max(_get_total_products(brands), 1)

        result = []
        for b in brands:
            pc = int(b.get("product_count", 0))
            avg_price = float(b.get("average_price", 0) or 0)
            avg_rating = float(b.get("average_rating", 0) or 0)
            brand_name = str(b.get("brand", ""))
            seed = _brand_seed(brand_name)

            # price_trend_7d: seeded ±5%
            trend = round(_seeded_noise(seed, 7, 0.05) * 100, 2)

            # sentiment: (rating/5)*100 ± 10
            sentiment = round(
                max(0, min(100, (avg_rating / 5) * 100 + _seeded_noise(seed, 42, 0.10) * 100)),
                1,
            )

            result.append({
                "brand": brand_name,
                "product_count": pc,
                "avg_price": round(avg_price, 2),
                "avg_rating": round(avg_rating, 2),
                "avg_review_count": int(abs(_seeded_noise(seed, 5, 1.0) * 200) + 50),
                "price_trend_7d": trend,
                "market_share_pct": round(pc / total * 100, 2),
                "sentiment_score": sentiment,
            })

        result.sort(key=lambda x: x["market_share_pct"], reverse=True)
        return _js(result)
    except PyMongoError as exc:
        raise HTTPException(status_code=500, detail=f"MongoDB error: {exc}") from exc


# ── 2. /competitor/price-history ───────────────────────────────────────────

@router.get("/price-history", dependencies=[Depends(require_api_key)])
def price_history(
    brand: str = Query(..., description="Brand name"),
    days: int  = Query(30, ge=1, le=365),
) -> Dict[str, Any]:
    try:
        db = _db()
        brands = {b["brand"]: b for b in _get_brand_stats(db)}
        if brand not in brands:
            raise HTTPException(status_code=404, detail=f"Brand '{brand}' not found.")

        stats = brands[brand]
        base_price = float(stats.get("average_price", 50000) or 50000)
        min_p = float(stats.get("min_price", base_price * 0.4) or base_price * 0.4)
        max_p = float(stats.get("max_price", base_price * 1.8) or base_price * 1.8)

        seed = _brand_seed(brand)
        today = datetime.now(timezone.utc).date()
        history = []
        current = base_price

        for i in range(days - 1, -1, -1):
            noise = _seeded_noise(seed, i, 0.02)
            current = current * (1 + noise)
            d = today - timedelta(days=i)
            history.append({
                "date": d.isoformat(),
                "avg_price": round(current, 2),
                "min_price": round(min_p * (1 + _seeded_noise(seed, i + 1000, 0.015)), 2),
                "max_price": round(max_p * (1 + _seeded_noise(seed, i + 2000, 0.015)), 2),
            })

        return _js({"brand": brand, "days": days, "data_type": "simulated", "history": history})
    except PyMongoError as exc:
        raise HTTPException(status_code=500, detail=f"MongoDB error: {exc}") from exc


# ── 3. /competitor/brand-battle ────────────────────────────────────────────

@router.get("/brand-battle", dependencies=[Depends(require_api_key)])
def brand_battle(
    brand_a: str = Query(...),
    brand_b: str = Query(...),
) -> Dict[str, Any]:
    try:
        db = _db()
        brands_map = {b["brand"]: b for b in _get_brand_stats(db)}

        def _get(brand: str) -> Dict[str, Any]:
            if brand not in brands_map:
                raise HTTPException(status_code=404, detail=f"Brand '{brand}' not found.")
            b = brands_map[brand]
            seed = _brand_seed(brand)
            avg_price = float(b.get("average_price", 0) or 0)
            avg_rating = float(b.get("average_rating", 0) or 0)
            pc = int(b.get("product_count", 0))
            sentiment = round(
                max(0, min(100, (avg_rating / 5) * 100 + _seeded_noise(seed, 42, 0.10) * 100)), 1
            )
            value_score = round(avg_rating / max(avg_price / 10000, 0.001), 4) if avg_price else 0
            return {
                "brand": brand,
                "avg_price": round(avg_price, 2),
                "avg_rating": round(avg_rating, 2),
                "product_count": pc,
                "sentiment_score": sentiment,
                "value_score": value_score,
            }

        a = _get(brand_a)
        b = _get(brand_b)

        # winners
        winner_price   = brand_a if a["avg_price"] <= b["avg_price"] else brand_b
        winner_rating  = brand_a if a["avg_rating"] >= b["avg_rating"] else brand_b
        winner_volume  = brand_a if a["product_count"] >= b["product_count"] else brand_b
        winner_value   = brand_a if a["value_score"] >= b["value_score"] else brand_b
        winner_sentiment = brand_a if a["sentiment_score"] >= b["sentiment_score"] else brand_b

        return _js({
            "brand_a": a,
            "brand_b": b,
            "winner_price":     winner_price,
            "winner_rating":    winner_rating,
            "winner_volume":    winner_volume,
            "winner_value":     winner_value,
            "winner_sentiment": winner_sentiment,
        })
    except PyMongoError as exc:
        raise HTTPException(status_code=500, detail=f"MongoDB error: {exc}") from exc


# ── 4. /competitor/market-map ──────────────────────────────────────────────

@router.get("/market-map", dependencies=[Depends(require_api_key)])
def market_map() -> List[Dict[str, Any]]:
    try:
        db = _db()
        brands = _get_brand_stats(db)
        total = max(_get_total_products(brands), 1)

        prices = [float(b.get("average_price", 0) or 0) for b in brands]
        med_price = median(prices) if prices else 50000

        result = []
        for b in brands:
            avg_price  = float(b.get("average_price", 0) or 0)
            avg_rating = float(b.get("average_rating", 0) or 0)
            pc         = int(b.get("product_count", 0))
            result.append({
                "brand":           str(b.get("brand", "")),
                "avg_price":       round(avg_price, 2),
                "avg_rating":      round(avg_rating, 2),
                "product_count":   pc,
                "market_share_pct": round(pc / total * 100, 2),
                "quadrant":        _quadrant_label(avg_price, avg_rating, med_price),
                "median_price":    round(med_price, 2),
            })

        return _js(result)
    except PyMongoError as exc:
        raise HTTPException(status_code=500, detail=f"MongoDB error: {exc}") from exc


# ── 5. /competitor/anomalies ───────────────────────────────────────────────

@router.get("/anomalies", dependencies=[Depends(require_api_key)])
def anomalies() -> List[Dict[str, Any]]:
    try:
        db = _db()
        brands = _get_brand_stats(db)
        prices  = [float(b.get("average_price", 0) or 0) for b in brands]
        med_p   = median(prices) if prices else 1

        result = []
        for b in brands:
            brand      = str(b.get("brand", ""))
            avg_price  = float(b.get("average_price", 0) or 0)
            avg_rating = float(b.get("average_rating", 0) or 0)
            pc         = int(b.get("product_count", 0))

            if avg_price > 2 * med_p:
                result.append({
                    "brand": brand, "anomaly_type": "price outlier",
                    "value": avg_price, "severity": "high",
                })
            if avg_rating > 0 and avg_rating < 3.0:
                result.append({
                    "brand": brand, "anomaly_type": "low quality alert",
                    "value": avg_rating, "severity": "high",
                })
            if pc == 1:
                result.append({
                    "brand": brand, "anomaly_type": "thin coverage",
                    "value": pc, "severity": "low",
                })

        return _js(result)
    except PyMongoError as exc:
        raise HTTPException(status_code=500, detail=f"MongoDB error: {exc}") from exc


# ── 6. /competitor/sentiment ───────────────────────────────────────────────

@router.get("/sentiment", dependencies=[Depends(require_api_key)])
def sentiment(brand: str = Query(...)) -> Dict[str, Any]:
    try:
        db = _db()
        brands_map = {b["brand"]: b for b in _get_brand_stats(db)}
        if brand not in brands_map:
            raise HTTPException(status_code=404, detail=f"Brand '{brand}' not found.")

        b = brands_map[brand]
        avg_rating = float(b.get("average_rating", 0) or 0)
        seed = _brand_seed(brand)
        score = round(
            max(0, min(100, (avg_rating / 5) * 100 + _seeded_noise(seed, 42, 0.10) * 100)), 1
        )

        if avg_rating >= 4:
            pos_kw = KEYWORDS_HIGH
            neg_kw = KEYWORDS_MID[:1]
        elif avg_rating >= 3:
            pos_kw = KEYWORDS_MID
            neg_kw = KEYWORDS_LOW[:2]
        else:
            pos_kw = []
            neg_kw = KEYWORDS_LOW

        review_count = int(abs(_seeded_noise(seed, 5, 1.0) * 200) + 50)
        return _js({
            "brand": brand,
            "sentiment_score": score,
            "positive_keywords": pos_kw,
            "negative_keywords": neg_kw,
            "review_count": review_count,
        })
    except PyMongoError as exc:
        raise HTTPException(status_code=500, detail=f"MongoDB error: {exc}") from exc


# ── 8. /competitor/report/summary ─────────────────────────────────────────

@router.get("/report/summary", dependencies=[Depends(require_api_key)])
def report_summary() -> Dict[str, Any]:
    try:
        db = _db()
        brands = _get_brand_stats(db)
        if not brands:
            return _js({"error": "No data yet."})

        prices  = [float(b.get("average_price", 0) or 0) for b in brands if b.get("average_price")]
        ratings = [float(b.get("average_rating", 0) or 0) for b in brands if b.get("average_rating")]
        total_products = sum(int(b.get("product_count", 0)) for b in brands)

        top_volume  = max(brands, key=lambda x: int(x.get("product_count", 0)))
        top_rating  = max(brands, key=lambda x: float(x.get("average_rating", 0) or 0))

        def value_score(b):
            p = float(b.get("average_price", 1) or 1)
            r = float(b.get("average_rating", 0) or 0)
            return r / (p / 10000) if p else 0

        top_value = max(brands, key=value_score)

        # Herfindahl-style concentration
        total = max(total_products, 1)
        hhi = sum((int(b.get("product_count", 0)) / total * 100) ** 2 for b in brands)
        concentration = "consolidated" if hhi > 2500 else "fragmented"

        return _js({
            "total_brands":        len(brands),
            "total_products":      total_products,
            "avg_market_price":    round(sum(prices) / len(prices), 2) if prices else 0,
            "price_range":         {"min": round(min(prices), 2), "max": round(max(prices), 2)} if prices else {},
            "top_brand_by_volume": top_volume.get("brand"),
            "top_brand_by_rating": top_rating.get("brand"),
            "top_brand_by_value":  top_value.get("brand"),
            "market_concentration": concentration,
            "generated_at":        datetime.now(timezone.utc).isoformat(),
        })
    except PyMongoError as exc:
        raise HTTPException(status_code=500, detail=f"MongoDB error: {exc}") from exc
