from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status

from app.dependencies import require_customer_id
from app.repositories import EntityRepository, new_id
from app.schemas import (
    DataResponse,
    PageResponse,
    ShoppingListCreate,
    ShoppingListResponse,
    ShoppingListUpdate,
)


router = APIRouter(prefix="/api/v1/shopping-lists", tags=["shopping-lists"])


def _repository(request: Request) -> EntityRepository:
    return EntityRepository(request.app.state.database, "shopping_lists")


def _not_found() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail={"code": "not_found", "message": "Shopping list not found"},
    )


@router.get("", response_model=PageResponse[ShoppingListResponse])
async def list_shopping_lists(
    request: Request,
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    customer_id: str = Depends(require_customer_id),
):
    records, total = await _repository(request).list(
        customer_id,
        limit=limit,
        offset=offset,
    )
    return {
        "data": records,
        "pagination": {"limit": limit, "offset": offset, "total": total},
    }


@router.get("/{list_id}", response_model=DataResponse[ShoppingListResponse])
async def get_shopping_list(
    list_id: str,
    request: Request,
    customer_id: str = Depends(require_customer_id),
):
    record = await _repository(request).get(customer_id, list_id)
    if record is None:
        raise _not_found()
    return {"data": record}


@router.post(
    "",
    response_model=DataResponse[ShoppingListResponse],
    status_code=status.HTTP_201_CREATED,
)
async def create_shopping_list(
    payload: ShoppingListCreate,
    request: Request,
    customer_id: str = Depends(require_customer_id),
):
    data = payload.model_dump(mode="json")
    data["items"] = [
        {
            "id": new_id(),
            **item,
            "actual_paid_paise": 0,
            "purchased": False,
        }
        for item in data["items"]
    ]
    record = await _repository(request).create(customer_id, data)
    return {"data": record}


@router.patch("/{list_id}", response_model=DataResponse[ShoppingListResponse])
async def update_shopping_list(
    list_id: str,
    payload: ShoppingListUpdate,
    request: Request,
    customer_id: str = Depends(require_customer_id),
):
    record = await _repository(request).update(
        customer_id,
        list_id,
        payload.model_dump(mode="json", exclude_unset=True),
    )
    if record is None:
        raise _not_found()
    return {"data": record}


@router.delete("/{list_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_shopping_list(
    list_id: str,
    request: Request,
    customer_id: str = Depends(require_customer_id),
):
    if not await _repository(request).delete(customer_id, list_id):
        raise _not_found()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
