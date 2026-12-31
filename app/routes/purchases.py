from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pymongo.errors import DuplicateKeyError

from app.dependencies import require_customer_id
from app.repositories import EntityRepository
from app.schemas import (
    DataResponse,
    PageResponse,
    Pagination,
    PurchaseCreate,
    PurchaseResponse,
)


router = APIRouter(prefix="/api/v1/purchases", tags=["purchases"])


def _repository(request: Request, collection: str) -> EntityRepository:
    return EntityRepository(request.app.state.database, collection)


@router.post("", status_code=status.HTTP_201_CREATED, response_model=DataResponse[PurchaseResponse])
async def create_purchase(
    payload: PurchaseCreate,
    request: Request,
    customer_id: str = Depends(require_customer_id),
):
    list_repo = _repository(request, "shopping_lists")
    source_list = await list_repo.get(customer_id, payload.source_list_id)
    if source_list is None:
        raise HTTPException(
            status_code=404,
            detail={"code": "not_found", "message": "Shopping list not found"},
        )

    purchased_items = [item for item in source_list.get("items", []) if item.get("purchased")]
    if not purchased_items:
        raise HTTPException(
            status_code=400,
            detail={
                "code": "no_purchased_items",
                "message": "Mark at least one item as purchased before recording.",
            },
        )

    categories = _repository(request, "categories")
    category_names = {}
    for category_id in {item.get("category_id") for item in purchased_items if item.get("category_id") is not None}:
        category = await categories.get(customer_id, category_id)
        if category is not None:
            category_names[category_id] = category.get("name", "Uncategorized")

    snapshot_items = [
        {
            "product_id": item.get("product_id"),
            "product_name": item["product_name"],
            "category_name": category_names.get(item.get("category_id"), "Uncategorized"),
            "quantity": item["quantity"],
            "actual_quantity": item.get("actual_quantity"),
            "unit": item["unit"],
            "actual_paid_paise": int(item["actual_paid_paise"]),
        }
        for item in purchased_items
    ]
    purchase_doc = {
        "source_list_id": payload.source_list_id,
        "trip_name": source_list["name"],
        "shop_name": payload.shop_name,
        "purchase_date": payload.purchase_date.isoformat(),
        "items": snapshot_items,
        "total_paid_paise": sum(item["actual_paid_paise"] for item in snapshot_items),
    }
    purchase_repo = _repository(request, "purchases")
    try:
        created = await purchase_repo.create(customer_id, purchase_doc)
    except DuplicateKeyError:
        raise HTTPException(
            status_code=409,
            detail={
                "code": "duplicate_purchase",
                "message": "A completed purchase has already been recorded for this shopping list.",
            },
        )

    await list_repo.update(customer_id, payload.source_list_id, {"status": "completed"})
    return DataResponse[PurchaseResponse](data=created)


@router.get("", response_model=PageResponse[PurchaseResponse])
async def list_purchases(
    request: Request,
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    customer_id: str = Depends(require_customer_id),
):
    items, total = await _repository(request, "purchases").list(
        customer_id, limit=limit, offset=offset, sort_field="purchase_date"
    )
    return PageResponse[PurchaseResponse](
        data=items,
        pagination=Pagination(limit=limit, offset=offset, total=total),
    )


@router.get("/{purchase_id}", response_model=DataResponse[PurchaseResponse])
async def get_purchase(
    purchase_id: str,
    request: Request,
    customer_id: str = Depends(require_customer_id),
):
    item = await _repository(request, "purchases").get(customer_id, purchase_id)
    if item is None:
        raise HTTPException(
            status_code=404,
            detail={"code": "not_found", "message": "Purchase not found"},
        )
    return DataResponse[PurchaseResponse](data=item)
