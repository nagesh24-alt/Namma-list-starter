import asyncio
from copy import deepcopy

import pytest
from fastapi import FastAPI, HTTPException
from fastapi.exceptions import RequestValidationError
from httpx import ASGITransport, AsyncClient

from app.config import settings
from app.dependencies import require_customer_id
from app.main import http_exception_handler, request_validation_exception_handler
from app.routes.shopping_lists import router


def _matches(document: dict, query: dict) -> bool:
    for key, expected in query.items():
        actual = document.get(key)
        if isinstance(expected, dict) and "$in" in expected:
            if actual not in expected["$in"]:
                return False
        elif actual != expected:
            return False
    return True


class _Cursor:
    def __init__(self, documents: list[dict]) -> None:
        self.documents = documents

    def sort(self, field: str, direction: int):
        self.documents.sort(
            key=lambda item: item.get(field),
            reverse=direction < 0,
        )
        return self

    def skip(self, count: int):
        self.documents = self.documents[count:]
        return self

    def limit(self, count: int):
        self.documents = self.documents[:count]
        return self

    def __aiter__(self):
        async def iterate():
            for document in self.documents:
                yield deepcopy(document)

        return iterate()


class _Collection:
    def __init__(self) -> None:
        self.documents = []

    async def count_documents(self, query: dict) -> int:
        return sum(_matches(document, query) for document in self.documents)

    def find(self, query: dict):
        return _Cursor(
            [deepcopy(document) for document in self.documents if _matches(document, query)]
        )

    async def find_one(self, query: dict):
        return next(
            (deepcopy(document) for document in self.documents if _matches(document, query)),
            None,
        )

    async def insert_one(self, document: dict):
        self.documents.append(deepcopy(document))

    async def find_one_and_update(self, query: dict, update: dict, return_document=None):
        for document in self.documents:
            if _matches(document, query):
                document.update(deepcopy(update["$set"]))
                return deepcopy(document)
        return None

    async def delete_one(self, query: dict):
        for index, document in enumerate(self.documents):
            if _matches(document, query):
                self.documents.pop(index)
                return type("DeleteResult", (), {"deleted_count": 1})()
        return type("DeleteResult", (), {"deleted_count": 0})()


class _Database(dict):
    def __getitem__(self, name: str):
        if name not in self:
            super().__setitem__(name, _Collection())
        return super().__getitem__(name)


def _api() -> FastAPI:
    api = FastAPI()
    api.state.database = _Database()
    api.include_router(router)
    api.dependency_overrides[require_customer_id] = lambda: "demo_customer"
    api.add_exception_handler(HTTPException, http_exception_handler)
    api.add_exception_handler(RequestValidationError, request_validation_exception_handler)
    return api


def _request(api: FastAPI, method: str, path: str, **kwargs):
    async def send():
        async with AsyncClient(
            transport=ASGITransport(app=api),
            base_url="http://test",
        ) as client:
            return await client.request(method, path, **kwargs)

    return asyncio.run(send())


def test_shopping_list_create_read_update_and_delete():
    api = _api()
    created = _request(
        api,
        "POST",
        "/api/v1/shopping-lists",
        json={
            "name": "Weekend groceries",
            "items": [
                {
                    "product_name": "Rice",
                    "quantity": 2,
                    "unit": "kg",
                    "estimated_unit_price_paise": 5000,
                }
            ],
        },
    )

    assert created.status_code == 201
    list_data = created.json()["data"]
    list_id = list_data["id"]
    assert list_data["customer_id"] == "demo_customer"
    assert list_data["items"][0]["id"]
    assert list_data["items"][0]["actual_paid_paise"] == 0
    assert list_data["items"][0]["purchased"] is False

    listed = _request(api, "GET", "/api/v1/shopping-lists")
    assert listed.status_code == 200
    assert listed.json()["pagination"] == {"limit": 25, "offset": 0, "total": 1}
    assert listed.json()["data"][0]["id"] == list_id

    fetched = _request(api, "GET", f"/api/v1/shopping-lists/{list_id}")
    assert fetched.status_code == 200
    assert fetched.json()["data"]["name"] == "Weekend groceries"

    updated = _request(
        api,
        "PATCH",
        f"/api/v1/shopping-lists/{list_id}",
        json={"name": "Weekly groceries", "status": "active"},
    )
    assert updated.status_code == 200
    assert updated.json()["data"]["name"] == "Weekly groceries"
    assert updated.json()["data"]["status"] == "active"

    deleted = _request(api, "DELETE", f"/api/v1/shopping-lists/{list_id}")
    assert deleted.status_code == 204
    assert deleted.content == b""

    missing = _request(api, "GET", f"/api/v1/shopping-lists/{list_id}")
    assert missing.status_code == 404
    assert missing.json()["error"]["code"] == "not_found"


def test_shopping_list_create_rejects_an_empty_name():
    response = _request(
        _api(),
        "POST",
        "/api/v1/shopping-lists",
        json={"name": " "},
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "validation_error"


def test_customer_identity_uses_development_fallback_and_rejects_other_environments(
    monkeypatch,
):
    from types import SimpleNamespace

    async def resolve_customer_id():
        return await require_customer_id(SimpleNamespace(state=SimpleNamespace()))

    monkeypatch.setattr(settings, "APP_ENV", "development")
    assert asyncio.run(resolve_customer_id()) == "demo_customer"

    monkeypatch.setattr(settings, "APP_ENV", "production")
    with pytest.raises(HTTPException) as error:
        asyncio.run(resolve_customer_id())
    assert error.value.status_code == 503
    assert error.value.detail["code"] == "customer_identity_unavailable"
