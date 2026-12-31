from datetime import datetime, timezone

from fastapi import HTTPException, Request, status

from app.auth import SESSION_COOKIE_NAME, hash_session_token
from app.config import settings


async def require_customer_id(request: Request) -> str:
    customer_id = getattr(request.state, "customer_id", None)
    if isinstance(customer_id, str) and customer_id.strip():
        return customer_id.strip()

    token = getattr(request, "cookies", {}).get(SESSION_COOKIE_NAME)
    if token:
        session = await request.app.state.database["sessions"].find_one(
            {"token_hash": hash_session_token(token)}
        )
        if session is not None:
            expires_at = session.get("expires_at")
            if expires_at is not None:
                if expires_at.tzinfo is None:
                    expires_at = expires_at.replace(tzinfo=timezone.utc)
                if expires_at > datetime.now(timezone.utc):
                    return session["customer_id"]
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "invalid_session", "message": "Session expired or invalid. Please sign in again."},
        )

    if settings.APP_ENV == "development":
        return "demo_customer"

    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail={
            "code": "customer_identity_unavailable",
            "message": "A trusted authentication provider must supply the customer identity.",
        },
    )
