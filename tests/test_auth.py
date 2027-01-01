import asyncio
from copy import deepcopy
from datetime import datetime, timezone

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
    async def update_one(self, query, update):
        for doc in self.docs:
            if all(doc.get(k) == v for k, v in query.items()):
                doc.update(deepcopy(update["$set"]))
                return
    async def delete_many(self, query):
        self.docs = [d for d in self.docs if not all(d.get(k) == v for k, v in query.items())]
    def find(self, query):
        return Cursor([deepcopy(d) for d in self.docs if all(d.get(k) == v for k, v in query.items())])
    async def delete_one(self, query):
        self.docs = [d for d in self.docs if not all(d.get(k) == v for k, v in query.items())]


class Database(dict):
    def __getitem__(self, key):
        if key not in self: self[key] = Collection()
        return super().__getitem__(key)


class Cursor:
    def __init__(self, records): self.records = records
    def __aiter__(self): return self
    async def __anext__(self):
        if not self.records: raise StopAsyncIteration
        return self.records.pop(0)


def make_app():
    app = FastAPI()
    app.state.database = Database()
    app.include_router(router)
    app.add_exception_handler(HTTPException, http_exception_handler)
    app.add_exception_handler(RequestValidationError, request_validation_exception_handler)
    return app


def call(app, method, path, **kwargs):
    cookies = kwargs.pop("cookies", None)
    async def run():
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            if cookies:
                client.cookies.update(cookies)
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


def test_auth_dependency_requires_cookie_in_development(monkeypatch):
    from types import SimpleNamespace
    from app import dependencies

    monkeypatch.setattr(dependencies.settings, "APP_ENV", "development")
    request = SimpleNamespace(state=SimpleNamespace(customer_id="untrusted-state-value"), cookies={}, app=make_app())
    try:
        asyncio.run(require_customer_id(request))
    except HTTPException as error:
        assert error.status_code == 401
        assert error.detail["code"] == "unauthenticated"
    else:
        raise AssertionError("development requests without a cookie must be rejected")


def test_password_change_rotates_session_and_exports_user_data():
    app = make_app()
    registered = call(app, "POST", "/api/v1/auth/register", json=registration())
    cookies = registered.cookies
    app.state.database["shopping_lists"].docs.append({
        "_id": "list-1", "customer_id": registered.json()["data"]["id"],
        "name": "Groceries", "created_at": datetime.now(timezone.utc),
    })
    changed = call(app, "PUT", "/api/v1/auth/me/password", cookies=cookies, json={
        "current_password": "strong-pass-123",
        "new_password": "new-strong-pass-456",
        "confirm_password": "new-strong-pass-456",
    })
    assert changed.status_code == 204
    assert call(app, "GET", "/api/v1/auth/me", cookies=cookies).status_code == 401
    assert call(app, "GET", "/api/v1/auth/me", cookies=changed.cookies).status_code == 200
    assert call(app, "POST", "/api/v1/auth/login", json={"username": "Nagesh", "password": "new-strong-pass-456"}).status_code == 200
    json_export = call(app, "GET", "/api/v1/auth/me/export", cookies=changed.cookies)
    assert json_export.status_code == 200
    assert json_export.json()["user"]["username"] == "Nagesh"
    assert "password_hash" not in json_export.text
    csv_export = call(app, "GET", "/api/v1/auth/me/export?format=csv", cookies=changed.cookies)
    assert csv_export.status_code == 200
    assert "record_json" in csv_export.text
    assert call(app, "GET", "/api/v1/auth/me/export").status_code == 401


def test_delete_account_removes_customer_data_and_sessions():
    app = make_app()
    registered = call(app, "POST", "/api/v1/auth/register", json=registration())
    customer_id = registered.json()["data"]["id"]
    app.state.database["shopping_lists"].docs.append({"customer_id": customer_id, "name": "Owned"})
    app.state.database["shopping_lists"].docs.append({"customer_id": "other", "name": "Keep"})
    deleted = call(app, "DELETE", "/api/v1/auth/me", cookies=registered.cookies, json={"password": "strong-pass-123"})
    assert deleted.status_code == 204
    assert app.state.database["users"].docs == []
    assert app.state.database["sessions"].docs == []
    assert app.state.database["shopping_lists"].docs == [{"customer_id": "other", "name": "Keep"}]
    assert call(app, "GET", "/api/v1/auth/me", cookies=registered.cookies).status_code == 401
