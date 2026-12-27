from datetime import datetime, timezone
from typing import TypeVar

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pymongo.errors import DuplicateKeyError

from app.dependencies import require_customer_id
from app.repositories import EntityRepository, id_values, new_id, owned_entity_filter
from app.schemas import (
    CategoryCreate,
    CategoryResponse,
    CategoryUpdate,
    DataResponse,
    ListStatus,
    PageResponse,
    PriceRecordCreate,
    PriceRecordResponse,
    PriceRecordUpdate,
    PriceSource,
    ProductCreate,
    ProductResponse,
    ProductUpdate,
    PurchaseCreate,
    PurchaseResponse,
    RecordStatus,
    ShoppingListCreate,
    ShoppingListItemCreate,
    ShoppingListItemResponse,
    ShoppingListItemUpdate,
    ShoppingListResponse,
    ShoppingListUpdate,
)


router = APIRouter(prefix="/api/v1", tags=["customer data"])
ResponseType = TypeVar("ResponseType")


def _repository(request: Request, collection: str) -> EntityRepository:
    return EntityRepository(request.app.state.database, collection)


def _not_found(entity: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail={"code": "not_found", "message": f"{entity} not found"},
    )


async def _list_page(
    repository: EntityRepository,
    customer_id: str,
    response_type: type[ResponseType],
    *,
    limit: int,
    offset: int,
    filters: dict | None = None,
    sort_field: str = "created_at",
) -> dict:
    records, total = await repository.list(
        customer_id,
        filters=filters,
        limit=limit,
        offset=offset,
        sort_field=sort_field,
    )
    return {
        "data": [response_type.model_validate(record) for record in records],
        "pagination": {"limit": limit, "offset": offset, "total": total},
    }


def _dump(model) -> dict:
    return model.model_dump(mode="json")


def _response(record: dict, response_type: type[ResponseType]) -> dict:
    return {"data": response_type.model_validate(record)}


async def _ensure_category(database, customer_id: str, category_id: str) -> None:
    category = await _repository_for_db(database, "categories").get(customer_id, category_id)
    if category is None:
        raise _not_found("Category")


def _repository_for_db(database, collection: str) -> EntityRepository:
    return EntityRepository(database, collection)


async def _ensure_product_reference(
    database,
    customer_id: str,
    product_id: str | None,
    category_id: str | None,
) -> None:
    if product_id is not None:
        product = await _repository_for_db(database, "products").get(customer_id, product_id)
        if product is None:
            raise _not_found("Product")
    if category_id is not None:
        await _ensure_category(database, customer_id, category_id)


def _workflow_conflict(code: str, message: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail={"code": code, "message": message},
    )


def _ensure_list_is_editable(shopping_list: dict) -> None:
    if shopping_list["status"] == "completed":
        raise _workflow_conflict(
            "shopping_list_completed",
            "A completed shopping list cannot be changed.",
        )


@router.get("/categories", response_model=PageResponse[CategoryResponse])
async def list_categories(
    request: Request,
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    status_filter: RecordStatus | None = Query(default=None, alias="status"),
    customer_id: str = Depends(require_customer_id),
):
    filters = {"status": status_filter} if status_filter else None
    return await _list_page(
        _repository(request, "categories"),
        customer_id,
        CategoryResponse,
        limit=limit,
        offset=offset,
        filters=filters,
        sort_field="name",
    )


@router.post(
    "/categories",
    response_model=DataResponse[CategoryResponse],
    status_code=status.HTTP_201_CREATED,
)
async def create_category(
    payload: CategoryCreate,
    request: Request,
    customer_id: str = Depends(require_customer_id),
):
    record = await _repository(request, "categories").create(
        customer_id,
        {**_dump(payload), "status": "active"},
    )
    return _response(record, CategoryResponse)


@router.get("/categories/{category_id}", response_model=DataResponse[CategoryResponse])
async def get_category(
    category_id: str,
    request: Request,
    customer_id: str = Depends(require_customer_id),
):
    record = await _repository(request, "categories").get(customer_id, category_id)
    if record is None:
        raise _not_found("Category")
    return _response(record, CategoryResponse)


@router.patch("/categories/{category_id}", response_model=DataResponse[CategoryResponse])
async def update_category(
    category_id: str,
    payload: CategoryUpdate,
    request: Request,
    customer_id: str = Depends(require_customer_id),
):
    record = await _repository(request, "categories").update(
        customer_id,
        category_id,
        payload.model_dump(mode="json", exclude_unset=True),
    )
    if record is None:
        raise _not_found("Category")
    return _response(record, CategoryResponse)


@router.delete("/categories/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_category(
    category_id: str,
    request: Request,
    customer_id: str = Depends(require_customer_id),
):
    products_using_category = await request.app.state.database["products"].count_documents(
        {
            "customer_id": customer_id,
            "category_id": {"$in": id_values(category_id)},
        }
    )
    if products_using_category:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "category_in_use",
                "message": "Reassign or archive associated products before deleting this category.",
            },
        )
    if not await _repository(request, "categories").delete(customer_id, category_id):
        raise _not_found("Category")


@router.get("/products", response_model=PageResponse[ProductResponse])
async def list_products(
    request: Request,
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    status_filter: RecordStatus | None = Query(default=None, alias="status"),
    category_id: str | None = None,
    customer_id: str = Depends(require_customer_id),
):
    filters = {}
    if status_filter:
        filters["status"] = status_filter
    if category_id:
        filters["category_id"] = {"$in": id_values(category_id)}
    return await _list_page(
        _repository(request, "products"),
        customer_id,
        ProductResponse,
        limit=limit,
        offset=offset,
        filters=filters or None,
        sort_field="name",
    )


@router.post(
    "/products",
    response_model=DataResponse[ProductResponse],
    status_code=status.HTTP_201_CREATED,
)
async def create_product(
    payload: ProductCreate,
    request: Request,
    customer_id: str = Depends(require_customer_id),
):
    await _ensure_category(request.app.state.database, customer_id, payload.category_id)
    record = await _repository(request, "products").create(
        customer_id,
        {**_dump(payload), "status": "active"},
    )
    return _response(record, ProductResponse)


@router.get("/products/{product_id}", response_model=DataResponse[ProductResponse])
async def get_product(
    product_id: str,
    request: Request,
    customer_id: str = Depends(require_customer_id),
):
    record = await _repository(request, "products").get(customer_id, product_id)
    if record is None:
        raise _not_found("Product")
    return _response(record, ProductResponse)


@router.patch("/products/{product_id}", response_model=DataResponse[ProductResponse])
async def update_product(
    product_id: str,
    payload: ProductUpdate,
    request: Request,
    customer_id: str = Depends(require_customer_id),
):
    changes = payload.model_dump(mode="json", exclude_unset=True)
    if "category_id" in changes and changes["category_id"] is not None:
        await _ensure_category(request.app.state.database, customer_id, changes["category_id"])
    record = await _repository(request, "products").update(customer_id, product_id, changes)
    if record is None:
        raise _not_found("Product")
    return _response(record, ProductResponse)


@router.delete("/products/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_product(
    product_id: str,
    request: Request,
    customer_id: str = Depends(require_customer_id),
):
    if await _repository(request, "products").get(customer_id, product_id) is None:
        raise _not_found("Product")
    product_ids = id_values(product_id)
    references = [
        (
            "shopping_lists",
            {"items.product_id": {"$in": product_ids}},
        ),
        ("price_records", {"product_id": {"$in": product_ids}}),
    ]
    for collection_name, reference_filter in references:
        if await request.app.state.database[collection_name].count_documents(
            {"customer_id": customer_id, **reference_filter}
        ):
            raise _workflow_conflict(
                "product_in_use",
                "A product referenced by shopping lists or price records cannot be deleted.",
            )
    if not await _repository(request, "products").delete(customer_id, product_id):
        raise _not_found("Product")


@router.get("/shopping-lists", response_model=PageResponse[ShoppingListResponse])
async def list_shopping_lists(
    request: Request,
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    status_filter: ListStatus | None = Query(default=None, alias="status"),
    customer_id: str = Depends(require_customer_id),
):
    filters = {"status": status_filter} if status_filter else None
    return await _list_page(
        _repository(request, "shopping_lists"),
        customer_id,
        ShoppingListResponse,
        limit=limit,
        offset=offset,
        filters=filters,
    )


@router.post(
    "/shopping-lists",
    response_model=DataResponse[ShoppingListResponse],
    status_code=status.HTTP_201_CREATED,
)
async def create_shopping_list(
    payload: ShoppingListCreate,
    request: Request,
    customer_id: str = Depends(require_customer_id),
):
    items = []
    for item in payload.items:
        await _ensure_product_reference(
            request.app.state.database,
            customer_id,
            item.product_id,
            item.category_id,
        )
        items.append({"id": new_id(), **_dump(item), "actual_paid_paise": 0, "purchased": False})
    record = await _repository(request, "shopping_lists").create(
        customer_id,
        {**_dump(payload), "items": items},
    )
    return _response(record, ShoppingListResponse)


@router.get(
    "/shopping-lists/{list_id}",
    response_model=DataResponse[ShoppingListResponse],
)
async def get_shopping_list(
    list_id: str,
    request: Request,
    customer_id: str = Depends(require_customer_id),
):
    record = await _repository(request, "shopping_lists").get(customer_id, list_id)
    if record is None:
        raise _not_found("Shopping list")
    return _response(record, ShoppingListResponse)


@router.patch(
    "/shopping-lists/{list_id}",
    response_model=DataResponse[ShoppingListResponse],
)
async def update_shopping_list(
    list_id: str,
    payload: ShoppingListUpdate,
    request: Request,
    customer_id: str = Depends(require_customer_id),
):
    repository = _repository(request, "shopping_lists")
    current = await repository.get(customer_id, list_id)
    if current is None:
        raise _not_found("Shopping list")
    changes = payload.model_dump(mode="json", exclude_unset=True)
    _ensure_list_is_editable(current)
    expected_fields = {"status": current["status"]}
    next_status = changes.get("status")
    if next_status is not None:
        allowed_transition = {
            "draft": {"draft", "active"},
            "active": {"active", "completed"},
            "completed": {"completed"},
        }
        if next_status not in allowed_transition[current["status"]]:
            raise _workflow_conflict(
                "invalid_shopping_list_transition",
                f"A shopping list cannot transition from {current['status']} to {next_status}.",
            )
    record = await repository.update(
        customer_id,
        list_id,
        changes,
        expected_fields=expected_fields,
    )
    if record is None:
        if expected_fields:
            raise _workflow_conflict(
                "invalid_shopping_list_transition",
                "The shopping list status changed; reload it before retrying.",
            )
        raise _not_found("Shopping list")
    return _response(record, ShoppingListResponse)


@router.delete("/shopping-lists/{list_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_shopping_list(
    list_id: str,
    request: Request,
    customer_id: str = Depends(require_customer_id),
):
    repository = _repository(request, "shopping_lists")
    shopping_list = await repository.get(customer_id, list_id)
    if shopping_list is None:
        raise _not_found("Shopping list")
    _ensure_list_is_editable(shopping_list)
    result = await repository.collection.delete_one(
        {
            **owned_entity_filter(customer_id, list_id),
            "status": {"$in": ["draft", "active"]},
        }
    )
    if result.deleted_count != 1:
        current = await repository.get(customer_id, list_id)
        if current is None:
            raise _not_found("Shopping list")
        _ensure_list_is_editable(current)
        raise _workflow_conflict("shopping_list_changed", "Reload the shopping list and retry.")


@router.post(
    "/shopping-lists/{list_id}/items",
    response_model=DataResponse[ShoppingListItemResponse],
    status_code=status.HTTP_201_CREATED,
)
async def add_shopping_list_item(
    list_id: str,
    payload: ShoppingListItemCreate,
    request: Request,
    customer_id: str = Depends(require_customer_id),
):
    repository = _repository(request, "shopping_lists")
    shopping_list = await repository.get(customer_id, list_id)
    if shopping_list is None:
        raise _not_found("Shopping list")
    _ensure_list_is_editable(shopping_list)
    await _ensure_product_reference(
        request.app.state.database,
        customer_id,
        payload.product_id,
        payload.category_id,
    )
    item = {
        "id": new_id(),
        **_dump(payload),
        "actual_paid_paise": 0,
        "purchased": False,
    }
    result = await repository.collection.update_one(
        {
            **owned_entity_filter(customer_id, list_id),
            "status": {"$in": ["draft", "active"]},
        },
        {"$push": {"items": item}, "$set": {"updated_at": datetime.now(timezone.utc)}},
    )
    if result.matched_count != 1:
        current = await repository.get(customer_id, list_id)
        if current is None:
            raise _not_found("Shopping list")
        _ensure_list_is_editable(current)
        raise _workflow_conflict(
            "shopping_list_changed",
            "The shopping list changed before the item could be added.",
        )
    return _response(item, ShoppingListItemResponse)


@router.patch(
    "/shopping-lists/{list_id}/items/{item_id}",
    response_model=DataResponse[ShoppingListItemResponse],
)
async def update_shopping_list_item(
    list_id: str,
    item_id: str,
    payload: ShoppingListItemUpdate,
    request: Request,
    customer_id: str = Depends(require_customer_id),
):
    changes = payload.model_dump(mode="json", exclude_unset=True)
    repository = _repository(request, "shopping_lists")
    shopping_list = await repository.get(customer_id, list_id)
    if shopping_list is None:
        raise _not_found("Shopping list")
    _ensure_list_is_editable(shopping_list)
    if not any(item["id"] == item_id for item in shopping_list["items"]):
        raise _not_found("Shopping-list item")
    await _ensure_product_reference(
        request.app.state.database,
        customer_id,
        changes.get("product_id"),
        changes.get("category_id"),
    )
    result = await repository.collection.update_one(
        {
            **owned_entity_filter(customer_id, list_id),
            "items.id": item_id,
            "status": {"$in": ["draft", "active"]},
        },
        {
            "$set": {
                **{f"items.$.{key}": value for key, value in changes.items()},
                "updated_at": datetime.now(timezone.utc),
            }
        },
    )
    if result.matched_count != 1:
        current = await repository.get(customer_id, list_id)
        if current is None:
            raise _not_found("Shopping list")
        _ensure_list_is_editable(current)
        if not any(item["id"] == item_id for item in current["items"]):
            raise _not_found("Shopping-list item")
        raise _workflow_conflict("shopping_list_changed", "Reload the shopping list and retry.")
    shopping_list = await repository.get(customer_id, list_id)
    item = next(item for item in shopping_list["items"] if item["id"] == item_id)
    return _response(item, ShoppingListItemResponse)


@router.delete(
    "/shopping-lists/{list_id}/items/{item_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_shopping_list_item(
    list_id: str,
    item_id: str,
    request: Request,
    customer_id: str = Depends(require_customer_id),
):
    repository = _repository(request, "shopping_lists")
    shopping_list = await repository.get(customer_id, list_id)
    if shopping_list is None:
        raise _not_found("Shopping list")
    _ensure_list_is_editable(shopping_list)
    if not any(item["id"] == item_id for item in shopping_list["items"]):
        raise _not_found("Shopping-list item")
    result = await repository.collection.update_one(
        {
            **owned_entity_filter(customer_id, list_id),
            "items.id": item_id,
            "status": {"$in": ["draft", "active"]},
        },
        {
            "$pull": {"items": {"id": item_id}},
            "$set": {"updated_at": datetime.now(timezone.utc)},
        },
    )
    if result.matched_count != 1:
        current = await repository.get(customer_id, list_id)
        if current is None:
            raise _not_found("Shopping list")
        _ensure_list_is_editable(current)
        if not any(item["id"] == item_id for item in current["items"]):
            raise _not_found("Shopping-list item")
        raise _workflow_conflict("shopping_list_changed", "Reload the shopping list and retry.")


@router.get("/price-records", response_model=PageResponse[PriceRecordResponse])
async def list_price_records(
    request: Request,
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    product_id: str | None = None,
    source: PriceSource | None = None,
    customer_id: str = Depends(require_customer_id),
):
    filters = {}
    if product_id:
        filters["product_id"] = {"$in": id_values(product_id)}
    if source:
        filters["source"] = source
    return await _list_page(
        _repository(request, "price_records"),
        customer_id,
        PriceRecordResponse,
        limit=limit,
        offset=offset,
        filters=filters or None,
        sort_field="recorded_date",
    )


@router.post(
    "/price-records",
    response_model=DataResponse[PriceRecordResponse],
    status_code=status.HTTP_201_CREATED,
)
async def create_price_record(
    payload: PriceRecordCreate,
    request: Request,
    customer_id: str = Depends(require_customer_id),
):
    if payload.product_id is not None:
        await _ensure_product_reference(
            request.app.state.database,
            customer_id,
            payload.product_id,
            None,
        )
    record = await _repository(request, "price_records").create(customer_id, _dump(payload))
    return _response(record, PriceRecordResponse)


@router.get("/price-records/{record_id}", response_model=DataResponse[PriceRecordResponse])
async def get_price_record(
    record_id: str,
    request: Request,
    customer_id: str = Depends(require_customer_id),
):
    record = await _repository(request, "price_records").get(customer_id, record_id)
    if record is None:
        raise _not_found("Price record")
    return _response(record, PriceRecordResponse)


@router.patch("/price-records/{record_id}", response_model=DataResponse[PriceRecordResponse])
async def update_price_record(
    record_id: str,
    payload: PriceRecordUpdate,
    request: Request,
    customer_id: str = Depends(require_customer_id),
):
    changes = payload.model_dump(mode="json", exclude_unset=True)
    if changes.get("product_id") is not None:
        await _ensure_product_reference(
            request.app.state.database,
            customer_id,
            changes["product_id"],
            None,
        )
    record = await _repository(request, "price_records").update(customer_id, record_id, changes)
    if record is None:
        raise _not_found("Price record")
    return _response(record, PriceRecordResponse)


@router.delete("/price-records/{record_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_price_record(
    record_id: str,
    request: Request,
    customer_id: str = Depends(require_customer_id),
):
    if not await _repository(request, "price_records").delete(customer_id, record_id):
        raise _not_found("Price record")


@router.get("/purchases", response_model=PageResponse[PurchaseResponse])
async def list_purchases(
    request: Request,
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    customer_id: str = Depends(require_customer_id),
):
    return await _list_page(
        _repository(request, "purchases"),
        customer_id,
        PurchaseResponse,
        limit=limit,
        offset=offset,
        sort_field="purchase_date",
    )


@router.post(
    "/purchases",
    response_model=DataResponse[PurchaseResponse],
    status_code=status.HTTP_201_CREATED,
)
async def create_purchase(
    payload: PurchaseCreate,
    request: Request,
    customer_id: str = Depends(require_customer_id),
):
    shopping_list = await _repository(request, "shopping_lists").get(
        customer_id,
        payload.source_list_id,
    )
    if shopping_list is None:
        raise _not_found("Shopping list")
    if shopping_list["status"] != "completed":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "shopping_list_not_completed",
                "message": "A purchase can only be recorded from a completed shopping list.",
            },
        )
    purchased_items = [
        item for item in shopping_list["items"] if item.get("purchased") is True
    ]
    if not purchased_items:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "no_purchased_items",
                "message": "A purchase requires at least one item marked as purchased.",
            },
        )
    existing = await _repository(request, "purchases").collection.find_one(
        {"customer_id": customer_id, "source_list_id": payload.source_list_id}
    )
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "purchase_already_recorded",
                "message": "A purchase snapshot already exists for this shopping list.",
            },
        )
    items = []
    for item in purchased_items:
        category_name = "Uncategorized"
        category_id = item.get("category_id")
        if category_id is not None:
            category = await _repository(
                request,
                "categories",
            ).get(customer_id, category_id)
            if category is not None:
                category_name = category["name"]
        items.append(
            {
                "product_id": item.get("product_id"),
                "product_name": item["product_name"],
                "category_name": category_name,
                "quantity": item["quantity"],
                "actual_quantity": (
                    item["actual_quantity"]
                    if item.get("actual_quantity") is not None
                    else item["quantity"]
                ),
                "unit": item["unit"],
                "actual_paid_paise": item["actual_paid_paise"],
            }
        )
    record_data = {
        "source_list_id": payload.source_list_id,
        "trip_name": shopping_list["name"],
        "shop_name": payload.shop_name,
        "purchase_date": payload.purchase_date.isoformat(),
        "items": items,
        "total_paid_paise": sum(item["actual_paid_paise"] for item in items),
    }
    purchase_repository = _repository(request, "purchases")
    try:
        record = await purchase_repository.create(customer_id, record_data)
    except DuplicateKeyError as exc:
        existing = await purchase_repository.collection.find_one(
            {"customer_id": customer_id, "source_list_id": payload.source_list_id}
        )
        if existing is None:
            raise
        raise _workflow_conflict(
            "purchase_already_recorded",
            "A purchase snapshot already exists for this shopping list.",
        ) from exc
    return _response(record, PurchaseResponse)


@router.get("/purchases/{purchase_id}", response_model=DataResponse[PurchaseResponse])
async def get_purchase(
    purchase_id: str,
    request: Request,
    customer_id: str = Depends(require_customer_id),
):
    record = await _repository(request, "purchases").get(customer_id, purchase_id)
    if record is None:
        raise _not_found("Purchase")
    return _response(record, PurchaseResponse)
