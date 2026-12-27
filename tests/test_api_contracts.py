import asyncio
from copy import deepcopy
from datetime import date
from uuid import UUID

import pytest
from bson import ObjectId
from fastapi import FastAPI, HTTPException
from fastapi.exceptions import RequestValidationError
from httpx import ASGITransport, AsyncClient
from pydantic import ValidationError

from app.config import settings
from app.db import COLLECTION_INDEXES, COLLECTION_UNIQUE_INDEXES, create_indexes
from app.dependencies import require_customer_id
from app.main import http_exception_handler, request_validation_exception_handler
from app.repositories import EntityRepository, new_id
from app.routes.entities import router
from app.schemas import CategoryCreate, PriceRecordCreate
from tests.conftest import MockDatabase


def _matches(document: dict, query: dict) -> bool:
    for key, expected in query.items():
        if key == "$and":
            if not all(_matches(document, clause) for clause in expected):
                return False
            continue
        if "." in key:
            collection_name, nested_key = key.split(".", 1)
            values = [item.get(nested_key) for item in document.get(collection_name, [])]
            if isinstance(expected, dict) and "$in" in expected:
                if not any(value in expected["$in"] for value in values):
                    return False
            elif expected not in values:
                return False
            continue
        actual = document.get(key)
        if isinstance(expected, dict) and "$in" in expected:
            if actual not in expected["$in"]:
                return False
        elif actual != expected:
            return False
    return True


class FakeCursor:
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


class FakeCollection:
    def __init__(self) -> None:
        self.documents = []
        self.queries = []

    async def count_documents(self, query: dict) -> int:
        self.queries.append(deepcopy(query))
        return sum(_matches(document, query) for document in self.documents)

    def find(self, query: dict):
        self.queries.append(deepcopy(query))
        return FakeCursor(
            [deepcopy(document) for document in self.documents if _matches(document, query)]
        )

    async def find_one(self, query: dict):
        self.queries.append(deepcopy(query))
        return next(
            (deepcopy(document) for document in self.documents if _matches(document, query)),
            None,
        )

    async def insert_one(self, document: dict):
        self.documents.append(deepcopy(document))

    async def find_one_and_update(self, query: dict, update: dict, return_document=None):
        if return_document is None:
            raise AssertionError("Updates must request the post-update document")
        self.queries.append(deepcopy(query))
        for document in self.documents:
            if _matches(document, query):
                document.update(deepcopy(update["$set"]))
                return deepcopy(document)
        return None

    async def delete_one(self, query: dict):
        self.queries.append(deepcopy(query))
        for index, document in enumerate(self.documents):
            if _matches(document, query):
                self.documents.pop(index)
                return type("DeleteResult", (), {"deleted_count": 1})()
        return type("DeleteResult", (), {"deleted_count": 0})()

    async def update_one(self, query: dict, update: dict):
        self.queries.append(deepcopy(query))
        for document in self.documents:
            if not _matches(document, query):
                continue
            for key, value in update.get("$set", {}).items():
                if key.startswith("items.$."):
                    field = key.removeprefix("items.$.")
                    for item in document["items"]:
                        if item.get("id") == query.get("items.id"):
                            item[field] = deepcopy(value)
                else:
                    document[key] = deepcopy(value)
            if "$push" in update:
                for key, value in update["$push"].items():
                    document.setdefault(key, []).append(deepcopy(value))
            if "$pull" in update:
                for key, value in update["$pull"].items():
                    document[key] = [
                        item for item in document.get(key, [])
                        if not _matches(item, value)
                    ]
            return type("UpdateResult", (), {"matched_count": 1})()
        return type("UpdateResult", (), {"matched_count": 0})()


class FakeDatabase:
    def __init__(self) -> None:
        self.collections = {}

    def __getitem__(self, name: str):
        if name not in self.collections:
            self.collections[name] = FakeCollection()
        return self.collections[name]


def _run(coroutine):
    return asyncio.run(coroutine)


def _api(customer_id: str = "customer-1") -> tuple[FastAPI, FakeDatabase]:
    api = FastAPI()
    database = FakeDatabase()
    api.state.database = database
    api.include_router(router)
    api.dependency_overrides[require_customer_id] = lambda: customer_id
    api.add_exception_handler(HTTPException, http_exception_handler)
    api.add_exception_handler(RequestValidationError, request_validation_exception_handler)
    return api, database


def _request(api: FastAPI, method: str, path: str, **kwargs):
    async def send():
        async with AsyncClient(
            transport=ASGITransport(app=api),
            base_url="http://test",
        ) as client:
            return await client.request(method, path, **kwargs)

    return _run(send())


def test_entity_schemas_validate_names_integer_paise_and_price_source():
    with pytest.raises(ValidationError):
        CategoryCreate(name=" ")
    with pytest.raises(ValidationError):
        PriceRecordCreate(
            product_name="Rice",
            quantity=1,
            unit="kg",
            price_paise=12.5,
            source="verified_market",
            recorded_date=date(2026, 12, 24),
        )


def test_new_entity_ids_are_uuid_strings_and_legacy_object_ids_serialize():
    identifier = new_id()
    assert isinstance(identifier, str)
    UUID(identifier)

    object_id = ObjectId()
    collection = FakeCollection()
    collection.documents.append(
        {
            "_id": object_id,
            "customer_id": "customer-1",
            "created_at": "2026-12-24T00:00:00Z",
            "updated_at": "2026-12-24T00:00:00Z",
            "name": "Legacy category",
            "status": "active",
        }
    )
    repository = EntityRepository(
        FakeDatabaseWithCollection("categories", collection),
        "categories",
    )
    record = _run(repository.get("customer-1", str(object_id)))

    assert record["id"] == str(object_id)
    assert collection.queries[0]["customer_id"] == "customer-1"
    assert object_id in collection.queries[0]["_id"]["$in"]


class FakeDatabaseWithCollection(FakeDatabase):
    def __init__(self, name: str, collection: FakeCollection) -> None:
        super().__init__()
        self.collections[name] = collection


def test_customer_routes_use_envelopes_and_scope_every_entity_lookup():
    api, database = _api()
    openapi = api.openapi()
    assert "/api/v1/categories" in openapi["paths"]
    assert "/api/v1/shopping-lists/{list_id}/items/{item_id}" in openapi["paths"]
    assert "PriceRecordCreate" in openapi["components"]["schemas"]

    category_response = _request(
        api,
        "POST",
        "/api/v1/categories",
        json={"name": "Pantry"},
    )
    assert category_response.status_code == 201
    category = category_response.json()["data"]
    UUID(category["id"])
    assert category["customer_id"] == "customer-1"
    assert category["status"] == "active"

    product_response = _request(
        api,
        "POST",
        "/api/v1/products",
        json={
            "name": "Rice",
            "category_id": category["id"],
            "default_unit": "kg",
        },
    )
    assert product_response.status_code == 201
    assert product_response.json()["data"]["category_id"] == category["id"]

    listing = _request(api, "GET", "/api/v1/categories?limit=1&offset=0")
    assert listing.json()["pagination"] == {"limit": 1, "offset": 0, "total": 1}
    assert listing.json()["data"][0]["name"] == "Pantry"

    for collection in database.collections.values():
        assert all(
            query.get("customer_id") == "customer-1"
            or any(clause.get("customer_id") == "customer-1" for clause in query.get("$and", []))
            for query in collection.queries
        )
    assert database["products"].documents[0]["customer_id"] == "customer-1"

    api.dependency_overrides[require_customer_id] = lambda: "customer-2"
    foreign_category = _request(api, "GET", f"/api/v1/categories/{category['id']}")
    assert foreign_category.status_code == 404
    assert foreign_category.json()["error"]["code"] == "not_found"
    assert database["categories"].queries[-1]["customer_id"] == "customer-2"


def test_shopping_list_items_and_completed_purchase_keep_money_semantics():
    api, _ = _api()
    list_response = _request(
        api,
        "POST",
        "/api/v1/shopping-lists",
        json={
            "name": "Weekly groceries",
            "items": [
                {
                    "product_name": "Rice flour",
                    "quantity": 2,
                    "unit": "kg",
                    "estimated_unit_price_paise": 4250,
                }
            ],
        },
    )
    assert list_response.status_code == 201
    shopping_list = list_response.json()["data"]
    list_id = shopping_list["id"]
    item = shopping_list["items"][0]
    assert item["product_id"] is None
    assert item["estimated_unit_price_paise"] == 4250
    assert item["actual_paid_paise"] == 0

    _request(
        api,
        "PATCH",
        f"/api/v1/shopping-lists/{list_id}",
        json={"status": "active"},
    )
    item_response = _request(
        api,
        "PATCH",
        f"/api/v1/shopping-lists/{list_id}/items/{item['id']}",
        json={"purchased": True, "actual_paid_paise": 8000},
    )
    assert item_response.json()["data"]["actual_paid_paise"] == 8000

    _request(
        api,
        "PATCH",
        f"/api/v1/shopping-lists/{list_id}",
        json={"status": "completed"},
    )
    purchase_response = _request(
        api,
        "POST",
        "/api/v1/purchases",
        json={
            "source_list_id": list_id,
            "shop_name": "Local shop",
            "purchase_date": "2026-12-24",
        },
    )
    assert purchase_response.status_code == 201
    purchase = purchase_response.json()["data"]
    assert purchase["total_paid_paise"] == 8000
    assert purchase["items"][0]["actual_paid_paise"] == 8000
    assert purchase["items"][0]["product_name"] == "Rice flour"
    assert purchase["items"][0]["actual_quantity"] == 2


def test_price_record_api_preserves_integer_paise_and_personal_source():
    api, _ = _api()
    response = _request(
        api,
        "POST",
        "/api/v1/price-records",
        json={
            "product_name": "Toor Dal",
            "quantity": 1,
            "unit": "kg",
            "price_paise": 16800,
            "source": "shopkeeper_quoted",
            "shop_name": "Local shop",
            "recorded_date": "2026-12-24",
        },
    )

    assert response.status_code == 201
    data = response.json()["data"]
    assert data["price_paise"] == 16800
    assert data["source"] == "shopkeeper_quoted"
    assert "verified" not in data


def test_purchase_contract_rejects_draft_and_unpurchased_lists():
    api, _ = _api()
    shopping_list = _request(
        api,
        "POST",
        "/api/v1/shopping-lists",
        json={"name": "Planning only"},
    ).json()["data"]
    _request(
        api,
        "PATCH",
        f"/api/v1/shopping-lists/{shopping_list['id']}",
        json={"status": "active"},
    )
    payload = {
        "source_list_id": shopping_list["id"],
        "purchase_date": "2026-12-24",
    }

    draft_response = _request(api, "POST", "/api/v1/purchases", json=payload)
    assert draft_response.status_code == 409
    assert draft_response.json()["error"]["code"] == "shopping_list_not_completed"

    _request(
        api,
        "PATCH",
        f"/api/v1/shopping-lists/{shopping_list['id']}",
        json={"status": "completed"},
    )
    empty_completed_response = _request(api, "POST", "/api/v1/purchases", json=payload)
    assert empty_completed_response.status_code == 409
    assert empty_completed_response.json()["error"]["code"] == "no_purchased_items"


def test_customer_crud_is_not_mounted_without_authentication():
    from app.main import app

    route_paths = {route.path for route in app.routes if hasattr(route, "path")}
    assert "/api/v1/categories" not in route_paths


def test_validation_errors_use_the_shared_error_envelope():
    api, _ = _api()
    response = _request(api, "POST", "/api/v1/categories", json={"name": " "})
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "validation_error"
    assert response.json()["error"]["details"]


def test_category_delete_is_blocked_while_customer_products_reference_it():
    api, _ = _api()
    category = _request(
        api,
        "POST",
        "/api/v1/categories",
        json={"name": "Pantry"},
    ).json()["data"]
    _request(
        api,
        "POST",
        "/api/v1/products",
        json={
            "name": "Rice",
            "category_id": category["id"],
            "default_unit": "kg",
        },
    )

    response = _request(api, "DELETE", f"/api/v1/categories/{category['id']}")

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "category_in_use"


def test_customer_routes_fail_closed_without_trusted_identity(monkeypatch):
    monkeypatch.setattr(settings, "APP_ENV", "production")
    api = FastAPI()
    api.state.database = FakeDatabase()
    api.include_router(router)
    api.add_exception_handler(HTTPException, http_exception_handler)

    response = _request(api, "GET", "/api/v1/categories")

    assert response.status_code == 503
    assert response.json()["error"]["code"] == "customer_identity_unavailable"


def test_index_creation_is_additive_and_idempotent():
    database = MockDatabase("test")

    _run(create_indexes(database))
    first_counts = {
        name: len(database[name].created_indexes)
        for name in COLLECTION_INDEXES
    }
    _run(create_indexes(database))
    second_counts = {
        name: len(database[name].created_indexes)
        for name in COLLECTION_INDEXES
    }

    assert first_counts == {
        name: len(indexes) + len(COLLECTION_UNIQUE_INDEXES.get(name, []))
        for name, indexes in COLLECTION_INDEXES.items()
    }
    assert second_counts == first_counts
    unique_purchase_indexes = [
        index for index in database["purchases"].created_indexes if index[2].get("unique")
    ]
    assert len(unique_purchase_indexes) == 1
    assert unique_purchase_indexes[0][0] == [
        ("customer_id", 1),
        ("source_list_id", 1),
    ]


def test_unique_purchase_index_refuses_an_existing_non_unique_equivalent():
    database = MockDatabase("test")
    database["purchases"].created_indexes.append(
        (
            [("customer_id", 1), ("source_list_id", 1)],
            "legacy_purchase_source",
            {},
        )
    )

    with pytest.raises(RuntimeError, match="equivalent index"):
        _run(create_indexes(database))


def test_list_workflow_requires_forward_transitions_and_locks_completed_items():
    api, _ = _api()
    invalid_initial_status = _request(
        api,
        "POST",
        "/api/v1/shopping-lists",
        json={"name": "Skip draft", "status": "active"},
    )
    assert invalid_initial_status.status_code == 422

    created = _request(
        api,
        "POST",
        "/api/v1/shopping-lists",
        json={"name": "Workflow list"},
    ).json()["data"]
    list_id = created["id"]

    skipped = _request(
        api,
        "PATCH",
        f"/api/v1/shopping-lists/{list_id}",
        json={"status": "completed"},
    )
    assert skipped.status_code == 409
    assert skipped.json()["error"]["code"] == "invalid_shopping_list_transition"

    activated = _request(
        api,
        "PATCH",
        f"/api/v1/shopping-lists/{list_id}",
        json={"status": "active"},
    )
    assert activated.status_code == 200
    backwards = _request(
        api,
        "PATCH",
        f"/api/v1/shopping-lists/{list_id}",
        json={"status": "draft"},
    )
    assert backwards.status_code == 409
    assert backwards.json()["error"]["code"] == "invalid_shopping_list_transition"

    completed = _request(
        api,
        "PATCH",
        f"/api/v1/shopping-lists/{list_id}",
        json={"status": "completed"},
    )
    assert completed.status_code == 200

    add_item = _request(
        api,
        "POST",
        f"/api/v1/shopping-lists/{list_id}/items",
        json={
            "product_name": "Rice",
            "quantity": 2,
            "unit": "kg",
        },
    )
    assert add_item.status_code == 409
    assert add_item.json()["error"]["code"] == "shopping_list_completed"


def test_product_delete_is_restricted_when_list_or_price_records_reference_it():
    api, database = _api()
    category = _request(
        api,
        "POST",
        "/api/v1/categories",
        json={"name": "Pantry"},
    ).json()["data"]
    product = _request(
        api,
        "POST",
        "/api/v1/products",
        json={
            "name": "Rice",
            "category_id": category["id"],
            "default_unit": "kg",
        },
    ).json()["data"]
    shopping_list = _request(
        api,
        "POST",
        "/api/v1/shopping-lists",
        json={
            "name": "Weekly",
            "items": [
                {
                    "product_id": product["id"],
                    "product_name": "Rice",
                    "quantity": 1,
                    "unit": "kg",
                }
            ],
        },
    ).json()["data"]

    response = _request(api, "DELETE", f"/api/v1/products/{product['id']}")

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "product_in_use"
    assert database["products"].documents[0]["_id"] == product["id"]
    assert shopping_list["items"][0]["product_id"] == product["id"]


def test_product_delete_is_restricted_when_price_record_references_it():
    api, _ = _api()
    category = _request(
        api,
        "POST",
        "/api/v1/categories",
        json={"name": "Pantry"},
    ).json()["data"]
    product = _request(
        api,
        "POST",
        "/api/v1/products",
        json={
            "name": "Rice",
            "category_id": category["id"],
            "default_unit": "kg",
        },
    ).json()["data"]
    _request(
        api,
        "POST",
        "/api/v1/price-records",
        json={
            "product_id": product["id"],
            "product_name": "Rice",
            "quantity": 1,
            "unit": "kg",
            "price_paise": 5000,
            "source": "customer_estimate",
            "recorded_date": "2026-12-24",
        },
    )

    response = _request(api, "DELETE", f"/api/v1/products/{product['id']}")

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "product_in_use"


def test_purchase_snapshot_uses_explicit_actual_quantity_and_keeps_fallback():
    api, _ = _api()
    shopping_list = _request(
        api,
        "POST",
        "/api/v1/shopping-lists",
        json={
            "name": "Actual quantity",
            "items": [
                {
                    "product_name": "Apples",
                    "quantity": 2,
                    "unit": "kg",
                },
                {
                    "product_name": "Rice",
                    "quantity": 5,
                    "unit": "kg",
                },
            ],
        },
    ).json()["data"]
    for item, actual_quantity in zip(shopping_list["items"], [1.5, None]):
        changes = {"purchased": True, "actual_paid_paise": 2500}
        if actual_quantity is not None:
            changes["actual_quantity"] = actual_quantity
        _request(
            api,
            "PATCH",
            f"/api/v1/shopping-lists/{shopping_list['id']}/items/{item['id']}",
            json=changes,
        )
    _request(
        api,
        "PATCH",
        f"/api/v1/shopping-lists/{shopping_list['id']}",
        json={"status": "active"},
    )
    _request(
        api,
        "PATCH",
        f"/api/v1/shopping-lists/{shopping_list['id']}",
        json={"status": "completed"},
    )
    purchase = _request(
        api,
        "POST",
        "/api/v1/purchases",
        json={
            "source_list_id": shopping_list["id"],
            "purchase_date": "2026-12-24",
        },
    ).json()["data"]

    assert [item["actual_quantity"] for item in purchase["items"]] == [1.5, 5]


def test_unique_purchase_conflict_from_concurrent_insert_returns_conflict():
    api, database = _api()
    shopping_list = _request(
        api,
        "POST",
        "/api/v1/shopping-lists",
        json={
            "name": "Concurrent purchase",
            "items": [
                {
                    "product_name": "Rice",
                    "quantity": 1,
                    "unit": "kg",
                }
            ],
        },
    ).json()["data"]
    item = shopping_list["items"][0]
    _request(
        api,
        "PATCH",
        f"/api/v1/shopping-lists/{shopping_list['id']}/items/{item['id']}",
        json={"purchased": True},
    )
    _request(
        api,
        "PATCH",
        f"/api/v1/shopping-lists/{shopping_list['id']}",
        json={"status": "active"},
    )
    _request(
        api,
        "PATCH",
        f"/api/v1/shopping-lists/{shopping_list['id']}",
        json={"status": "completed"},
    )

    async def duplicate_insert(_document):
        from pymongo.errors import DuplicateKeyError

        database["purchases"].documents.append(
            {
                "_id": "concurrent-purchase",
                "customer_id": "customer-1",
                "source_list_id": shopping_list["id"],
            }
        )
        raise DuplicateKeyError("duplicate source list")

    database["purchases"].insert_one = duplicate_insert
    response = _request(
        api,
        "POST",
        "/api/v1/purchases",
        json={
            "source_list_id": shopping_list["id"],
            "purchase_date": "2026-12-24",
        },
    )

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "purchase_already_recorded"
