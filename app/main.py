
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pymongo.errors import PyMongoError

from app.config import settings
from app.db import create_indexes, create_mongo_client
from app.routes import auth, categories, price_records, products, purchases, shopping_lists


@asynccontextmanager
async def lifespan(app: FastAPI):
    client = create_mongo_client()

    try:
        await client.admin.command("ping")
        app.state.mongo_client = client
        app.state.database = client[settings.MONGODB_DATABASE]
        await create_indexes(app.state.database)

        yield

    finally:
        await client.close()


app = FastAPI(
    title=settings.APP_NAME,
    version="0.1.0",
    description="Customer-managed everyday shopping passbook.",
    lifespan=lifespan,
)


@app.exception_handler(HTTPException)
async def http_exception_handler(_request: Request, exc: HTTPException):
    del _request
    if isinstance(exc.detail, dict):
        error = exc.detail
    else:
        error = {"code": "http_error", "message": str(exc.detail)}
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": error},
        headers=exc.headers,
    )


@app.exception_handler(RequestValidationError)
async def request_validation_exception_handler(_request: Request, exc: RequestValidationError):
    del _request
    details = [
        {
            "location": list(error["loc"]),
            "message": error["msg"],
            "type": error["type"],
        }
        for error in exc.errors()
    ]
    return JSONResponse(
        status_code=422,
        content={
            "error": {
                "code": "validation_error",
                "message": "Request validation failed",
                "details": details,
            }
        },
    )


@app.get("/")
async def root():
    return {
        "application": settings.APP_NAME,
        "environment": settings.APP_ENV,
        "message": "NammaList API is running",
    }


@app.get("/api/v1/health")
async def health(request: Request):
    try:
        await request.app.state.mongo_client.admin.command("ping")

        return {
            "status": "healthy",
            "database": "connected",
        }

    except (PyMongoError, AttributeError):
        return JSONResponse(
            status_code=503,
            content={
                "status": "unhealthy",
                "database": "unavailable",
            },
        )


# Keep the API status and health routes above the frontend mount. The UI and
# its relative CSS/JS assets are served together under /ui/.
FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"
app.include_router(shopping_lists.router)
app.include_router(purchases.router)
app.include_router(categories.router)
app.include_router(products.router)
app.include_router(price_records.router)
app.include_router(auth.router)
app.mount("/ui", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")
