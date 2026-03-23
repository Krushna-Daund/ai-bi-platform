import sys
from pathlib import Path
from typing import Any, Dict, List

from bson import json_util
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from pymongo.errors import PyMongoError

PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.append(str(PROJECT_ROOT))

from backend.database.mongo import get_collection
from ai.insight_engine import answer_question


app = FastAPI(title="AI BI Analytics API")


class AIQueryRequest(BaseModel):
    question: str = Field(..., min_length=1)


class AIQueryResponse(BaseModel):
    question: str
    answer: str


def get_database():
    raw_collection = get_collection()
    return raw_collection.database


def to_json_serializable(data: Any) -> Any:
    return json_util.loads(json_util.dumps(data))


@app.get("/brands")
def list_brands() -> List[Dict[str, Any]]:
    try:
        database = get_database()
        documents = list(database["brand_stats"].find({}, {"_id": 0}))
        return to_json_serializable(documents)
    except PyMongoError as exc:
        raise HTTPException(status_code=500, detail=f"MongoDB error: {exc}") from exc


@app.get("/price-distribution")
def price_distribution() -> List[Dict[str, Any]]:
    try:
        database = get_database()
        documents = list(database["price_distribution"].find({}, {"_id": 0}))
        return to_json_serializable(documents)
    except PyMongoError as exc:
        raise HTTPException(status_code=500, detail=f"MongoDB error: {exc}") from exc


@app.get("/rating-distribution")
def rating_distribution() -> List[Dict[str, Any]]:
    try:
        database = get_database()
        documents = list(database["rating_distribution"].find({}, {"_id": 0}))
        return to_json_serializable(documents)
    except PyMongoError as exc:
        raise HTTPException(status_code=500, detail=f"MongoDB error: {exc}") from exc


@app.get("/stats")
def get_stats() -> Dict[str, Any]:
    try:
        database = get_database()
        clean_products_collection = database["clean_products"]

        total_products = clean_products_collection.count_documents({})

        aggregation_result = list(
            clean_products_collection.aggregate(
                [
                    {
                        "$group": {
                            "_id": None,
                            "average_price": {"$avg": "$price"},
                            "average_rating": {"$avg": "$rating"},
                        }
                    }
                ]
            )
        )
        average_price = float(aggregation_result[0]["average_price"]) if aggregation_result else 0.0
        average_rating = (
            float(aggregation_result[0]["average_rating"]) if aggregation_result else 0.0
        )

        stats = {
            "total_products": total_products,
            "average_price": round(average_price, 2),
            "average_rating": round(average_rating, 2),
        }
        return to_json_serializable(stats)
    except PyMongoError as exc:
        raise HTTPException(status_code=500, detail=f"MongoDB error: {exc}") from exc


@app.post("/ai/query", response_model=AIQueryResponse)
def query_ai(payload: AIQueryRequest) -> AIQueryResponse:
    question = payload.question.strip()
    if not question:
        raise HTTPException(status_code=400, detail="Question must not be empty.")

    try:
        answer = answer_question(question)
        return AIQueryResponse(question=question, answer=answer)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"AI engine error: {exc}") from exc


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("backend.api.main:app", host="127.0.0.1", port=8000, reload=True)
