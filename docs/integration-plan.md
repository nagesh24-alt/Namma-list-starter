# NammaList frontend integration plan

## Existing architecture

- FastAPI application in `app/main.py`; its lifespan creates and closes one MongoDB client.
- Existing routes: `/` (API status JSON) and `/api/v1/health` (MongoDB health).
- Pydantic v2 entity schemas, customer-scoped repositories, additive indexes, and customer-data route definitions now exist. No authentication/customer identity provider exists, so the customer-data router is intentionally not mounted.
- The existing FastAPI app already mounts `frontend/` at `/ui/` with `StaticFiles`.
- `frontend/index.html` and its CSS/JavaScript implement a dashboard preview. The supplied reference contains the full six-module demo implementation.
- Existing pytest tests cover the root and health routes plus MongoDB lifecycle behavior.
- The existing frontend already has modular JavaScript for dashboard, navigation, shopping lists, catalogue, categories, price history, purchase history, reports, search, shared rules/UI state, and demo UI states.

## Integration steps

1. Preserve the existing routes, MongoDB configuration/lifecycle, static mount, tests, and unrelated working-tree changes.
2. Use the supplied reference only as the design and interaction source; correct the existing modular frontend where navigation or module behavior diverges.
3. Keep demo records behind `NammaListDemoProvider` and `NammaListDataProvider`. The API contract is documented in `api-contracts.md`, but the frontend remains demo-only; do not write demo data to MongoDB or claim persistence.
4. Preserve paise-based monetary fields and explicit demo labels.
5. Verify `/ui/`, `/ui/css/`, `/ui/js/`, `/`, and `/api/v1/health` behavior.
6. Run the requested backend checks and browser checks for the desktop application.

## Backend dependency

Connecting real customer data requires a trusted authentication layer that supplies `request.state.customer_id`, mounting the existing customer-data router, and replacing the frontend demo provider with an API provider. The route and schema contracts are defined, but the router is not yet exposed and the frontend remains in clearly labelled demo mode.
