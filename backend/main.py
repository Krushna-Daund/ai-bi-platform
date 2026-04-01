"""AI BI Analytics API — main application entry point."""
import os
import sys
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# ── ensure project root is on PYTHONPATH ───────────────────────────────────
PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.append(str(PROJECT_ROOT))

from backend.routes.analytics import router as analytics_router
from backend.routes.competitor import router as competitor_router
from backend.routes.watchlist import router as watchlist_router
from backend.routes.ai import router as ai_router
from backend.routes.laptop_market import router as laptop_market_router

# ── optional slowapi rate limiting ─────────────────────────────────────────
try:
    from slowapi import Limiter, _rate_limit_exceeded_handler
    from slowapi.util import get_remote_address
    from slowapi.errors import RateLimitExceeded

    limiter = Limiter(key_func=get_remote_address)
    _SLOWAPI_AVAILABLE = True
except ImportError:
    limiter = None
    _SLOWAPI_AVAILABLE = False

# ── app setup ──────────────────────────────────────────────────────────────
app = FastAPI(title="AI BI Analytics API", version="2.0.0")

if _SLOWAPI_AVAILABLE and limiter is not None:
    app.state.limiter = limiter
    app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# ── CORS ───────────────────────────────────────────────────────────────────
_allowed_origin = os.getenv("ALLOWED_ORIGIN", "http://localhost:3000")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[_allowed_origin],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── routers ────────────────────────────────────────────────────────────────
app.include_router(analytics_router)
app.include_router(competitor_router)
app.include_router(watchlist_router)
app.include_router(ai_router)
app.include_router(laptop_market_router)


# ── health check ───────────────────────────────────────────────────────────
@app.get("/health")
async def health():
    try:
        from backend.database.mongo import get_collection
        import chromadb, os
        db = get_collection().database
        chroma = chromadb.PersistentClient(path="./ai/chroma_db")
        col = chroma.get_or_create_collection("laptop_insights")
        return {
            "status": "ok",
            "mongodb": {
                "clean_products": db["clean_products"].count_documents({}),
                "brand_stats": db["brand_stats"].count_documents({}),
                "price_history": db["price_history"].count_documents({}),
                "watchlist": db["watchlist"].count_documents({}),
            },
            "vector_store_docs": col.count(),
            "groq_key_set": bool(os.getenv("GROQ_API_KEY")),
            "platform_key_set": bool(os.getenv("PLATFORM_API_KEY")),
        }
    except Exception as e:
        return {"status": "error", "detail": str(e)}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.main:app", host="127.0.0.1", port=8001, reload=True)
