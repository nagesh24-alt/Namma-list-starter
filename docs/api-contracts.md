# NammaList API contracts — Phase 1

## Availability and customer identity

The customer-data router in `app/routes/entities.py` defines the Phase 1 HTTP
contract, but is deliberately not mounted in `app/main.py`. The application has
no authentication/session provider, so exposing customer CRUD would let callers
choose another customer's identifier. Before mounting the router, trusted
authentication middleware must set `request.state.customer_id`; routes use
`require_customer_id` and fail closed when that identity is absent. Tests mount
the router in an isolated app and inject a trusted test identity.

The existing `/`, `/api/v1/health`, and `/ui/` routes remain available.

## Response conventions

Successful single-record responses use:

```json
{"data": {"id": "uuid-string", "customer_id": "customer-string"}}
```

Collections use `data` and offset pagination:

```json
{"data": [], "pagination": {"limit": 25, "offset": 0, "total": 0}}
```

Errors use `error.code`, `error.message`, and, for validation errors,
`error.details`. API property names are snake_case. IDs are opaque strings;
new records use UUID strings as MongoDB `_id` values. ObjectId-backed legacy
`_id` values are exposed as their lowercase hexadecimal strings and ID lookups
accept either their string or BSON ObjectId representation. No migration runs
at startup.

All collection endpoints accept `limit` (1–100, default 25) and `offset`
(default 0). Category and product status, shopping-list status, and price
record product/source filters are optional query parameters.

## Routes

| Method | Path | Purpose |
|---|---|---|
| GET, POST | `/api/v1/categories` | List or create customer categories |
| GET, PATCH, DELETE | `/api/v1/categories/{category_id}` | Read, rename/status-update, or delete a category |
| GET, POST | `/api/v1/products` | List or create customer products |
| GET, PATCH, DELETE | `/api/v1/products/{product_id}` | Read, update, archive/restore, or delete a product |
| GET, POST | `/api/v1/shopping-lists` | List or create shopping lists |
| GET, PATCH, DELETE | `/api/v1/shopping-lists/{list_id}` | Read, update, or delete a list |
| POST | `/api/v1/shopping-lists/{list_id}/items` | Add a list item |
| PATCH, DELETE | `/api/v1/shopping-lists/{list_id}/items/{item_id}` | Update or remove a list item |
| GET, POST | `/api/v1/price-records` | List or record a personal price |
| GET, PATCH, DELETE | `/api/v1/price-records/{record_id}` | Read, update, or delete a price record |
| GET, POST | `/api/v1/purchases` | List completed purchase snapshots or record one from a completed list |
| GET | `/api/v1/purchases/{purchase_id}` | Read a completed purchase snapshot |

Purchases are immutable snapshots. Creation requires a completed customer-owned
shopping list with at least one purchased item; snapshot names, quantities,
units, and actual paid amounts are derived from that list. Estimated unit
prices do not become actual purchase prices. Each item may record
`actual_quantity`; when omitted, the purchase snapshot uses the planned
`quantity`. This quantity, the product-name snapshot, and actual paid amount
are copied into the purchase record and are not changed by later catalogue
updates.

Shopping lists are created as `draft` and may transition only from `draft` to
`active`, then from `active` to `completed`. Completed lists and their items
cannot be changed. A purchase can be recorded only from a completed list.
Product deletion returns a conflict while a shopping-list item or price record
references that product.

## Entity and collection structure

All five collections contain `_id` (string UUID for new records),
`customer_id` (string), `created_at`, and `updated_at` (UTC datetimes).
Every repository read, update, and delete is scoped by `customer_id`.

| Collection | Additional fields |
|---|---|
| `categories` | `name`, `status` (`active` or `archived`) |
| `products` | `name`, `category_id`, `default_unit`, `status` |
| `shopping_lists` | `name`, `status` (`draft`, `active`, `completed`), `notes`, embedded `items` |
| `price_records` | optional `product_id`, product-name snapshot, quantity/unit, `price_paise`, `source`, `shop_name`, `recorded_date` |
| `purchases` | source list ID, trip/shop snapshots, purchase date, purchased item snapshots, `total_paid_paise` |

Shopping-list item IDs are strings generated independently from list IDs.
Items preserve optional product/category references and a product-name snapshot,
so expected products do not need a catalogue entry. They hold planned
`quantity`, optional `actual_quantity`, and `estimated_unit_price_paise`
separately from `actual_paid_paise`.

Every monetary API field is a non-negative integer number of paise. A
price-record source is restricted to `shopkeeper_quoted` or
`customer_estimate`; neither is represented as a verified market price.

## Indexes and compatibility

Startup creates only missing, non-unique indexes for customer-scoped category
name/status, product name/category/status, shopping-list status/creation time,
price product/recorded date, and purchase date lookups. It also creates a
unique `(customer_id, source_list_id)` purchase index to prevent concurrent
duplicate snapshots. Existing equivalent indexes are reused; no records or
collections are deleted or rewritten. Existing duplicate purchases, or a
conflicting non-unique index on those same keys, must be resolved before startup
can create the constraint.

Legacy BSON ObjectId values are accepted for `_id` lookup and serialized as
strings. Newly generated primary and embedded item IDs are UUID strings.
Demo frontend IDs (for example `prod_toor`) are not production IDs and are not
silently imported or migrated.
