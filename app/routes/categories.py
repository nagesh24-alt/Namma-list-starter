from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response

from app.dependencies import require_customer_id
from app.repositories import EntityRepository
from app.schemas import CategoryCreate, CategoryResponse, CategoryUpdate, DataResponse, PageResponse, Pagination

router = APIRouter(prefix="/api/v1/categories", tags=["categories"])


def _repo(request: Request, name: str) -> EntityRepository:
    return EntityRepository(request.app.state.database, name)


@router.get("", response_model=PageResponse[CategoryResponse])
async def list_categories(request: Request, limit: int = Query(25, ge=1, le=100), offset: int = Query(0, ge=0), sort_by: str = Query("name", pattern="^(name|created_at)$"), customer_id: str = Depends(require_customer_id)):
    data, total = await _repo(request, "categories").list(customer_id, limit=limit, offset=offset, sort_field=sort_by)
    return PageResponse[CategoryResponse](data=data, pagination=Pagination(limit=limit, offset=offset, total=total))


@router.post("", status_code=201, response_model=DataResponse[CategoryResponse])
async def create_category(payload: CategoryCreate, request: Request, customer_id: str = Depends(require_customer_id)):
    item = await _repo(request, "categories").create(customer_id, {**payload.model_dump(), "status": "active"})
    return DataResponse[CategoryResponse](data=item)


@router.patch("/{category_id}", response_model=DataResponse[CategoryResponse])
async def update_category(category_id: str, payload: CategoryUpdate, request: Request, customer_id: str = Depends(require_customer_id)):
    item = await _repo(request, "categories").update(customer_id, category_id, payload.model_dump(exclude_unset=True))
    if item is None:
        raise HTTPException(404, {"code": "not_found", "message": "Category not found"})
    return DataResponse[CategoryResponse](data=item)


@router.delete("/{category_id}", status_code=204)
async def delete_category(category_id: str, request: Request, reassign_to: str | None = Query(default=None), customer_id: str = Depends(require_customer_id)):
    categories = _repo(request, "categories")
    products = _repo(request, "products")
    if await categories.get(customer_id, category_id) is None:
        raise HTTPException(404, {"code": "not_found", "message": "Category not found"})
    query = {"customer_id": customer_id, "category_id": category_id}
    count = await products.collection.count_documents(query)
    if count:
        if not reassign_to:
            raise HTTPException(400, {"code": "category_in_use", "message": "Reassign linked products before deleting this category."})
        if reassign_to == category_id or await categories.get(customer_id, reassign_to) is None:
            raise HTTPException(404, {"code": "not_found", "message": "Target category not found"})
        await products.collection.update_many(query, {"$set": {"category_id": reassign_to}})
    await categories.delete(customer_id, category_id)
    return Response(status_code=204)
