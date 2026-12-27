from typing import Optional

import pytest

import app.main as main_module


class MockAdmin:
    def __init__(self, ping_error: Optional[Exception] = None) -> None:
        self.ping_error = ping_error
        self.ping_calls = 0

    async def command(self, command: str) -> dict:
        if command != "ping":
            raise ValueError(f"Unexpected MongoDB command: {command}")

        self.ping_calls += 1
        if self.ping_error is not None:
            raise self.ping_error
        return {"ok": 1}


class MockIndexCollection:
    def __init__(self) -> None:
        self.created_indexes = []

    async def list_indexes(self):
        indexes = [
            {"key": dict(keys), **options}
            for keys, _, options in self.created_indexes
        ]
        return MockAsyncCursor(indexes)

    async def create_index(self, keys, name: str, **options) -> str:
        self.created_indexes.append((keys, name, options))
        return name


class MockAsyncCursor:
    def __init__(self, documents: list[dict]) -> None:
        self.documents = documents

    def __aiter__(self):
        async def iterate():
            for document in self.documents:
                yield document

        return iterate()


class MockDatabase(dict):
    def __init__(self, database_name: str) -> None:
        super().__init__(name=database_name)
        self.collections = {}

    def __getitem__(self, key: str):
        if key == "name":
            return super().__getitem__(key)
        if key not in self.collections:
            self.collections[key] = MockIndexCollection()
        return self.collections[key]


class MockMongoClient:
    def __init__(self, ping_error: Optional[Exception] = None) -> None:
        self.admin = MockAdmin(ping_error)
        self.close_calls = 0
        self.database_requests = []
        self.databases = {}

    def __getitem__(self, database_name: str) -> MockDatabase:
        self.database_requests.append(database_name)
        if database_name not in self.databases:
            self.databases[database_name] = MockDatabase(database_name)
        return self.databases[database_name]

    async def close(self) -> None:
        self.close_calls += 1


@pytest.fixture
def mock_mongo_client(monkeypatch):
    client = MockMongoClient()

    monkeypatch.setattr(main_module, "create_mongo_client", lambda: client)

    return client


@pytest.fixture
def app():
    return main_module.app
