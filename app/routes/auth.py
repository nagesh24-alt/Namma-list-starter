from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, HTTPException, Request, Response, status
from pymongo.errors import DuplicateKeyError

from app.auth import (
    SESSION_COOKIE_NAME,
    SESSION_TTL_DAYS,
    generate_session_token,
    hash_password,
    hash_session_token,
    verify_password,
)
from app.repositories import new_id
from app.schemas import AuthUserResponse, DataResponse, LanguageUpdateRequest, LoginRequest, RegisterRequest

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])


def _user_response(user: dict) -> AuthUserResponse:
    return AuthUserResponse(id=user["_id"], username=user["username"], age=user["age"], created_at=user["created_at"], preferred_language=user.get("preferred_language", "en"))


async def _create_session(request: Request, response: Response, customer_id: str) -> None:
    token = generate_session_token()
    now = datetime.now(timezone.utc)
    await request.app.state.database["sessions"].insert_one({
        "token_hash": hash_session_token(token),
        "customer_id": customer_id,
        "created_at": now,
        "expires_at": now + timedelta(days=SESSION_TTL_DAYS),
    })
    response.set_cookie(
        SESSION_COOKIE_NAME,
        token,
        httponly=True,
        samesite="lax",
        secure=False,
        max_age=SESSION_TTL_DAYS * 86400,
        path="/",
    )


def _unauthenticated() -> HTTPException:
    return HTTPException(401, {"code": "unauthenticated", "message": "Not signed in."})


@router.post("/register", status_code=status.HTTP_201_CREATED, response_model=DataResponse[AuthUserResponse])
async def register(payload: RegisterRequest, request: Request, response: Response):
    now = datetime.now(timezone.utc)
    user_id = new_id()
    user = {
        "_id": user_id,
        "username": payload.username,
        "username_lower": payload.username.lower(),
        "age": payload.age,
        "preferred_language": payload.preferred_language,
        "password_hash": hash_password(payload.password),
        "created_at": now,
        "updated_at": now,
    }
    try:
        await request.app.state.database["users"].insert_one(user)
    except DuplicateKeyError:
        raise HTTPException(409, {"code": "username_taken", "message": "Username is already registered."})
    await _create_session(request, response, user_id)
    return DataResponse[AuthUserResponse](data=_user_response(user))


@router.post("/login", response_model=DataResponse[AuthUserResponse])
async def login(payload: LoginRequest, request: Request, response: Response):
    user = await request.app.state.database["users"].find_one({"username_lower": payload.username.lower()})
    if user is None or not verify_password(payload.password, user.get("password_hash", "")):
        raise HTTPException(401, {"code": "invalid_credentials", "message": "Invalid username or password."})
    await _create_session(request, response, user["_id"])
    return DataResponse[AuthUserResponse](data=_user_response(user))


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(request: Request, response: Response):
    token = request.cookies.get(SESSION_COOKIE_NAME)
    if token:
        await request.app.state.database["sessions"].delete_one({"token_hash": hash_session_token(token)})
    response.delete_cookie(SESSION_COOKIE_NAME, path="/")
    return Response(status_code=status.HTTP_204_NO_CONTENT, headers=response.headers)


@router.get("/me", response_model=DataResponse[AuthUserResponse])
async def me(request: Request):
    token = request.cookies.get(SESSION_COOKIE_NAME)
    if not token:
        raise _unauthenticated()
    session = await request.app.state.database["sessions"].find_one({"token_hash": hash_session_token(token)})
    if session is None:
        raise _unauthenticated()
    expires_at = session.get("expires_at")
    if expires_at is None:
        raise _unauthenticated()
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at <= datetime.now(timezone.utc):
        raise _unauthenticated()
    user = await request.app.state.database["users"].find_one({"_id": session["customer_id"]})
    if user is None:
        raise _unauthenticated()
    return DataResponse[AuthUserResponse](data=_user_response(user))


@router.patch("/me/language", response_model=DataResponse[AuthUserResponse])
async def update_language(payload: LanguageUpdateRequest, request: Request):
    token = request.cookies.get(SESSION_COOKIE_NAME)
    if not token:
        raise _unauthenticated()
    database = request.app.state.database
    session = await database["sessions"].find_one({"token_hash": hash_session_token(token)})
    if session is None:
        raise _unauthenticated()
    expires_at = session.get("expires_at")
    if expires_at is None:
        raise _unauthenticated()
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at <= datetime.now(timezone.utc):
        raise _unauthenticated()
    user = await database["users"].find_one_and_update(
        {"_id": session["customer_id"]},
        {"$set": {"preferred_language": payload.preferred_language, "updated_at": datetime.now(timezone.utc)}},
        return_document=True,
    )
    if user is None:
        raise _unauthenticated()
    return DataResponse[AuthUserResponse](data=_user_response(user))
