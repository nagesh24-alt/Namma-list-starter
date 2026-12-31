import asyncio
from copy import deepcopy

from fastapi import FastAPI, HTTPException
from fastapi.exceptions import RequestValidationError
from httpx import ASGITransport, AsyncClient
from pymongo.errors import DuplicateKeyError

from app.dependencies import require_customer_id
from app.main import http_exception_handler, request_validation_exception_handler
from app.routes.purchases import router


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
        self.documents.sort(key=lambda item: item.get(field), reverse=direction < 0)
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
        return _Cursor([deepcopy(doc) for doc in self.documents if _matches(doc, query)])

    async def find_one(self, query: dict):
        return next((deepcopy(doc) for doc in self.documents if _matches(doc, query)), None)

    async def insert_one(self, document: dict):
        if document.get("source_list_id") and any(
            existing.get("customer_id") == document.get("customer_id")
            and existing.get("source_list_id") == document.get("source_list_id")
            for existing in self.documents
        ):
            raise DuplicateKeyError("duplicate source list")
        self.documents.append(deepcopy(document))

    async def find_one_and_update(self, query: dict, update: dict, return_document=None):
        for document in self.documents:
            if _matches(document, query):
                document.update(deepcopy(update.get("$set", {})))
                return deepcopy(document)
        return None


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
        async with AsyncClient(transport=ASGITransport(app=api), base_url="http://test") as client:
            return await client.request(method, path, **kwargs)

    return asyncio.run(send())


def _source_list(api: FastAPI, *, purchased: bool = True) -> str:
    source_id = "list-1"
    api.state.database["shopping_lists"].documents.append(
        {
            "_id": source_id,
            "customer_id": "demo_customer",
            "name": "Weekly groceries",
            "status": "active",
            "items": [
                {
                    "product_id": "rice-id",
                    "product_name": "Rice",
                    "category_id": "grains-id",
                    "quantity": 2,
                    "actual_quantity": 1.5,
                    "unit": "kg",
                    "actual_paid_paise": 12500,
                    "purchased": purchased,
                },
                {
                    "product_id": None,
                    "product_name": "Milk",
                    "category_id": None,
                    "quantity": 1,
                    "actual_quantity": None,
                    "unit": "L",
                    "actual_paid_paise": 3200,
                    "purchased": purchased,
                },
            ],
        }
    )
    api.state.database["categories"].documents.append(
        {"_id": "grains-id", "customer_id": "demo_customer", "name": "Grains"}
    )
    return source_id


def _payload(source_id: str) -> dict:
    return {"source_list_id": source_id, "shop_name": "Local Market", "purchase_date": "2026-12-27"}


def test_create_purchase_snapshots_items_sums_total_and_completes_list():
    api = _api()
    source_id = _source_list(api)

    response = _request(api, "POST", "/api/v1/purchases", json=_payload(source_id))

    assert response.status_code == 201
    purchase = response.json()["data"]
    assert purchase["trip_name"] == "Weekly groceries"
    assert purchase["purchase_date"] == "2026-12-27"
    assert purchase["total_paid_paise"] == 15700
    assert purchase["items"][0]["category_name"] == "Grains"
    assert purchase["items"][0]["actual_quantity"] == 1.5
    assert purchase["items"][1]["category_name"] == "Uncategorized"
    saved_list = api.state.database["shopping_lists"].documents[0]
    assert saved_list["status"] == "completed"


def test_duplicate_purchase_returns_conflict():
    api = _api()
    source_id = _source_list(api)
    first = _request(api, "POST", "/api/v1/purchases", json=_payload(source_id))
    second = _request(api, "POST", "/api/v1/purchases", json=_payload(source_id))

    assert first.status_code == 201
    assert second.status_code == 409
    assert second.json()["error"]["code"] == "duplicate_purchase"


def test_purchase_rejects_list_without_purchased_items():
    api = _api()
    source_id = _source_list(api, purchased=False)

    response = _request(api, "POST", "/api/v1/purchases", json=_payload(source_id))

    assert response.status_code == 400
    assert response.json()["error"]["code"] == "no_purchased_items"


def test_purchase_rejects_missing_list():
    response = _request(_api(), "POST", "/api/v1/purchases", json=_payload("missing"))

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_found"


def test_list_and_get_purchases_and_unknown_id():
    api = _api()
    source_id = _source_list(api)
    created = _request(api, "POST", "/api/v1/purchases", json=_payload(source_id))
    purchase_id = created.json()["data"]["id"]

    listed = _request(api, "GET", "/api/v1/purchases")
    fetched = _request(api, "GET", f"/api/v1/purchases/{purchase_id}")
    missing = _request(api, "GET", "/api/v1/purchases/unknown")

    assert listed.status_code == 200
    assert listed.json()["pagination"]["total"] == 1
    assert listed.json()["data"][0]["id"] == purchase_id
    assert fetched.status_code == 200
    assert fetched.json()["data"]["id"] == purchase_id
    assert missing.status_code == 404
    assert missing.json()["error"]["code"] == "not_found"
