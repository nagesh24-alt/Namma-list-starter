# NammaList

NammaList is a multilingual shopping passbook for keeping grocery lists,
personal price notes, and completed purchase records together. The interface is
vanilla HTML, CSS, and JavaScript; FastAPI and MongoDB persist account-owned
records.

## Screenshots

| Account gate | Dashboard and language selector | Live reports |
| --- | --- | --- |
| ![NammaList split-canvas account gate](docs/screenshots/auth-gate.png) | ![Dashboard with the language menu open](docs/screenshots/dashboard-language-menu.png) | ![Reports with live purchase metrics](docs/screenshots/reports.png) |

## Architecture

```mermaid
flowchart LR
  UI[Vanilla JS interface] --> API[api.js]
  API --> Routes[FastAPI Routes]
  Routes --> Schemas[Pydantic Schemas]
  Routes --> Repos[MongoDB repositories]
  Repos --> DB[(MongoDB)]
```

The browser sends same-origin requests through `frontend/js/api.js`. Route
handlers validate payloads with Pydantic and use customer-scoped repositories
for MongoDB reads and writes. Passwords are stored as salted scrypt hashes;
session cookies are HTTP-only and session tokens are stored as hashes.

## Run locally

Prerequisites: Python 3.11+ and a MongoDB server listening at
`mongodb://127.0.0.1:27017`.

Run these three PowerShell commands from the project root:

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

Open the app at <http://127.0.0.1:8000/ui/>. The API health endpoint is
<http://127.0.0.1:8000/api/v1/health> and the interactive API docs are at
<http://127.0.0.1:8000/docs>.

## Product notes

- Registration, sign-in, password changes, preferred language, account deletion,
  and JSON/CSV data export are available from the account settings.
- Shopping lists, products, categories, personal price records, and completed
  purchases are stored per account. Prices are integer paise in the API and
  displayed as INR in the browser.
- Customer data routes require a valid session cookie in development and
  production. The `demo_customer` fallback is limited to `APP_ENV=test`.
- `frontend/js/sample-data.js` was removed. No sample provider is loaded by the
  live app; screenshots use an isolated, short-lived account created for capture.

## Test and check

```powershell
python -m pytest -q
python -m compileall -q app tests
```
