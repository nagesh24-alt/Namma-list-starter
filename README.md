# NammaList

NammaList is a FastAPI and MongoDB backend for a customer-managed everyday
shopping passbook.

## Local setup

Create a virtual environment and install dependencies:

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r requirements-dev.txt
```

Create a local environment file at `.env` or `app/.env` if you need to override
the defaults:

```dotenv
APP_NAME=NammaList
APP_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017
MONGODB_DATABASE=namma_list
```

Start the API locally:

```powershell
uvicorn app.main:app --reload
```

Open:

- http://127.0.0.1:8000/
- http://127.0.0.1:8000/api/v1/health

Shopping-list CRUD is available at `/api/v1/shopping-lists`. In development,
requests without an authenticated customer identity use the `demo_customer`
account; non-development environments require trusted authentication. The other
customer-data contracts and MongoDB collection layout are documented in
[docs/api-contracts.md](docs/api-contracts.md).

The detailed MongoDB entity, index, ownership, snapshot, and migration design
is documented in [docs/DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md).

## Testing

Unit tests use an in-memory mock MongoDB client. They do not connect to or mutate
the configured NammaList database.

Run the complete test suite:

```powershell
pytest
```

Run Python syntax checks:

```powershell
python -m compileall -q app tests
```

## Frontend preview

The vanilla HTML, CSS, and JavaScript dashboard is in `frontend/`. Open
http://127.0.0.1:8000/ui/ while the API is running to use the frontend. Shopping
list operations use the API and persist to MongoDB; the other modules continue
to use local sample data.

To preview the static demo without the API:

```powershell
cd frontend
python -m http.server 4173 --bind 127.0.0.1
```

Then open http://127.0.0.1:4173/. API-backed shopping-list operations require
the FastAPI server. Use the `Demo states` control to inspect the dashboard,
collapsed sidebar, empty, loading, error, and no-results states.