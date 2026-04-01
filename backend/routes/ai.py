"""AI routes — /ai/query, /ai/market-insight."""
from fastapi import APIRouter, Depends

from backend.middleware.auth import require_api_key
from ai.engine import query_insight

router = APIRouter(prefix="/ai", tags=["ai"])


@router.post("/query", dependencies=[Depends(require_api_key)])
async def ai_query(body: dict):
    question = body.get("question", "")
    if not question.strip():
        return {"answer": "Please provide a question."}
    try:
        answer = query_insight(question)
        return {"answer": answer}
    except Exception as e:
        return {"answer": f"AI engine error: {str(e)}"}


@router.post("/market-insight", dependencies=[Depends(require_api_key)])
async def ai_market_insight(body: dict):
    topic = body.get("topic", "general market summary")
    try:
        answer = query_insight(topic)
        return {"answer": answer, "topic": topic}
    except Exception as e:
        return {"answer": f"AI engine error: {str(e)}", "topic": topic}
