# NammaList Database Design

**Document status:** Phase 1 MongoDB database design  
**Audit date:** 2026-12-24  
**Database:** `namma_list`  
**Engine:** MongoDB  
**Identity model:** String IDs for new records, with read compatibility for legacy BSON ObjectIds

---

## 1. Design Goals

The NammaList database is designed to:

- isolate every customer-specific record by `customer_id`;
- preserve historical shopping and purchase snapshots;
- use integer paise for every monetary API and database field;
- distinguish estimated prices, personal price records, and actual payments;
- support shopping-list items that are not yet present in the product catalogue;
- remain compatible with existing documents that use MongoDB ObjectIds;
- avoid automatic or destructive startup migrations;
- support reporting through focused indexes and embedded shopping-list items.

MongoDB is intentionally not modeled as a set of SQL tables. The document
structure below reflects the application access patterns, especially the
shopping list and its embedded item list.

---

## 2. Logical Collections

| Collection | Purpose |
|---|---|
| `categories` | Customer-owned product categories |
| `products` | Customer-owned catalogue products |
| `shopping_lists` | Customer-owned shopping plans and embedded list items |
| `price_records` | Personal shopkeeper quotes and customer estimates |
| `purchases` | Immutable completed-purchase snapshots |

The current database does not contain a customer/users collection in Phase 1.
Customer identity is supplied by an authentication layer outside this database
design and stored as `customer_id`.

---

## 3. Common Document Metadata

Every customer-owned top-level document should contain:

| Field | Type | Rule |
|---|---|---|
| `_id` | string or BSON ObjectId | UUID string for new records; legacy ObjectId remains supported |
| `customer_id` | string | Required trusted customer identifier |
| `created_at` | UTC datetime | Set once when the document is created |
| `updated_at` | UTC datetime | Set whenever mutable document fields change |

New IDs are UUID strings. Embedded shopping-list item IDs are independent UUID
strings. Existing ObjectId values are not rewritten during startup.

All customer-specific MongoDB queries must include:

```javascript
{"customer_id": customerId}
```

Updates and deletes must combine that ownership filter with `_id` or nested
item matching.

---

## 4. Categories Collection

### 4.1 Collection

```text
categories
```

### 4.2 Document Schema

```javascript
{
  "_id": "550e8400-e29b-41d4-a716-446655440000",
  "customer_id": "customer-123",
  "name": "Grains & Pulses",
  "status": "active",
  "created_at": ISODate("2026-12-24T00:00:00Z"),
  "updated_at": ISODate("2026-12-24T00:00:00Z")
}
```

### 4.3 Fields

| Field | Type | Required | Validation |
|---|---|---:|---|
| `_id` | string or ObjectId | Yes | Opaque entity ID |
| `customer_id` | string | Yes | 1–128 characters |
| `name` | string | Yes | 1–200 characters; customer duplicate names discouraged |
| `status` | string | Yes | `active` or `archived` |
| `created_at` | datetime | Yes | UTC timestamp |
| `updated_at` | datetime | Yes | UTC timestamp |

### 4.4 Relationships

```text
customer
  └── categories
        └── products.category_id
```

A category may not be deleted while owned customer products reference it.
The supported resolution is reassignment or archival.

### 4.5 Indexes

```javascript
{ "customer_id": 1, "name": 1 }
{ "customer_id": 1, "status": 1 }
```

Optional future unique duplicate prevention:

```javascript
{ "customer_id": 1, "name_normalized": 1 }, { "unique": true }
```

`name_normalized` would need to be populated in a future validation/migration
operation. It must not be added silently over existing unnormalized records.

---

## 5. Products Collection

### 5.1 Collection

```text
products
```

### 5.2 Document Schema

```javascript
{
  "_id": "550e8400-e29b-41d4-a716-446655440001",
  "customer_id": "customer-123",
  "name": "Ponni Rice",
  "category_id": "550e8400-e29b-41d4-a716-446655440000",
  "default_unit": "kg",
  "status": "active",
  "created_at": ISODate("2026-12-24T00:00:00Z"),
  "updated_at": ISODate("2026-12-24T00:00:00Z")
}
```

### 5.3 Fields

| Field | Type | Required | Validation |
|---|---|---:|---|
| `_id` | string or ObjectId | Yes | Opaque entity ID |
| `customer_id` | string | Yes | 1–128 characters |
| `name` | string | Yes | 1–200 characters |
| `category_id` | string or ObjectId string | Yes | Must belong to the same customer |
| `default_unit` | string | Yes | 1–32 characters |
| `status` | string | Yes | `active` or `archived` |
| `created_at` | datetime | Yes | UTC timestamp |
| `updated_at` | datetime | Yes | UTC timestamp |

### 5.4 Relationships

```text
customer
  ├── categories
  └── products
        ├── category_id -> categories._id
        ├── shopping_lists.items[].product_id -> products._id
        └── price_records[].product_id -> products._id
```

References are logical MongoDB references. They are not database-enforced
foreign keys and must be validated during API operations.

Shopping-list items and purchase snapshots retain product names and category
names as snapshots. This prevents historical reports from changing when a
catalogue product or category is renamed.

### 5.5 Indexes

```javascript
{ "customer_id": 1, "name": 1 }
{ "customer_id": 1, "category_id": 1 }
{ "customer_id": 1, "status": 1 }
```

---

## 6. Shopping Lists Collection

### 6.1 Collection

```text
shopping_lists
```

### 6.2 Document Schema

```javascript
{
  "_id": "550e8400-e29b-41d4-a716-446655440010",
  "customer_id": "customer-123",
  "name": "Weekly Groceries",
  "status": "active",
  "notes": "Regular weekend kitchen restock",
  "items": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440011",
      "product_id": "550e8400-e29b-41d4-a716-446655440001",
      "product_name": "Ponni Rice",
      "category_id": "550e8400-e29b-41d4-a716-446655440000",
      "quantity": 10,
      "actual_quantity": null,
      "unit": "kg",
      "estimated_unit_price_paise": 6840,
      "actual_paid_paise": 0,
      "purchased": false
    },
    {
      "id": "550e8400-e29b-41d4-a716-446655440012",
      "product_id": null,
      "product_name": "Village Rice Flour",
      "category_id": null,
      "quantity": 3,
      "unit": "kg",
      "estimated_unit_price_paise": 4250,
      "actual_paid_paise": 0,
      "purchased": false
    }
  ],
  "created_at": ISODate("2026-12-24T00:00:00Z"),
  "updated_at": ISODate("2026-12-24T00:00:00Z")
}
```

### 6.3 Shopping-List Fields

| Field | Type | Required | Validation |
|---|---|---:|---|
| `_id` | string or ObjectId | Yes | Opaque list ID |
| `customer_id` | string | Yes | 1–128 characters |
| `name` | string | Yes | 1–200 characters |
| `status` | string | Yes | `draft`, `active`, or `completed` |
| `notes` | string | Yes | Maximum 2,000 characters |
| `items` | array | Yes | May be empty |
| `created_at` | datetime | Yes | UTC timestamp |
| `updated_at` | datetime | Yes | UTC timestamp |

### 6.4 Shopping-List Item Fields

| Field | Type | Required | Validation |
|---|---|---:|---|
| `id` | string | Yes | Unique within list; UUID string for new items |
| `product_id` | string or null | No | Optional catalogue reference; must belong to customer |
| `product_name` | string | Yes | 1–200 characters; manual or snapshot name |
| `category_id` | string or null | No | Optional category reference |
| `quantity` | number | Yes | Greater than zero |
| `actual_quantity` | number or null | No | Actual quantity bought; defaults to planned quantity in purchase snapshots |
| `unit` | string | Yes | 1–32 characters |
| `estimated_unit_price_paise` | integer | Yes | Greater than or equal to zero |
| `actual_paid_paise` | integer | Yes | Greater than or equal to zero |
| `purchased` | boolean | Yes | Separates planning from actual purchase |

### 6.5 List and Item Invariants

- `items` is embedded because list detail is the primary read unit.
- A list may contain a manual item with `product_id: null`.
- A manual item may later be linked to a product, but no automatic product
  catalogue mutation is required.
- Estimated prices do not change actual paid prices.
- Actual paid prices are editable only when `purchased` is true in the UI.
- A completed shopping list must not silently become a completed purchase.
- Lists are created as `draft` and transition only `draft` → `active` → `completed`.
- Completed lists and their items are locked against further changes.
- Completed-purchase creation requires at least one purchased item.
- A duplicate purchase snapshot must be prevented for the same source list.

### 6.6 Indexes

```javascript
{
  "customer_id": 1,
  "status": 1,
  "created_at": -1
}
```

Optional future nested search:

```javascript
{ "customer_id": 1, "items.product_name": 1 }
```

Embedding is suitable for the current and likely list sizes. If a list can
grow beyond MongoDB document-size and practical update limits, move items to a
separate `shopping_list_items` collection in a future vertical slice.

---

## 7. Price Records Collection

### 7.1 Collection

```text
price_records
```

### 7.2 Document Schema

```javascript
{
  "_id": "550e8400-e29b-41d4-a716-446655440020",
  "customer_id": "customer-123",
  "product_id": "550e8400-e29b-41d4-a716-446655440001",
  "product_name": "Ponni Rice",
  "quantity": 5,
  "unit": "kg",
  "price_paise": 34200,
  "source": "customer_estimate",
  "shop_name": "",
  "recorded_date": "2026-12-21",
  "created_at": ISODate("2026-12-24T00:00:00Z"),
  "updated_at": ISODate("2026-12-24T00:00:00Z")
}
```

### 7.3 Fields

| Field | Type | Required | Validation |
|---|---|---:|---|
| `_id` | string or ObjectId | Yes | Opaque record ID |
| `customer_id` | string | Yes | 1–128 characters |
| `product_id` | string or null | No | Optional customer-owned catalogue reference |
| `product_name` | string | Yes | 1–200 characters |
| `quantity` | number | Yes | Greater than zero |
| `unit` | string | Yes | 1–32 characters |
| `price_paise` | integer | Yes | Greater than or equal to zero |
| `source` | string | Yes | `shopkeeper_quoted` or `customer_estimate` |
| `shop_name` | string | No | Maximum 200 characters |
| `recorded_date` | date string | Yes | ISO `YYYY-MM-DD` |
| `created_at` | datetime | Yes | UTC timestamp |
| `updated_at` | datetime | Yes | UTC timestamp |

### 7.4 Source Semantics

- `shopkeeper_quoted`: a customer-entered shopkeeper quote.
- `customer_estimate`: an estimate entered by the customer.

These values do not mean "verified market price". The API and UI must present
the source accurately and must not calculate or label these records as market
benchmarks.

### 7.5 Indexes

```javascript
{
  "customer_id": 1,
  "product_id": 1,
  "recorded_date": -1
}
```

Optional future indexes:

```javascript
{ "customer_id": 1, "source": 1, "recorded_date": -1 }
{ "customer_id": 1, "shop_name": 1 }
```

---

## 8. Purchases Collection

### 8.1 Collection

```text
purchases
```

### 8.2 Document Schema

```javascript
{
  "_id": "550e8400-e29b-41d4-a716-446655440030",
  "customer_id": "customer-123",
  "source_list_id": "550e8400-e29b-41d4-a716-446655440010",
  "trip_name": "Weekly Groceries",
  "shop_name": "Sri Lakshmi Stores",
  "purchase_date": "2026-12-24",
  "items": [
    {
      "product_id": "550e8400-e29b-41d4-a716-446655440001",
      "product_name": "Ponni Rice",
      "category_name": "Grains & Pulses",
      "quantity": 10,
      "actual_quantity": 9.5,
      "unit": "kg",
      "actual_paid_paise": 67500
    }
  ],
  "total_paid_paise": 67500,
  "created_at": ISODate("2026-12-24T00:00:00Z"),
  "updated_at": ISODate("2026-12-24T00:00:00Z")
}
```

### 8.3 Fields

| Field | Type | Required | Validation |
|---|---|---:|---|
| `_id` | string or ObjectId | Yes | Opaque purchase ID |
| `customer_id` | string | Yes | 1–128 characters |
| `source_list_id` | string | Yes | Completed customer-owned source list |
| `trip_name` | string | Yes | Snapshot of list name |
| `shop_name` | string | No | Maximum 200 characters |
| `purchase_date` | date string | Yes | ISO `YYYY-MM-DD` |
| `items` | array | Yes | At least one purchased item |
| `total_paid_paise` | integer | Yes | Sum of item actual paid amounts |
| `created_at` | datetime | Yes | UTC timestamp |
| `updated_at` | datetime | Yes | UTC timestamp |

### 8.4 Purchase Item Fields

| Field | Type | Required | Validation |
|---|---|---:|---|
| `product_id` | string or null | No | Optional source catalogue reference |
| `product_name` | string | Yes | Historical product-name snapshot |
| `category_name` | string | Yes | Historical category-name snapshot |
| `quantity` | number | Yes | Greater than zero |
| `actual_quantity` | number | Yes for new snapshots | Actual bought quantity, or planned quantity when omitted from the list item |
| `unit` | string | Yes | 1–32 characters |
| `actual_paid_paise` | integer | Yes | Greater than or equal to zero |

### 8.5 Purchase Snapshot Invariants

- Purchases are created only from completed, customer-owned shopping lists.
- Only items with `purchased: true` are included.
- Actual paid amounts must be entered.
- Estimated unit prices are not copied into actual purchase prices.
- Product/category names become immutable historical snapshots.
- Purchase snapshots should not be mutable through normal edit APIs.
- A second purchase for the same source list should be rejected.

Purchase history should remain read-only and can only be deleted through an
explicit administrative or account-data policy, not as ordinary list editing.

### 8.6 Indexes

```javascript
{ "customer_id": 1, "purchase_date": -1 }
{ "customer_id": 1, "source_list_id": 1 }, { "unique": true }
```

The unique source-list index prevents concurrent duplicate snapshots. Existing
duplicate source-list records or a conflicting non-unique index must be resolved
before the application can start with this constraint enabled; startup fails
explicitly rather than silently weakening uniqueness.

---

## 9. Ownership and Query Rules

Every customer-specific query must follow this pattern:

```javascript
{
  "customer_id": trustedCustomerId,
  /* additional filters */
}
```

ObjectId compatibility adds one `_id` candidate set:

```javascript
{
  "customer_id": trustedCustomerId,
  "_id": {
    "$in": ["550e8400-e29b-41d4-a716-446655440000", ObjectId(...)]
  }
}
```

Nested list-item operations must include both:

```javascript
{
  "customer_id": trustedCustomerId,
  "_id": listId,
  "items.id": itemId
}
```

Customer ID must never be:

- supplied by a public request parameter;
- derived from the URL;
- trusted from an unverified header;
- accepted from a demo identity.

It must come from trusted authentication middleware.

---

## 10. Integer-Paise Rules

Database and API monetary fields use non-negative integers:

```text
INR 168.00 = 16800 paise
INR 42.50  = 4250 paise
```

The frontend may format paise for display, but must not store rupees as decimal
floats in MongoDB.

| Field | Unit |
|---|---|
| `estimated_unit_price_paise` | paise per unit |
| `price_paise` | paise for the recorded quantity |
| `actual_paid_paise` | total paise paid for that purchased item |
| `total_paid_paise` | total paise paid for the purchase |

The paise field names and `strict=True` integer validation are intentional.

---

## 11. MongoDB Index Strategy

Startup creates missing lookup indexes and the purchase uniqueness constraint.

| Collection | Index |
|---|---|
| `categories` | customer ID + name |
| `categories` | customer ID + status |
| `products` | customer ID + name |
| `products` | customer ID + category |
| `products` | customer ID + status |
| `shopping_lists` | customer ID + status + created date |
| `price_records` | customer ID + product ID + recorded date |
| `purchases` | customer ID + purchase date |
| `purchases` | unique customer ID + source list ID |

Index creation must:

- use stable names;
- skip equivalent existing indexes;
- not delete existing indexes;
- fail explicitly if duplicate legacy purchase records prevent the unique source-list constraint;
- be rerunnable.

For production, enable index build monitoring and run candidate indexes in
staging before creating them on a large collection.

---

## 12. CRUD and Access Patterns

| Operation | Primary collection | Ownership filter |
|---|---|---|
| Create category | `categories` | trusted `customer_id` |
| Update/archive category | `categories` | customer ID + category ID |
| Delete category | `categories` | customer ID + category ID; guard products |
| Create/update product | `products` | customer ID + category ownership |
| Archive product | `products` | customer ID + product ID |
| Create/update shopping list | `shopping_lists` | customer ID + list ID |
| Add/update/remove list item | `shopping_lists` | customer ID + list ID + item ID |
| Create/update/delete price record | `price_records` | customer ID + record ID |
| Create purchase | `purchases` | customer ID + completed source list |
| Read purchase | `purchases` | customer ID + purchase ID |
| Report monthly/category/frequency | `purchases` | customer ID + date range |
| Compare historical prices | `price_records` | customer ID + product/date |

---

## 13. Reporting Documents

Reports do not require dedicated report collections in the current design.
They should be calculated from customer-owned source documents.

| Report | Source |
|---|---|
| Monthly actual spending | `purchases.items[].actual_paid_paise` |
| Category-wise spending | `purchases.items[].category_name` |
| Product purchase frequency | `purchases.items[].product_name` |
| Historical price comparisons | `price_records.price_paise` |

Server reporting should be date-range filtered before aggregation.

Recommended aggregation filters:

```javascript
{"customer_id": trustedCustomerId, "purchase_date": {"$gte": "from", "$lte": "to"}}
```

Price comparison filtering:

```javascript
{"customer_id": trustedCustomerId, "recorded_date": {"$gte": "from", "$lte": "to"}}
```

Reports must only use demo data when explicitly labelled as demo environment
data. Production reports must not synthesize values.

---

## 14. Legacy Data Compatibility

Legacy records may use:

- BSON ObjectId `_id`;
- ObjectId references;
- demo string IDs;
- missing optional fields;
- camelCase field names;
- rupee decimal fields;
- status strings with inconsistent casing.

Phase 1 does not automatically migrate these records.

For any later migration:

1. inventory documents and field shapes;
2. preserve a verified backup;
3. run a dry report;
4. map customer ownership safely;
5. test in a staging database;
6. require explicit approval;
7. store a migration audit record;
8. provide a rollback or reversible change plan;
9. preserve completed purchase snapshots;
10. do not interpret estimates or quotes as verified market prices.

No demo frontend IDs should be silently imported as production database IDs.

---

## 15. Data Validation Rules

The MongoDB layer should enforce application invariants even if an API is
added later:

- reject unknown API fields;
- reject a negative paise value;
- reject a string where integer paise is required;
- reject quantity less than or equal to zero;
- reject unknown status values;
- reject unknown price source values;
- reject purchase items with no purchased status;
- reject category deletion with in-customer product references;
- reject a purchase for a list without a completed status;
- reject a purchase for a list with no purchased items;
- reject a second purchase for the same source list.

MongoDB JSON Schema validation may be introduced for relevant collections after
legacy shape analysis.

---

## 16. Future Collection Alternatives

The current design is suitable for a single-customer desktop application.
Potential future changes include:

### 16.1 Shopping-List Item Collection

Create `shopping_list_items` if lists routinely exceed document update limits,
need independent pagination, or contain large item history.

Fields:

```text
shopping_list_items:
  _id
  customer_id
  shopping_list_id
  product_id
  product_name
  category_id
  quantity
  unit
  estimated_unit_price_paise
  actual_paid_paise
  purchased
  created_at
  updated_at
```

### 16.2 User Collection

After authentication is introduced:

```text
users:
  _id
  external_identity_id
  email
  display_name
  status
  created_at
  updated_at
```

### 16.3 Audit Collection

For production deletion and ownership-sensitive operations:

```text
audit_events:
  _id
  customer_id
  actor_id
  action
  collection_name
  entity_id
  timestamp
  metadata
```

Audit metadata must not contain credentials or unnecessary personal data.

### 16.4 Household Collection

For future shared shopping, add a household or membership model rather than
changing every customer query ad hoc.

---

## 17. Backup and Recovery

Before production:

- enable MongoDB backups;
- define backup retention;
- test restore to an isolated environment;
- monitor backup success;
- document customer-data recovery procedures;
- protect export and restore credentials;
- verify purchase snapshots after restore;
- never restore an old database over a live database without approval.

---

## 18. Database Design Review Checklist

Before each schema change, verify:

- customer ownership is enforced;
- no customer ID can be supplied by an untrusted request;
- every ID remains string-compatible;
- no existing collection or record is deleted;
- historical snapshots remain stable;
- money fields are integer paise;
- estimates remain distinct from actual prices;
- quote/estimate source is accurate;
- index changes are additive;
- validation is tested;
- migration is explicit and reversible;
- reports remain derived from customer-owned source data;
- no sample/demo data is written to production collections.
