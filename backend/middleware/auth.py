"""API key + CORS auth dependency for FastAPI."""
import os
from fastapi import Security, HTTPException, status
from fastapi.security.api_key import APIKeyHeader

API_KEY_HEADER = APIKeyHeader(name="X-API-Key", auto_error=False)
_PLATFORM_KEY = os.getenv("PLATFORM_API_KEY", "dev-key-change-me")


def require_api_key(api_key: str = Security(API_KEY_HEADER)) -> str:
    """Dependency: validates X-API-Key header."""
    if not api_key or api_key != _PLATFORM_KEY:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"error": "unauthorized", "message": "Invalid or missing X-API-Key header."},
        )
    return api_key
