from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response

from app.dependencies import require_customer_id
from app.repositories import EntityRepository
from app.schemas import DataResponse, PageResponse, Pagination, ProductCreate, ProductResponse, ProductUpdate

router = APIRouter(prefix="/api/v1/products", tags=["products"])


def _repo(request: Request) -> EntityRepository:
    return EntityRepository(request.app.state.database, "products")


@router.get("", response_model=PageResponse[ProductResponse])
async def list_products(request: Request, limit: int = Query(25, ge=1, le=100), offset: int = Query(0, ge=0), customer_id: str = Depends(require_customer_id)):
    data, total = await _repo(request).list(customer_id, limit=limit, offset=offset)
    return PageResponse[ProductResponse](data=data, pagination=Pagination(limit=limit, offset=offset, total=total))


@router.get("/{product_id}", response_model=DataResponse[ProductResponse])
async def get_product(product_id: str, request: Request, customer_id: str = Depends(require_customer_id)):
    item = await _repo(request).get(customer_id, product_id)
    if item is None:
        raise HTTPException(404, {"code": "not_found", "message": "Product not found"})
    return DataResponse[ProductResponse](data=item)


@router.post("", status_code=201, response_model=DataResponse[ProductResponse])
async def create_product(payload: ProductCreate, request: Request, customer_id: str = Depends(require_customer_id)):
    item = await _repo(request).create(customer_id, {**payload.model_dump(), "status": "active"})
    return DataResponse[ProductResponse](data=item)


@router.patch("/{product_id}", response_model=DataResponse[ProductResponse])
async def update_product(product_id: str, payload: ProductUpdate, request: Request, customer_id: str = Depends(require_customer_id)):
    item = await _repo(request).update(customer_id, product_id, payload.model_dump(exclude_unset=True))
    if item is None:
        raise HTTPException(404, {"code": "not_found", "message": "Product not found"})
    return DataResponse[ProductResponse](data=item)


@router.delete("/{product_id}", status_code=204)
async def delete_product(product_id: str, request: Request, customer_id: str = Depends(require_customer_id)):
    if not await _repo(request).delete(customer_id, product_id):
        raise HTTPException(404, {"code": "not_found", "message": "Product not found"})
    return Response(status_code=204)
