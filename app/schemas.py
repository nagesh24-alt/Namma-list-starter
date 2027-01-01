from datetime import date, datetime
from typing import Annotated, Generic, Literal, TypeVar

from pydantic import BaseModel, ConfigDict, Field, model_validator


EntityId = Annotated[str, Field(min_length=1, max_length=128)]
CustomerId = Annotated[str, Field(min_length=1, max_length=128)]
Name = Annotated[str, Field(min_length=1, max_length=200)]
Unit = Annotated[str, Field(min_length=1, max_length=32)]
Quantity = Annotated[float, Field(gt=0, allow_inf_nan=False)]
Paise = Annotated[int, Field(strict=True, ge=0)]
ListStatus = Literal["draft", "active", "completed"]
RecordStatus = Literal["active", "archived"]
PriceSource = Literal["shopkeeper_quoted", "customer_estimate"]
LanguageCode = Literal["en", "kn", "hi", "ta"]


class APIModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class EntityResponse(APIModel):
    id: EntityId
    customer_id: CustomerId
    created_at: datetime
    updated_at: datetime


class CategoryCreate(APIModel):
    name: Name


class CategoryUpdate(APIModel):
    name: Name | None = None
    status: RecordStatus | None = None

    @model_validator(mode="after")
    def require_update(self) -> "CategoryUpdate":
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided")
        if any(getattr(self, field) is None for field in self.model_fields_set):
            raise ValueError("Updated category fields cannot be null")
        return self


class CategoryResponse(EntityResponse):
    name: Name
    status: RecordStatus


class ProductCreate(APIModel):
    name: Name
    category_id: EntityId
    default_unit: Unit


class ProductUpdate(APIModel):
    name: Name | None = None
    category_id: EntityId | None = None
    default_unit: Unit | None = None
    status: RecordStatus | None = None

    @model_validator(mode="after")
    def require_update(self) -> "ProductUpdate":
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided")
        if any(getattr(self, field) is None for field in self.model_fields_set):
            raise ValueError("Updated product fields cannot be null")
        return self


class ProductResponse(EntityResponse):
    name: Name
    category_id: EntityId
    default_unit: Unit
    status: RecordStatus


class ShoppingListItemCreate(APIModel):
    product_id: EntityId | None = None
    product_name: Name
    category_id: EntityId | None = None
    quantity: Quantity
    actual_quantity: Quantity | None = None
    unit: Unit
    estimated_unit_price_paise: Paise = 0


class ShoppingListItemUpdate(APIModel):
    product_id: EntityId | None = None
    product_name: Name | None = None
    category_id: EntityId | None = None
    quantity: Quantity | None = None
    actual_quantity: Quantity | None = None
    unit: Unit | None = None
    estimated_unit_price_paise: Paise | None = None
    actual_paid_paise: Paise | None = None
    purchased: bool | None = None

    @model_validator(mode="after")
    def require_update(self) -> "ShoppingListItemUpdate":
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided")
        non_nullable = self.model_fields_set - {
            "product_id",
            "category_id",
            "actual_quantity",
        }
        if any(getattr(self, field) is None for field in non_nullable):
            raise ValueError("Updated shopping-list item fields cannot be null")
        return self


class ShoppingListItemResponse(APIModel):
    id: EntityId
    product_id: EntityId | None = None
    product_name: Name
    category_id: EntityId | None = None
    quantity: Quantity
    actual_quantity: Quantity | None = None
    unit: Unit
    estimated_unit_price_paise: Paise
    actual_paid_paise: Paise
    purchased: bool


class ShoppingListCreate(APIModel):
    name: Name
    status: Literal["draft"] = "draft"
    notes: Annotated[str, Field(max_length=2000)] = ""
    items: list[ShoppingListItemCreate] = Field(default_factory=list)


class ShoppingListUpdate(APIModel):
    name: Name | None = None
    status: ListStatus | None = None
    notes: Annotated[str, Field(max_length=2000)] | None = None

    @model_validator(mode="after")
    def require_update(self) -> "ShoppingListUpdate":
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided")
        if any(getattr(self, field) is None for field in self.model_fields_set):
            raise ValueError("Updated shopping-list fields cannot be null")
        return self


class ShoppingListResponse(EntityResponse):
    name: Name
    status: ListStatus
    notes: str
    items: list[ShoppingListItemResponse]


class PriceRecordCreate(APIModel):
    product_id: EntityId | None = None
    product_name: Name
    quantity: Quantity
    unit: Unit
    price_paise: Paise
    source: PriceSource
    shop_name: Annotated[str, Field(max_length=200)] = ""
    recorded_date: date


class PriceRecordUpdate(APIModel):
    product_id: EntityId | None = None
    product_name: Name | None = None
    quantity: Quantity | None = None
    unit: Unit | None = None
    price_paise: Paise | None = None
    source: PriceSource | None = None
    shop_name: Annotated[str, Field(max_length=200)] | None = None
    recorded_date: date | None = None

    @model_validator(mode="after")
    def require_update(self) -> "PriceRecordUpdate":
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided")
        non_nullable = self.model_fields_set - {"product_id"}
        if any(getattr(self, field) is None for field in non_nullable):
            raise ValueError("Updated price-record fields cannot be null")
        return self


class PriceRecordResponse(EntityResponse):
    product_id: EntityId | None = None
    product_name: Name
    quantity: Quantity
    unit: Unit
    price_paise: Paise
    source: PriceSource
    shop_name: str
    recorded_date: date


class PurchaseItemResponse(APIModel):
    product_id: EntityId | None = None
    product_name: Name
    category_name: Name
    quantity: Quantity
    actual_quantity: Quantity | None = None
    unit: Unit
    actual_paid_paise: Paise


class PurchaseCreate(APIModel):
    source_list_id: EntityId
    shop_name: Annotated[str, Field(max_length=200)] = ""
    purchase_date: date


class PurchaseResponse(EntityResponse):
    source_list_id: EntityId
    trip_name: Name
    shop_name: str
    purchase_date: date
    items: list[PurchaseItemResponse]
    total_paid_paise: Paise


class Pagination(APIModel):
    limit: int = Field(ge=1, le=100)
    offset: int = Field(ge=0)
    total: int = Field(ge=0)


T = TypeVar("T")


class DataResponse(APIModel, Generic[T]):
    data: T


class PageResponse(APIModel, Generic[T]):
    data: list[T]
    pagination: Pagination


Username = Annotated[str, Field(min_length=3, max_length=32, pattern=r"^[A-Za-z0-9_]+$")]
Password = Annotated[str, Field(min_length=8, max_length=128)]


class RegisterRequest(APIModel):
    username: Username
    password: Password
    confirm_password: Password
    age: Annotated[int, Field(strict=True, ge=15, le=120)]
    preferred_language: LanguageCode = "en"

    @model_validator(mode="after")
    def passwords_must_match(self) -> "RegisterRequest":
        if self.password != self.confirm_password:
            raise ValueError("Passwords do not match")
        return self


class LoginRequest(APIModel):
    username: Username
    password: Password


class AuthUserResponse(APIModel):
    id: EntityId
    username: Username
    age: int
    created_at: datetime
    preferred_language: LanguageCode = "en"


class LanguageUpdateRequest(APIModel):
    preferred_language: LanguageCode


class PasswordChangeRequest(APIModel):
    current_password: Password
    new_password: Password
    confirm_password: Password

    @model_validator(mode="after")
    def passwords_must_match(self) -> "PasswordChangeRequest":
        if self.new_password != self.confirm_password:
            raise ValueError("Passwords do not match")
        if self.current_password == self.new_password:
            raise ValueError("New password must be different from the current password")
        return self


class AccountDeleteRequest(APIModel):
    password: Password
