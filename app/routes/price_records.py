from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response

from app.dependencies import require_customer_id
from app.repositories import EntityRepository
from app.schemas import DataResponse, PageResponse, Pagination, PriceRecordCreate, PriceRecordResponse, PriceRecordUpdate

router = APIRouter(prefix="/api/v1/price-records", tags=["price-records"])


def _repo(request: Request) -> EntityRepository:
    return EntityRepository(request.app.state.database, "price_records")


@router.get("", response_model=PageResponse[PriceRecordResponse])
async def list_price_records(request: Request, limit: int = Query(25, ge=1, le=100), offset: int = Query(0, ge=0), customer_id: str = Depends(require_customer_id)):
    data, total = await _repo(request).list(customer_id, limit=limit, offset=offset, sort_field="recorded_date")
    return PageResponse[PriceRecordResponse](data=data, pagination=Pagination(limit=limit, offset=offset, total=total))


@router.post("", status_code=201, response_model=DataResponse[PriceRecordResponse])
async def create_price_record(payload: PriceRecordCreate, request: Request, customer_id: str = Depends(require_customer_id)):
    data = payload.model_dump()
    data["recorded_date"] = payload.recorded_date.isoformat()
    return DataResponse[PriceRecordResponse](data=await _repo(request).create(customer_id, data))


@router.patch("/{record_id}", response_model=DataResponse[PriceRecordResponse])
async def update_price_record(record_id: str, payload: PriceRecordUpdate, request: Request, customer_id: str = Depends(require_customer_id)):
    changes = payload.model_dump(exclude_unset=True)
    if "recorded_date" in changes:
        changes["recorded_date"] = payload.recorded_date.isoformat()
    item = await _repo(request).update(customer_id, record_id, changes)
    if item is None:
        raise HTTPException(404, {"code": "not_found", "message": "Price record not found"})
    return DataResponse[PriceRecordResponse](data=item)


@router.delete("/{record_id}", status_code=204)
async def delete_price_record(record_id: str, request: Request, customer_id: str = Depends(require_customer_id)):
    if not await _repo(request).delete(customer_id, record_id):
        raise HTTPException(404, {"code": "not_found", "message": "Price record not found"})
    return Response(status_code=204)
