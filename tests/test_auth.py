import asyncio
from copy import deepcopy

from fastapi import FastAPI, HTTPException
from fastapi.exceptions import RequestValidationError
from httpx import ASGITransport, AsyncClient
from pymongo.errors import DuplicateKeyError

from app.dependencies import require_customer_id
from app.main import http_exception_handler, request_validation_exception_handler
from app.routes.auth import router


class Collection:
    def __init__(self): self.docs = []
    async def insert_one(self, doc):
        if "username_lower" in doc and any(x.get("username_lower") == doc["username_lower"] for x in self.docs):
            raise DuplicateKeyError("username exists")
        self.docs.append(deepcopy(doc))
    async def find_one(self, query):
        return next((deepcopy(d) for d in self.docs if all(d.get(k) == v for k, v in query.items())), None)
    async def find_one_and_update(self, query, update, return_document=None):
        for doc in self.docs:
            if all(doc.get(k) == v for k, v in query.items()):
                doc.update(deepcopy(update["$set"]))
                return deepcopy(doc)
        return None
    async def delete_one(self, query):
        self.docs = [d for d in self.docs if not all(d.get(k) == v for k, v in query.items())]


class Database(dict):
    def __getitem__(self, key):
        if key not in self: self[key] = Collection()
        return super().__getitem__(key)


def make_app():
    app = FastAPI()
    app.state.database = Database()
    app.include_router(router)
    app.add_exception_handler(HTTPException, http_exception_handler)
    app.add_exception_handler(RequestValidationError, request_validation_exception_handler)
    return app


def call(app, method, path, **kwargs):
    async def run():
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            return await client.request(method, path, **kwargs)
    return asyncio.run(run())


def registration(username="Nagesh", age=15, password="strong-pass-123", confirm=None, preferred_language="en"):
    return {"username": username, "password": password, "confirm_password": confirm or password, "age": age, "preferred_language": preferred_language}


def test_register_cookie_me_login_duplicate_and_logout():
    app = make_app()
    registered = call(app, "POST", "/api/v1/auth/register", json=registration())
    assert registered.status_code == 201
    assert "namma_list_session" in registered.cookies
    assert "password_hash" not in registered.json()["data"]
    assert call(app, "GET", "/api/v1/auth/me", cookies=registered.cookies).status_code == 200
    assert call(app, "POST", "/api/v1/auth/register", json=registration(username="nagesh")).status_code == 409
    assert call(app, "POST", "/api/v1/auth/login", json={"username": "NAGESH", "password": "strong-pass-123"}).status_code == 200
    assert call(app, "POST", "/api/v1/auth/login", json={"username": "Nagesh", "password": "wrong-pass-123"}).status_code == 401
    logged_out = call(app, "POST", "/api/v1/auth/logout", cookies=registered.cookies)
    assert logged_out.status_code == 204
    assert call(app, "GET", "/api/v1/auth/me", cookies=registered.cookies).status_code == 401


def test_registration_age_and_password_confirmation_validation():
    app = make_app()
    assert call(app, "POST", "/api/v1/auth/register", json=registration(age=14)).status_code == 422
    assert call(app, "POST", "/api/v1/auth/register", json=registration(age=15)).status_code == 201
    assert call(app, "POST", "/api/v1/auth/register", json=registration(username="other", confirm="different-pass")).status_code == 422


def test_preferred_language_registration_validation_and_update():
    app = make_app()
    registered = call(app, "POST", "/api/v1/auth/register", json=registration(preferred_language="kn"))
    assert registered.status_code == 201
    assert registered.json()["data"]["preferred_language"] == "kn"
    cookies = registered.cookies
    updated = call(app, "PATCH", "/api/v1/auth/me/language", json={"preferred_language": "ta"}, cookies=cookies)
    assert updated.status_code == 200
    assert updated.json()["data"]["preferred_language"] == "ta"
    assert call(app, "GET", "/api/v1/auth/me", cookies=cookies).json()["data"]["preferred_language"] == "ta"
    invalid = call(app, "POST", "/api/v1/auth/register", json=registration(username="another", preferred_language="xx"))
    assert invalid.status_code == 422
    unauthenticated = call(app, "PATCH", "/api/v1/auth/me/language", json={"preferred_language": "hi"})
    assert unauthenticated.status_code == 401


def test_auth_dependency_accepts_session_and_rejects_invalid_cookie(monkeypatch):
    from types import SimpleNamespace
    from app.auth import SESSION_COOKIE_NAME

    app = make_app()
    registered = call(app, "POST", "/api/v1/auth/register", json=registration())
    token = registered.cookies[SESSION_COOKIE_NAME]
    request = SimpleNamespace(state=SimpleNamespace(), cookies={SESSION_COOKIE_NAME: token}, app=app)
    assert asyncio.run(require_customer_id(request)) == app.state.database["users"].docs[0]["_id"]
    request.cookies[SESSION_COOKIE_NAME] = "bad-token"
    try:
        asyncio.run(require_customer_id(request))
    except HTTPException as error:
        assert error.status_code == 401
    else:
        raise AssertionError("invalid session should be rejected")
