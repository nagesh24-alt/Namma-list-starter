# NammaList Software Development Life Cycle

**Document status:** Current-state audit and future delivery plan  
**Audit date:** 2026-12-24  
**Project:** NammaList customer shopping passbook  
**Primary architecture:** Python FastAPI, PyMongo AsyncMongoClient, MongoDB, Pydantic v2, HTML/CSS/Vanilla JavaScript

---

## 1. Executive Summary

NammaList is a desktop-oriented shopping passbook for customers. Its current
purpose is to help a customer:

- plan shopping lists;
- record manually expected products, quantities, units, and estimates;
- maintain a product catalogue and categories;
- retain personal shopkeeper quotes and customer estimates;
- distinguish estimates and quotes from actual completed-purchase spending;
- review purchase history and generate reports from recorded data.

The repository currently contains two delivery states:

1. **Working desktop frontend demo**
   - A modular vanilla JavaScript UI is served by FastAPI.
   - Six functional modules use an isolated in-memory demo provider.
   - Data is not persisted and must remain visibly labelled as demo data.

2. **Phase 1 backend foundation**
   - FastAPI health/status routes and MongoDB lifecycle behavior exist.
   - Pydantic v2 schemas, customer-scoped repositories, string-ID compatibility,
     response conventions, and collection indexes have been added.
   - Customer-data routes exist as a contract but are not mounted because the
     project has no trusted authentication provider.

The immediate product risk is that frontend demo behavior and backend contracts
are not yet connected. A second major risk is the absence of authentication;
customer ID filtering is only safe once identity is assigned by a trusted
authentication layer. A complete application requires authentication, frontend
API integration, live MongoDB validation, deployment automation, observability,
data protection, and release procedures.

---

## 2. Scope

### 2.1 In Scope

- Shopping lists and embedded list items.
- Expected/manual products without mandatory catalogue membership.
- Product catalogue and category management.
- Personal product price records.
- Completed purchase snapshots.
- Monthly, category, product-frequency, and price report data.
- CSV export.
- Customer ownership and data isolation.
- Integer-paise money handling.
- Responsive desktop application behavior.
- FastAPI and MongoDB integration.
- Automated validation and test coverage.

### 2.2 Out of Scope for the Current Implementation

- Live market-price verification.
- AI-generated or fabricated analytics.
- Third-party payment processing.
- Native mobile applications.
- Multi-tenant SaaS administration.
- Email/SMS/push notification delivery.
- Real authentication and authorization.
- Live MongoDB production deployment.
- CI/CD pipelines and infrastructure as code.
- Accessibility certification.
- Data migration of existing MongoDB records.

### 2.3 Future Potential Scope

- OAuth/OIDC or local account authentication.
- Household sharing and role-based permissions.
- Offline/PWA support.
- Barcode or product-name search.
- Shop/location management.
- Receipt image attachments.
- Recurring shopping lists.
- Inventory and low-stock notifications.
- Budget limits and alerts.
- Data backup/restore and account export.
- Multi-currency support.
- Admin and support tooling.

---

## 3. Stakeholders and Responsibilities

| Stakeholder | Responsibility |
|---|---|
| Customer | Plans purchases, edits lists, records actual spending, views history and reports |
| Product owner | Prioritizes modules and confirms business rules |
| Backend engineer | FastAPI APIs, MongoDB, schemas, security, repositories |
| Frontend engineer | Accessible desktop UI and API-provider integration |
| QA engineer | Unit, integration, contract, browser, and regression testing |
| DevOps/release owner | Environments, deployments, backups, monitoring |
| Security reviewer | Authentication, authorization, privacy, secrets, dependency risks |
| Support/operator | Incident response, record recovery, customer assistance |

---

## 4. SDLC Model

NammaList should use an incremental, risk-driven delivery model with small
reversible releases:

1. Foundation and contract stabilization.
2. Authentication and customer ownership.
3. MongoDB CRUD integration.
4. Frontend replacement of demo provider.
5. Security and browser hardening.
6. Operational readiness.
7. Controlled production release.
8. Monitoring and continuous improvement.

Use short iteration cycles. A module is not complete until its requirement,
API contract, UI behavior, test, documentation, migration, security, and
operational status are verified.

---

## 5. Current System Architecture

### 5.1 Runtime

- Python and FastAPI serve HTTP endpoints.
- Uvicorn runs the application.
- PyMongo `AsyncMongoClient` connects to MongoDB.
- Pydantic v2 validates request and response models.
- Static HTML, CSS, and JavaScript are mounted at `/ui/`.
- The frontend uses a browser-local in-memory demo provider.

### 5.2 Existing Entry Routes

| Route | Purpose | Current status |
|---|---|---|
| `/` | Application status JSON | Active |
| `/api/v1/health` | MongoDB health and ping result | Active |
| `/ui/` | Vanilla JavaScript desktop frontend | Active |

### 5.3 Phase 1 Customer API Router

The customer-data router in `app/routes/entities.py` currently defines routes for:

- categories;
- products;
- shopping lists;
- shopping-list items;
- personal price records;
- completed purchases.

It is deliberately unmounted. Mounting it before authentication exists could
allow a caller to supply or guess an arbitrary customer identifier.

### 5.4 Frontend Module Architecture

The frontend is modular and uses separate JavaScript files for:

- application bootstrap;
- navigation;
- dashboard;
- shopping lists;
- product catalogue;
- categories;
- price history;
- purchase history;
- reports;
- global search;
- shared rules and UI state;
- demo state/screen utilities;
- in-memory sample data.

The visual system is preserved through reusable variables, base, layout,
component, module, dashboard, and responsive CSS files.

### 5.5 Data Provider Boundary

`NammaListDemoProvider` and `NammaListDataProvider` isolate demo state from UI
components. The demo provider is suitable for prototype behavior but must not
be used as a production data source.

The production implementation should replace or supplement this provider with
an API data provider that:

- sends authenticated requests;
- maps API errors to UI states;
- supports loading, empty, error, retry, and no-results states;
- preserves optimistic UI updates only where rollback is implemented;
- does not expose demo records as production customer data.

---

## 6. Current Functional Baseline

### 6.1 Dashboard

- Summary cards for lists, active lists, products, and purchases.
- Recent shopping lists.
- Recent price records.
- Quick actions.
- Demo-state controls.
- Global search.
- Sidebar collapse behavior.

### 6.2 Shopping Lists

- Create, edit, duplicate, and delete lists.
- Search and status filtering.
- Sorting and pagination.
- Open/detail view.
- Status management.
- Manual expected-product entry.
- Quantity and unit editing.
- Optional estimated unit price.
- Inline product-name editing.
- Purchased marking.
- Separate estimated and actual totals.
- Completed-purchase snapshots.

### 6.3 Product Catalogue

- Product table and detail view.
- Create/edit/archive/restore operations.
- Search and category/status filtering.
- Duplicate-name validation.
- Unit and category selection.

### 6.4 Categories

- Create and rename categories.
- Archive/restore categories.
- Search and status filtering.
- Product-count display.
- Category deletion guard with reassignment support.

### 6.5 Price History

- Add/edit/delete personal price records.
- Product, source, and date filtering.
- Integer-paise display and storage.
- Shopkeeper quote/customer estimate labels.
- Historical minimum, maximum, average, and latest comparison.

### 6.6 Purchase History

- Completed purchase snapshots only.
- Date and product/trip/shop search.
- Purchase detail view.
- Reuse a prior purchase as a draft shopping list.

### 6.7 Reports

- Monthly actual spending.
- Category-wise spending.
- Product purchase frequency.
- Historical price comparisons.
- Date-range filtering.
- CSV export.

---

## 7. Requirements Baseline

### 7.1 Functional Requirements

| ID | Requirement |
|---|---|
| FR-01 | A customer may create, update, duplicate, and delete shopping lists |
| FR-02 | A list item may reference a catalogue product or contain a manual expected product name |
| FR-03 | A list item stores quantity, unit, and estimated unit price |
| FR-04 | Purchased items store actual paid paise separately from estimates |
| FR-05 | A purchase snapshot is created only from completed, purchased items |
| FR-06 | Categories and products support active/archived states |
| FR-07 | Category deletion does not strand products without reassignment |
| FR-08 | Price records distinguish `shopkeeper_quoted` from `customer_estimate` |
| FR-09 | Reports use only recorded completed purchases and personal price records |
| FR-10 | CSV export reflects the active report and date range |
| FR-11 | Search, filtering, sorting, pagination, and loading/empty/error states exist |
| FR-12 | Every customer-specific operation is customer-scoped |

### 7.2 Non-Functional Requirements

| ID | Requirement |
|---|---|
| NFR-01 | Monetary values are represented as integer paise |
| NFR-02 | API property names are snake_case and response envelopes are consistent |
| NFR-03 | New entity IDs are opaque strings and not customer content |
| NFR-04 | Existing ObjectId data remains readable without silent migration |
| NFR-05 | Browser interactions work without framework dependencies |
| NFR-06 | API validation returns machine-readable error envelopes |
| NFR-07 | Customer data requires trusted authentication |
| NFR-08 | MongoDB startup indexes are additive and non-destructive |
| NFR-09 | Tests cover validation, ownership, ID handling, and API contracts |
| NFR-10 | Desktop UI remains usable across target responsive widths |

---

## 8. Data and API Contract

### 8.1 ID Strategy

- New MongoDB `_id` values use UUID strings.
- Embedded shopping-list item IDs use independent UUID strings.
- Legacy MongoDB BSON ObjectId values remain supported.
- API output serializes ObjectId values as lowercase hexadecimal strings.
- API lookups include a string and, when valid, BSON ObjectId candidate.
- Demo IDs are not production identifiers and are not imported or migrated.

### 8.2 Money Strategy

| Field | Meaning |
|---|---|
| `estimated_unit_price_paise` | Customer estimate for one unit in a shopping list |
| `price_paise` | Personal quote or estimate in a price-history record |
| `actual_paid_paise` | Recorded amount actually paid for a purchased shopping-list item |
| `total_paid_paise` | Total actual paid paise in a completed purchase snapshot |

`Rupees` may only be used at presentation boundaries. Price-source values must
not imply market verification.

### 8.3 MongoDB Collections

| Collection | Records |
|---|---|
| `categories` | Customer category name and active/archived status |
| `products` | Customer catalogue product, category, default unit, status |
| `shopping_lists` | List metadata and embedded list items |
| `price_records` | Personal quote or estimate snapshots |
| `purchases` | Immutable completed-purchase snapshots |

Common fields are `customer_id`, `created_at`, and `updated_at`. Ownership
must be included in every customer-specific query.

### 8.4 Response Envelope

Single-resource success:

```json
{"data": {"id": "opaque-string"}}
```

Collection success:

```json
{"data": [], "pagination": {"limit": 25, "offset": 0, "total": 0}}
```

Error:

```json
{"error": {"code": "error_code", "message": "Human-readable message"}}
```

Pydantic validation errors include structured details.

### 8.5 API Contract Documentation

Detailed routes and collection structures are documented in
[api-contracts.md](./api-contracts.md).
The full MongoDB entity schemas, indexes, relationships, ownership rules,
legacy compatibility, and future collection alternatives are documented in
[DATABASE_DESIGN.md](./DATABASE_DESIGN.md).

---

## 9. Security and Privacy Life Cycle

### 9.1 Authentication

Required before production route exposure:

- a trusted identity provider;
- secure session or bearer-token validation;
- identity middleware that sets `request.state.customer_id`;
- no client-controlled customer identity in production.

The current `require_customer_id` dependency fails closed. It is not
authentication by itself.

### 9.2 Authorization

The baseline ownership rule is:

```text
customer_id database filter AND trusted identity AND entity ownership
```

For every read, update, delete, and nested-item operation, ensure:

1. the customer ID comes from trusted authentication;
2. the entity query includes `customer_id`;
3. nested products/categories belong to the same customer;
4. purchase history is not editable;
5. category deletion cannot strand products.

### 9.3 Privacy

- Minimize personal fields.
- Do not log tokens, raw credentials, or sensitive customer values.
- Use HTTPS in deployed environments.
- Provide customer data export/deletion workflows when public functionality is
  introduced.
- Restrict MongoDB network access.
- Use separate development, test, staging, and production databases.

### 9.4 Security Testing

Add testing for:

- cross-customer reads;
- cross-customer updates;
- cross-customer deletes;
- nested item ownership;
- invalid ObjectId/ID input;
- missing authentication;
- invalid/expired tokens;
- mass-assignment prevention;
- Pydantic extra-field rejection;
- injection-resistant MongoDB filters;
- CSV formula injection;
- rate limiting;
- CORS and static-host policy.

---

## 10. Development Life Cycle

### 10.1 Planning

- Turn a feature into linked user stories and acceptance criteria.
- Identify customer, product, security, performance, and migration impacts.
- Decide whether a change is demo-only or production-contract-bound.

### 10.2 Design

- Update Pydantic schemas.
- Update MongoDB collection/index design.
- Update API route and response conventions.
- Update frontend state and provider contracts.
- Add sequence/ownership notes for nested operations.
- Preserve historical snapshots.

### 10.3 Implementation

- Use one module or vertical slice at a time.
- Keep UI rendering separate from data access and business rules.
- Add no demo-only data to production endpoints.
- Keep existing routes and static assets stable.
- Do not silently migrate existing MongoDB documents.
- Add only necessary dependencies.

### 10.4 Code Review

Review for:

- customer ownership leaks;
- ID and ObjectId compatibility;
- monetary field mistakes;
- validation gaps;
- destructive operations;
- frontend non-functional controls;
- changes to existing API contracts;
- test coverage;
- docs and migration impact.

### 10.5 Verification

Run the smallest relevant test first, then the complete suite. Every delivered
module should include:

- unit tests;
- API contract tests;
- browser interaction tests;
- responsive checks;
- console-error checks;
- Python compile checks;
- code review or peer review.

### 10.6 Release

- Package dependencies explicitly.
- Run environment configuration checks.
- Verify database connectivity and index behavior.
- Deploy frontend and backend atomically or in a verified compatible sequence.
- Smoke test health and critical workflows.
- Retain rollback procedure.
- Never silently change existing data.

### 10.7 Maintenance

- Review MongoDB and application logs.
- Track exceptions and slow operations.
- Handle dependency and security updates.
- Record incidents and corrective actions.
- Revisit tests after schema or contract changes.

---

## 11. Testing Strategy

### 11.1 Current Automated Coverage

The suite currently covers:

- root endpoint;
- frontend assets and static entrypoint;
- MongoDB health success and failure;
- MongoDB lifespan startup/close;
- Pydantic validation;
- UUID string ID generation;
- legacy ObjectId serialization;
- API response envelopes;
- customer ownership;
- purchased-item/purchase semantics;
- category deletion protection;
- fail-closed identity behavior;
- additive index setup using mocks.

Tests use an in-memory mock database; they do not connect to or mutate the
configured production database.

### 11.2 Additional Required Testing

| Layer | Required coverage |
|---|---|
| Unit | schemas, formatting, totals, ID helpers, report calculations |
| Repository | string/ObjectId IDs, customer filters, all CRUD operations |
| API integration | HTTP status, envelopes, validation, auth, cross-customer denial |
| Frontend unit | filters, sorting, pagination, provider contract, CSV generation |
| Browser | all six modules, dialogs, keyboard navigation, responsive widths |
| Migration compatibility | legacy documents, missing optional fields, mixed ID styles |
| Security | ownership, injection, mass assignment, auth/session handling |
| Performance | collection size, pagination, list/detail response latency |
| Resilience | MongoDB unavailable, timeout, partial failure, retry |

### 11.3 Browser Quality Gates

- No JavaScript console errors.
- No duplicate or non-functional controls.
- Keyboard focus is visible.
- Dialogs support Escape/cancel and submit.
- Confirmations appear before destructive actions.
- Loading, empty, error, and no-results states are truthful.
- Data is never presented as persisted when it is demo-only.

---

## 12. Delivery and Environment Plan

### 12.1 Environments

| Environment | Purpose | MongoDB | Frontend data |
|---|---|---|---|
| Local | Development and browser checks | Mock or local MongoDB | Demo or local API |
| Test | Automated unit/integration | Disposable/mock | Mock API provider |
| Staging | Pre-release integration | Isolated staging database | Authenticated API |
| Production | Customer use | Dedicated production database | Authenticated API |

### 12.2 Configuration

Maintain configuration through environment variables or secret/config services.
Current settings include application name/environment and MongoDB URI/database.

Do not place credentials in source control or browser code.

### 12.3 Build and Run

Backend:

```powershell
.venv\Scripts\Activate.ps1
python -m pip install -r requirements-dev.txt
uvicorn app.main:app --reload
```

Tests:

```powershell
pytest
python -m compileall -q app tests
```

Frontend preview:

```powershell
cd frontend
python -m http.server 4173 --bind 127.0.0.1
```

### 12.4 CI/CD Potential

The target pipeline should:

1. install pinned dependencies;
2. run Pylance/static diagnostics if available;
3. run Python compile checks;
4. run unit/API tests;
5. run browser tests;
6. inspect dependency/security advisories;
7. build a deployable backend artifact;
8. deploy to staging;
9. run smoke tests;
10. require approval;
11. deploy production;
12. verify health and rollback automatically on failure.

---

## 13. Potential Feature Roadmap

### Phase 2 — Authentication and Ownership

- Add trusted account/OIDC identity.
- Require authentication on customer routes.
- Mount the existing customer-data router.
- Add customer/user collection.
- Add authorization and session tests.

**Exit criteria:**
- No route accepts an untrusted customer ID.
- Cross-customer tests pass.
- A real signed-in customer can use `/api/v1/*`.

### Phase 3 — MongoDB Vertical Slices

- Categories first.
- Products second.
- Shopping lists and embedded items.
- Price records.
- Purchase snapshots.
- Replace one frontend module at a time.

**Exit criteria:**
- Demo and real-provider behavior are compatible.
- CRUD survives refresh.
- Existing demo behavior remains intact.
- MongoDB is used without migration of legacy records.

### Phase 4 — Frontend Integration

- Replace `NammaListDemoProvider` with an API provider.
- Keep explicit demo-only state only for optional demos.
- Map API loading/error states.
- Synchronize route IDs and field names.
- Remove false persistence messaging.

**Exit criteria:**
- Browser workflows work against MongoDB.
- Refresh does not lose completed operations.
- Every success/error state matches server behavior.

### Phase 5 — Historical Integrity and Reconciliation

- Validate purchase snapshot immutability.
- Prevent modifications that invalidate completed purchases.
- Add duplicate-purchase protection.
- Preserve price and category names in historical snapshots.
- Add optional explicit migration/reconciliation tools.

### Phase 6 — Production Hardening

- Logging and request correlation.
- Metrics and alerts.
- Health/readiness separation.
- MongoDB backup and restore.
- Secret management.
- Dependency and container scanning.
- Rate limits and CSP/CORS.
- Data retention and deletion.

### Phase 7 — Product Expansion

- Household sharing.
- Notifications.
- Offline support.
- Receipt scanning.
- Recurring lists.
- Enhanced reports.
- Accessibility certification.

---

## 14. Migration and Backward Compatibility

No automatic migration is part of the current implementation.

Before migration:

- inventory collections and field shapes;
- identify ObjectId versus string IDs;
- identify customer ownership fields and records missing ownership;
- preserve a backup;
- run a dry report;
- test in staging;
- require explicit approval;
- provide a rollback or reversible script;
- never overwrite historical snapshots.

Potential legacy normalizations must be separate, documented operations:

- add UUID IDs to eligible documents;
- normalize customer ownership;
- add missing timestamps;
- normalize product/category list references;
- convert Rupee fields only to paise if source precision is reliable;
- map unknown price sources to a non-verified or unrecorded state.

Do not infer verified market prices from estimates or shopkeeper quotes.

---

## 15. Release Quality Gates

No release should proceed unless:

- authentication and ownership are verified;
- customer-scoped API tests pass;
- full pytest suite passes;
- Python compile checks pass;
- frontend browser workflows pass;
- desktop/responsive layouts are checked;
- console and network errors are reviewed;
- destructive confirmation behavior is verified;
- CSV output is accurate and formula-safe;
- demo records are not presented as persisted;
- MongoDB index and health checks pass;
- rollback and backup procedures exist.

---

## 16. Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Missing authentication | Cross-customer data exposure | Keep routes unmounted; implement trusted identity first |
| Mixed ID formats | Broken links and lookups | String-first API IDs with explicit ObjectId compatibility |
| Silent migration | Existing data loss or incorrect records | Inventory/dry-run/backup/approval; no startup migration |
| Money-unit confusion | Incorrect totals and reports | Integer-paise-only API fields and presentation conversion |
| Estimates treated as verified | Misleading customer decisions | Explicit source labels and warning text |
| Demo/persistence confusion | False product behavior | Demo banner and provider isolation |
| Purchase snapshot mutation | Historical reporting corruption | Immutable snapshot rules and no purchase edit API |
| Large embedded lists | MongoDB/document and latency issues | Pagination/limits and future list-item subcollections if needed |
| Uncontrolled customer ID | Authorization bypass | Remove client identity from production requests |
| Dependency drift | Unstable builds | Pinned dependencies and periodic upgrades |
| Unreviewed frontend actions | Accidental destructive operations | Confirmations and keyboard-safe dialogs |

---

## 17. Observability and Operations

Before production, add:

- structured application logs;
- request/operation correlation IDs;
- health and readiness endpoints;
- MongoDB connection metrics;
- slow-query logging;
- error/exception metrics;
- audit events for delete and purchase operations;
- backup schedules and restore drills;
- alert thresholds for health failures and elevated 5xx responses;
- retention and access review policy.

Do not log secrets or unnecessary personal fields.

---

## 18. Definition of Done

A story or module is done only when it has:

- documented user behavior and acceptance criteria;
- Pydantic/API validation where applicable;
- customer ownership enforcement;
- frontend loading/empty/error behavior;
- keyboard and responsive validation;
- unit/integration/browser tests;
- no browser console errors;
- API and data documentation updates;
- security review where needed;
- migration impact reviewed;
- no committed secrets or demo data in production paths.

---

## 19. Current Phase Status

| Workstream | Status | Next action |
|---|---|---|
| Frontend modules | Implemented as local demo | Add API provider integration |
| FastAPI foundation | Implemented | Add authentication and mount router |
| MongoDB lifecycle | Implemented | Validate against real MongoDB |
| Pydantic API schemas | Implemented | Add authentication-integrated route tests |
| Customer ownership | Repository-level foundation | Supply trusted customer identity |
| ID compatibility | Implemented | Add legacy-document migration plan |
| MongoDB indexes | Implemented as startup setup | Validate on a live database |
| Purchase snapshots | Contract-level foundation | Integrate frontend/API vertical slice |
| Report calculations | Implemented in demo frontend | Validate against API-recorded data |
| CI/CD | Not implemented | Create pipeline and environment gates |
| Production monitoring | Not implemented | Add logs, metrics, alerts, backups |

---

## 20. First Recommended Implementation Sequence

1. Add authentication and trusted customer identity.
2. Mount and test a single vertical slice, preferably categories.
3. Add the API provider and convert the Categories frontend.
4. Repeat for products.
5. Integrate shopping lists and expected/manual products.
6. Integrate shopping-list items and purchase snapshots.
7. Integrate price records.
8. Integrate purchase history.
9. Integrate reports and server-backed CSV export.
10. Run security/ownership review.
11. Add live MongoDB staging and backup verification.
12. Establish CI/CD and production monitoring.
13. Release incrementally.

This sequence preserves existing frontend behavior while replacing demo data one
module at a time and avoids a large, unverified rewrite.
