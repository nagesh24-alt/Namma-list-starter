# NammaList — Architecture & Design Decisions (`decisions.md`)

> **Purpose:** Single source of truth for architectural boundaries, data contracts, and non-negotiable conventions. Read this file before modifying any backend or frontend module.

---

## 1. Strictly Layered Architecture

Every feature must follow a one-way chain of responsibility. Each layer has exactly one job and only communicates with its immediate neighbor.
```

Frontend API Adapter  (frontend/js/api.js)
↕
Routes                (app/routes/*.py)
↕
Schemas               (app/schemas.py)
↕
Repositories          (app/repositories.py)
↕
MongoDB               (namma_list)

```
### Layer 1 — Frontend API Adapter (`frontend/js/api.js`)
- **Single responsibility:** Communicate with the FastAPI backend and translate data shapes.
- **Rules:**
  - `frontend/js/api.js` is the **only** frontend file allowed to know about `/api/v1/` URLs, HTTP methods (`GET`, `POST`, `PATCH`, `DELETE`), or `fetch()`.
  - UI modules (`dashboard.js`, `shopping-lists.js`, `catalogue.js`, `categories.js`, `price-history.js`, `purchase-history.js`, `reports.js`) must call `window.NammaListAPI.*` and never call `fetch()` directly.
  - All `snake_case` ↔ `camelCase` conversions happen here:
    - `created_at` (ISO datetime) → `createdDate` (`YYYY-MM-DD`)
    - `status`: `"draft" | "active" | "completed"` ↔ `"Draft" | "Active" | "Completed"`
    - `estimated_unit_price_paise` ↔ `estimatedUnitPaise`
    - `actual_paid_paise` ↔ `actualPaidPaise`
    - `product_name` ↔ `productName`
    - `product_id` ↔ `productId`
    - `category_id` ↔ `categoryId`
  - On API failure (`!response.ok`), throw a readable `Error`. Never silently fall back to demo data or `localStorage`.

### Layer 2 — Routes (`app/routes/*.py`)
- **Single responsibility:** HTTP handling only.
- **Rules:**
  - Parse path/query parameters and validated request bodies.
  - Resolve customer identity via `require_customer_id` (`app/dependencies.py`).
  - Call repository methods—**no raw MongoDB queries** inside route files.
  - Map missing/invalid domain outcomes to explicit HTTP status codes (`404`, `422`, `503`).
  - Return typed Pydantic response envelopes (`DataResponse[T]`, `PageResponse[T]`).
  - All API routers must be mounted in `app/main.py` **above** `app.mount("/ui", ...)`.

### Layer 3 — Schemas (`app/schemas.py`)
- **Single responsibility:** API boundary validation and contract definition.
- **Rules:**
  - Single source of truth for request and response shapes.
  - Enforce `extra="forbid"` and `str_strip_whitespace=True` via `APIModel`.
  - Validate bounds (`gt=0`, `ge=0`, `max_length`), strict integer money (`Paise`), and allowed `Literal` enums at the API boundary so invalid data never reaches MongoDB.
  - `ShoppingListCreate.status` accepts only `"draft"` on `POST`; transitioning to `"active"` or `"completed"` uses `PATCH /api/v1/shopping-lists/{list_id}`.

### Layer 4 — Repositories (`app/repositories.py`)
- **Single responsibility:** Database persistence only.
- **Rules:**
  - All MongoDB access goes through `EntityRepository` (or dedicated repository methods).
  - Every query **must** be scoped by `customer_id` using `owned_entity_filter(customer_id, entity_id)` to prevent cross-customer data leaks.
  - Generate UUID string `_id` values and attach `created_at` / `updated_at` UTC timestamps on create.
  - Normalize MongoDB `_id` → `id` in API documents via `to_api_document()`.
  - For nested shopping-list items (Phase 2+), prefer atomic MongoDB operators (`$push`, positional `$set`, `$pull`) over read-modify-write overwrites.

---

## 2. Core Domain & Security Decisions

| Decision | Rule | Rationale |
|---|---|---|
| **Database name** | Always lowercase `namma_list` (both in `.env` and `app/config.py` default) | Prevents case-sensitivity splits between app and MongoDB Compass. |
| **Money representation** | Integer **paise** (`Paise = Annotated[int, Field(strict=True, ge=0)]`) | Avoids floating-point rounding bugs; format to INR (`₹`) only at UI display time. |
| **Product pricing** | Always manually entered by the customer (`shopkeeper_quoted` or `customer_estimate`) | Shop prices vary by location and time; never hardcode global market prices. |
| **Purchase snapshots** | Copy `product_name`, `category_name`, `quantity`, `unit`, and `actual_paid_paise` into `purchases` | Protects historical receipts from future product/category renames or deletions. |
| **Duplicate purchases** | Unique index on `(customer_id, source_list_id)` in `purchases` | Prevents accidentally recording the same shopping list twice. |
| **Auth boundary (Phases 1–5)** | `require_customer_id()` returns `"demo_customer"` **only** when `APP_ENV == "development"`, and fails closed (`503`) otherwise | Allows real MongoDB persistence during development without exposing unauthenticated routes in production. |

---

## 3. Coding Agent & Workflow Guardrails

1. **Inspect before editing** — Read the exact target files before modifying code.
2. **Minimal diffs** — Never replace the project, duplicate modules, or introduce unrequested frameworks/dependencies.
3. **Preserve working contracts** — Keep `/api/v1/health`, exception handlers, and existing "Demo states" dropdown working.
4. **Vertical slices** — Implement each phase end-to-end: Schema → Repository → Route + Tests → `api.js` → UI wiring.
5. **Verify before committing** — Always run:
   ```powershell
   python -m pytest -q
   python -m compileall -q app tests
   node --check frontend\js\api.js
   node --check frontend\js\shopping-lists.js
   ```

## 4. Phase Status Snapshot

- [x] **Phase 1 — Shopping-list persistence:** CRUD mounted at `/api/v1/shopping-lists`, wired in `api.js` / `shopping-lists.js` / `dashboard.js`, verified in MongoDB `namma_list.shopping_lists` (27/27 tests passing).
- [ ] **Phase 2 — Product & shopping-list item management**
- [ ] **Phase 3 — Purchase workflow & snapshots**
- [ ] **Phase 4 — Purchase history**
- [ ] **Phase 5 — Price history**
- [ ] **Phase 6 — Customer authentication & full isolation** (remove `demo_customer` fallback)
- [ ] **Phase 7 — Final frontend integration & polish**

---

## 5. Privacy, Consumer Protection & Security Controls

These controls apply to every remaining phase and are mandatory for public deployment.

### 5.1 Customer Data Privacy & Consent

- **Consent and notice:** Before account creation, show a plain-language privacy notice describing what is collected (for example, email or phone, shopping lists, manually entered prices, and purchase history), why it is collected (to power the customer's personal passbook), and confirmation that NammaList does not sell customer data.
- **Data minimization:** Collect and retain only fields required for the stated product features. Do not collect Aadhaar numbers, PAN, exact home GPS coordinates, bank details, or UPI identifiers unless a future feature genuinely requires them and receives explicit scope review.
- **Account export:** Provide a simple "Export my data" action that produces CSV or JSON containing the customer's records.
- **Account deletion:** Provide a simple "Delete my account & all records" action. Deletion must actually remove the customer's documents across `shopping_lists`, `products`, `categories`, `price_records`, and `purchases`, subject only to documented and strictly necessary legal-retention rules.
- **Cross-customer isolation:** Every customer-owned query must use `owned_entity_filter(customer_id, entity_id)` or an equivalent repository-level customer scope. Routes must never bypass customer scoping or expose one customer's records through another customer's identifier.
- **Development fallback removal:** The `demo_customer` fallback is permitted only in development. It must be removed before public deployment, and production authentication must fail closed.

### 5.2 Pricing and Consumer-Protection Safeguards

- **User-entered pricing:** The UI must clearly label every price as manually entered by the customer, whether it came from `shopkeeper_quoted` or `customer_estimate`. NammaList must never present these prices as live, verified, official, or market prices.
- **Private price records:** Shop names and prices must remain private to the customer's passbook. They must not be published in shop ratings, overcharging leaderboards, public comparisons, or other broadcasts.
- **Not a tax invoice:** Purchase snapshots must be clearly identified as personal expense notes, not legally valid GST invoices or official shop receipts.
- **Terms and liability:** Include a short "As-Is / No Warranty" notice stating that NammaList is a personal record-keeping tool and that the developer is not liable for missed items, wrong estimates, or offline or device data loss.

### 5.3 Security Controls

- **Authentication boundary:** `require_customer_id()` must return `"demo_customer"` only when `APP_ENV == "development"` and must fail closed with `503` or `401` outside development. Public deployments must require real authentication.
- **Password storage:** Store passwords only with strong slow hashing such as Argon2 or bcrypt. Never store plaintext or reversible password representations.
- **Production transport and sessions:** Require HTTPS in production. Session cookies must use `HttpOnly`, `Secure`, and an appropriate `SameSite` policy; signed bearer tokens must be short-lived and securely handled.
- **Secrets management:** Never commit `.env`, database credentials, signing keys, or other secrets to Git. Keep `.env` in `.gitignore` and maintain `.env.example` with placeholders only.
- **Input and output safety:** Preserve Pydantic `extra="forbid"`, `str_strip_whitespace=True`, `max_length`, strict integer money types, and Literal enums. Escape every user-entered string in the frontend (`productName`, `shopName`, `notes`, and all other text) before rendering HTML.
- **Rate limiting:** Add basic rate limiting to signup and login routes when authentication is implemented.
- **Error hygiene:** Never return raw Python stack traces or MongoDB internal errors to the browser. Return stable public error responses and log sensitive diagnostics only in server-side logging.

### 5.4 Licensing and Brand Hygiene

- **Dependency licensing:** Review licenses for every library and bundled font before commercial distribution. Prefer permissive licenses such as MIT, Apache-2.0, or BSD and preserve required notices.
- **Original assets:** Use original UI, icons, and branding. Do not copy trademarked logos, established grocery-app names, or scraped product images.
- **Third-party terms:** Any future marketplace, tax, map, or notification integration must be reviewed for its terms, data-sharing requirements, and licensing obligations before implementation.

#app protection **
1. Protection from Malicious Users (External Attacks & Abuse)
Eliminate Cross-Customer Access (IDOR): Never accept customer_id from a request body, query parameter, or header supplied by the browser. Always resolve it server-side from a verified session/token inside require_customer_id(), and keep every MongoDB query routed through owned_entity_filter(customer_id, entity_id).

Remove the Dev Fallback Before Exposure: Ensure the demo_customer fallback in app/dependencies.py is strictly gated on APP_ENV == "development" and removed entirely (or blocked at startup via a config check) before running on any public network.

Defend Against Injection & XSS:

Keep Pydantic's extra="forbid", strict types, and max_length limits on every field so oversized payloads or unexpected MongoDB operator dicts ({"$ne": ""}) cannot enter your queries.

Keep escapeHTML() on every user-entered string rendered in the browser (productName, shopName, notes), and avoid building raw innerHTML with unescaped values.

Rate Limiting & Brute-Force Protection (Phase 6): Limit requests per IP/account on login, signup, and write endpoints so attackers cannot brute-force passwords, spam thousands of shopping lists, or exhaust your MongoDB storage.

Lock Down CORS & Security Headers: Only allow your own origin in production CORS settings, serve strictly over HTTPS, and set standard headers (Content-Security-Policy, X-Content-Type-Options: nosniff, X-Frame-Options: DENY).

Hide Internal Details: Never send Python tracebacks, MongoDB error strings, or library versions in HTTP responses—keep returning structured generic error codes like your http_exception_handler in app/main.py already does.

2. Protection from Malicious or Compromised Developers (Supply Chain & Insider Risk)
Branch Protection & Pull Request Reviews: On GitHub, protect your main branch so no one (including compromised credentials or AI agents) can push directly. Require passing automated checks (pytest, compileall, JS syntax checks) before any merge.

Dependency & Lockfile Hygiene:

Pin exact versions of Python packages (e.g., requirements.txt / lockfile) so a hijacked package update cannot silently sneak into your app.

Audit dependencies regularly (e.g., pip-audit or GitHub Dependabot) and avoid installing unnecessary third-party libraries or browser scripts.

Zero Secrets in Git: Keep .env, database URIs with passwords, and future JWT/session signing keys out of GitHub (via .gitignore). Rotate keys immediately if anyone leaves the project or a key is accidentally committed.

Least-Privilege Database Access: In production, give the FastAPI app a dedicated MongoDB user that only has readWrite access to the namma_list database—never an admin/root MongoDB account.

Audit & Automated Gatekeeping: Since you use AI coding agents and plan to scale, run automated review checks (like static analysis, secret scanning, and your contract tests) on every change so accidental regressions or unsafe patterns—such as bypassing owned_entity_filter or adding raw eval/innerHTML—are caught before they reach main.

3. Protection from Misuse of the Software
Prevent Resource Exhaustion: Enforce strict caps per customer (for example, max_length=2000 on notes, le=100 on pagination limit, reasonable caps on items per list, and request body size limits at the web server/proxy).

Prevent Data Corruption & Replay:

Keep your MongoDB unique index on (customer_id, source_list_id) in purchases so duplicate requests (or impatient double-clicks) cannot record the same purchase twice.

Use atomic updates ($push, positional $set, $pull) for Phase 2 nested items so concurrent edits cannot overwrite each other.

Enforce Proper State Transitions: Keep your backend state rules strict—for example, once a shopping list is marked completed and converted into a purchase snapshot, block further destructive edits to the snapshot so financial records remain trustworthy.

Add Minimal Audit Logging: Log security-relevant events (failed logins, account deletions, repeated 401/403/422 spikes, and 503 auth errors) with timestamps—without logging plaintext passwords, tokens, or sensitive user content—so you can spot misuse early.

Quick Practical Checklist for NammaList's Next Phases
Now (Phases 2–5): Keep owned_entity_filter mandatory on every new route, pin dependencies, and add size limits on list items and payloads.

Phase 6 (Auth): Remove demo_customer outside local dev, add slow password hashing (argon2/bcrypt), secure HttpOnly cookies, and rate limiting.

Before any public deploy: Run over HTTPS, lock down MongoDB credentials to namma_list only, enable GitHub branch protection + secret scanning, and add a basic security audit log.


##design decisions**

Design Decisions That Save Hours Later
Never use floats for money: Your choice to store prices in integer paise (estimated_unit_price_paise, actual_paid_paise, price_paise) is textbook best practice. Keep all arithmetic in integer paise in both Python and JavaScript, and only format to ₹ at display time.

Snapshot historical records: When Phase 3 records a completed purchase, copy product_name, category_name, quantity, unit, and actual_paid_paise directly into the purchases document. Never rely on live joins to products or categories—if a user later renames or deletes a product, past receipts stay accurate.

Atomic updates for nested items (Phase 2): When adding/updating/removing items inside a shopping list, use MongoDB atomic operators ($push, $set with positional $, $pull) scoped by customer_id + list _id instead of reading the whole document, modifying in Python, and overwriting it. That prevents race conditions when two quick edits happen back-to-back.

Keep the dev auth fallback explicitly quarantined: Your APP_ENV == "development" fallback to demo_customer is great for moving fast in Phases 1–5, and keeping require_customer_id() fail-closed (503) for non-development means you won't accidentally deploy an unauthenticated API.

**build**

Build a Repeatable Vertical-Slice Workflow
For every remaining phase (2 through 7), build one complete vertical slice instead of writing all backend code first and all frontend code later:

Contract first: Confirm the exact request/response schema in app/schemas.py before writing code.

Backend + test: Add the minimal route + repository method, then immediately write Pytest/HTTPX tests covering the happy path, 404 missing entity, 422 validation failure, and customer_id isolation.

Frontend adapter: Add the matching method(s) to frontend/js/api.js (including snake_case ↔ camelCase mapping).

UI wiring: Connect the UI module with explicit loading, empty, and error states (never silently fall back to demo data on API failure).

Verify & commit: Run the fast verification loop below, test once in the browser + Compass, and commit with a clear message (e.g., feat(items): add shopping list item CRUD persistence).

##
Standardize Your Fast Verification Loop
Before moving from one task to the next, run this single command block in PowerShell so regressions are caught immediately:

PowerShell
python -m pytest -q
python -m compileall -q app tests
node --check frontend\js\api.js
node --check frontend\js\shopping-lists.js


Also keep a small decisions.md file in the repo root recording every non-obvious rule (e.g., "Prices are always manually entered integer paise", "POST /shopping-lists creates as draft only", "Purchase records snapshot item names/prices"). When working with AI coding agents, pointing them to decisions.md prevents them from "helpfully" rewriting your conventions.
