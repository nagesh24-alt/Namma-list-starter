import asyncio

from httpx import ASGITransport, AsyncClient
from pymongo.errors import PyMongoError

import app.main as main_module
from tests.conftest import MockMongoClient


def run_async(coroutine):
    return asyncio.run(coroutine)


def test_root_endpoint(app):
    async def request():
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            return await client.get("/")

    response = run_async(request())

    assert response.status_code == 200
    assert response.json() == {
        "application": "NammaList",
        "environment": "development",
        "message": "NammaList API is running",
    }


def test_frontend_entrypoint_and_assets_are_served_under_ui(app):
    async def request():
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            return (
                await client.get("/ui/"),
                await client.get("/ui/js/shopping-lists.js"),
            )

    page, asset = run_async(request())

    assert page.status_code == 200
    assert "NammaList - Shopping Passbook" in page.text
    assert 'src="js/reports.js"' in page.text
    assert asset.status_code == 200
    assert "window.NammaListShoppingLists" in asset.text


def test_health_endpoint_when_mongodb_is_available(app, mock_mongo_client):
    app.state.mongo_client = mock_mongo_client

    async def request():
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            return await client.get("/api/v1/health")

    response = run_async(request())

    assert response.status_code == 200
    assert response.json() == {
        "status": "healthy",
        "database": "connected",
    }
    assert mock_mongo_client.admin.ping_calls == 1


def test_health_endpoint_when_mongodb_is_unavailable(app):
    client = MockMongoClient(ping_error=PyMongoError("MongoDB unavailable"))
    app.state.mongo_client = client

    async def request():
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            return await client.get("/api/v1/health")

    response = run_async(request())

    assert response.status_code == 503
    assert response.json() == {
        "status": "unhealthy",
        "database": "unavailable",
    }
    assert client.admin.ping_calls == 1


def test_mongodb_lifecycle_starts_database_and_closes_client(monkeypatch):
    client = MockMongoClient()
    app = main_module.app
    monkeypatch.setattr(main_module, "create_mongo_client", lambda: client)

    async def exercise_lifespan():
        async with main_module.lifespan(app):
            assert app.state.mongo_client is client
            assert app.state.database == {"name": "namma_list"}
            assert client.admin.ping_calls == 1
            assert client.database_requests == ["namma_list"]

    run_async(exercise_lifespan())

    assert client.close_calls == 1


def test_mongodb_lifecycle_closes_client_when_context_exits_with_error(monkeypatch):
    client = MockMongoClient()
    app = main_module.app
    monkeypatch.setattr(main_module, "create_mongo_client", lambda: client)

    async def exercise_lifespan():
        try:
            async with main_module.lifespan(app):
                raise RuntimeError("simulate application error")
        except RuntimeError:
            pass

    run_async(exercise_lifespan())

    assert client.close_calls == 1


def test_mongodb_lifecycle_closes_client_when_startup_ping_fails(monkeypatch):
    client = MockMongoClient(ping_error=PyMongoError("MongoDB unavailable"))
    app = main_module.app
    monkeypatch.setattr(main_module, "create_mongo_client", lambda: client)

    async def exercise_lifespan():
        try:
            async with main_module.lifespan(app):
                pass
        except PyMongoError:
            pass

    run_async(exercise_lifespan())

    assert client.admin.ping_calls == 1
    assert client.close_calls == 1
