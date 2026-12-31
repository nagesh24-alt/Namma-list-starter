import asyncio
from copy import deepcopy

from fastapi import FastAPI, HTTPException
from fastapi.exceptions import RequestValidationError
from httpx import ASGITransport, AsyncClient

from app.dependencies import require_customer_id
from app.main import http_exception_handler, request_validation_exception_handler
from app.routes.categories import router as categories_router
from app.routes.price_records import router as prices_router
from app.routes.products import router as products_router


class Collection:
    def __init__(self):
        self.docs = []

    async def count_documents(self, query):
        return sum(all(d.get(k) == v for k, v in query.items()) for d in self.docs)

    async def update_many(self, query, update):
        for d in self.docs:
            if all(d.get(k) == v for k, v in query.items()):
                d.update(update["$set"])

    def find(self, query):
        docs = [deepcopy(d) for d in self.docs if all(d.get(k) == v for k, v in query.items())]

        class Cursor:
            def __init__(self, docs): self.docs = docs
            def sort(self, field, direction): self.docs.sort(key=lambda d: d.get(field), reverse=direction < 0); return self
            def skip(self, n): self.docs = self.docs[n:]; return self
            def limit(self, n): self.docs = self.docs[:n]; return self
            def __aiter__(self):
                async def gen():
                    for d in self.docs: yield d
                return gen()
        return Cursor(docs)

    async def find_one(self, query):
        return next((deepcopy(d) for d in self.docs if self._matches(d, query)), None)

    async def insert_one(self, document):
        self.docs.append(deepcopy(document))

    async def find_one_and_update(self, query, update, return_document=None):
        for d in self.docs:
            if self._matches(d, query): d.update(deepcopy(update["$set"])); return deepcopy(d)
        return None

    async def delete_one(self, query):
        for i, d in enumerate(self.docs):
            if self._matches(d, query): self.docs.pop(i); return type("Result", (), {"deleted_count": 1})()
        return type("Result", (), {"deleted_count": 0})()

    @staticmethod
    def _matches(document, query):
        for key, value in query.items():
            if isinstance(value, dict) and "$in" in value:
                if document.get(key) not in value["$in"]: return False
            elif document.get(key) != value: return False
        return True


class Database(dict):
    def __getitem__(self, key):
        if key not in self: self[key] = Collection()
        return super().__getitem__(key)


def api():
    app = FastAPI()
    app.state.database = Database()
    app.include_router(categories_router)
    app.include_router(products_router)
    app.include_router(prices_router)
    app.dependency_overrides[require_customer_id] = lambda: "customer"
    app.add_exception_handler(HTTPException, http_exception_handler)
    app.add_exception_handler(RequestValidationError, request_validation_exception_handler)
    return app


def request(app, method, path, **kwargs):
    async def send():
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            return await client.request(method, path, **kwargs)
    return asyncio.run(send())


def test_category_product_and_price_record_crud_and_reassignment():
    app = api()
    cat1 = request(app, "POST", "/api/v1/categories", json={"name": "Food"}).json()["data"]["id"]
    cat2_response = request(app, "POST", "/api/v1/categories", json={"name": "Other"})
    cat2 = cat2_response.json()["data"]["id"]
    assert cat2_response.status_code == 201
    assert request(app, "PATCH", f"/api/v1/categories/{cat1}", json={"name": "Groceries", "status": "archived"}).status_code == 200

    product_response = request(app, "POST", "/api/v1/products", json={"name": "Rice", "category_id": cat1, "default_unit": "kg"})
    assert product_response.status_code == 201
    product_id = product_response.json()["data"]["id"]
    assert request(app, "PATCH", f"/api/v1/products/{product_id}", json={"status": "archived"}).status_code == 200
    assert request(app, "PATCH", f"/api/v1/products/{product_id}", json={"status": "active"}).status_code == 200
    assert request(app, "DELETE", f"/api/v1/categories/{cat1}").status_code == 400
    assert request(app, "DELETE", f"/api/v1/categories/{cat1}?reassign_to={cat2}").status_code == 204
    assert app.state.database["products"].docs[0]["category_id"] == cat2

    price = request(app, "POST", "/api/v1/price-records", json={"product_id": product_id, "product_name": "Rice", "quantity": 2, "unit": "kg", "price_paise": 12500, "source": "shopkeeper_quoted", "recorded_date": "2026-12-30"})
    assert price.status_code == 201
    price_id = price.json()["data"]["id"]
    assert price.json()["data"]["recorded_date"] == "2026-12-30"
    assert request(app, "PATCH", f"/api/v1/price-records/{price_id}", json={"price_paise": 13000}).status_code == 200
    assert request(app, "DELETE", f"/api/v1/price-records/{price_id}").status_code == 204
    assert request(app, "GET", f"/api/v1/products/{product_id}").status_code == 200
    assert request(app, "DELETE", f"/api/v1/products/{product_id}").status_code == 204
    assert request(app, "DELETE", "/api/v1/products/missing").status_code == 404


def test_price_validation_rejects_negative_price_and_nonpositive_quantity():
    app = api()
    base = {"product_name": "Rice", "quantity": 1, "unit": "kg", "price_paise": 1, "source": "customer_estimate", "recorded_date": "2026-12-30"}
    negative = request(app, "POST", "/api/v1/price-records", json={**base, "price_paise": -1})
    zero_quantity = request(app, "POST", "/api/v1/price-records", json={**base, "quantity": 0})
    assert negative.status_code == 422
    assert zero_quantity.status_code == 422
