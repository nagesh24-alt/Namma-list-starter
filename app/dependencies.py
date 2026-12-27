from fastapi import HTTPException, Request, status

from app.config import settings


async def require_customer_id(request: Request) -> str:
    customer_id = getattr(request.state, "customer_id", None)
    if isinstance(customer_id, str) and customer_id.strip():
        return customer_id.strip()

    if settings.APP_ENV == "development":
        return "demo_customer"

    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail={
            "code": "customer_identity_unavailable",
            "message": "A trusted authentication provider must supply the customer identity.",
        },
    )
