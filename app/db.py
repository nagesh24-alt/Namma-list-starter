
from pymongo import AsyncMongoClient
from pymongo import ASCENDING, DESCENDING

from app.config import settings


COLLECTION_INDEXES = {
    "categories": [
        ([("customer_id", ASCENDING), ("name", ASCENDING)], "customer_name"),
        ([("customer_id", ASCENDING), ("status", ASCENDING)], "customer_status"),
    ],
    "products": [
        ([("customer_id", ASCENDING), ("name", ASCENDING)], "customer_name"),
        ([("customer_id", ASCENDING), ("category_id", ASCENDING)], "customer_category"),
        ([("customer_id", ASCENDING), ("status", ASCENDING)], "customer_status"),
    ],
    "shopping_lists": [
        ([("customer_id", ASCENDING), ("status", ASCENDING), ("created_at", DESCENDING)], "customer_status_created"),
    ],
    "price_records": [
        ([("customer_id", ASCENDING), ("product_id", ASCENDING), ("recorded_date", DESCENDING)], "customer_product_recorded"),
    ],
    "purchases": [
        ([("customer_id", ASCENDING), ("purchase_date", DESCENDING)], "customer_purchase_date"),
    ],
}

COLLECTION_UNIQUE_INDEXES = {
    "users": [
        ([ ("username_lower", ASCENDING) ], "username_lower_unique"),
    ],
    "sessions": [
        ([ ("token_hash", ASCENDING) ], "token_hash_unique"),
    ],
    "purchases": [
        ([("customer_id", ASCENDING), ("source_list_id", ASCENDING)], "customer_source_list"),
    ],
}


def create_mongo_client() -> AsyncMongoClient:
    return AsyncMongoClient(
        settings.MONGODB_URI,
        serverSelectionTimeoutMS=3000,
    )


async def _existing_indexes(collection) -> dict:
    cursor = await collection.list_indexes()
    return {
        tuple(index["key"].items()): index
        async for index in cursor
    }


async def create_indexes(database) -> None:
    for collection_name, index_specs in COLLECTION_INDEXES.items():
        collection = database[collection_name]
        existing_indexes = await _existing_indexes(collection)
        for keys, suffix in index_specs:
            if tuple(keys) in existing_indexes:
                continue
            await collection.create_index(
                keys,
                name=f"{collection_name}_{suffix}",
            )

    for collection_name, index_specs in COLLECTION_UNIQUE_INDEXES.items():
        collection = database[collection_name]
        existing_indexes = await _existing_indexes(collection)
        for keys, suffix in index_specs:
            existing = existing_indexes.get(tuple(keys))
            if existing is not None:
                if (
                    not existing.get("unique", False)
                    or existing.get("sparse", False)
                    or existing.get("partialFilterExpression")
                ):
                    raise RuntimeError(
                        f"Cannot enforce unique index {collection_name}_{suffix}: "
                        "an equivalent index has options that do not guarantee "
                        "uniqueness for every purchase."
                    )
                continue
            await collection.create_index(
                keys,
                name=f"{collection_name}_{suffix}",
                unique=True,
            )
