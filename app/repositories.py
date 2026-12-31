from datetime import datetime, timezone
from uuid import uuid4

from bson import ObjectId
from pymongo import ReturnDocument


def new_id() -> str:
    return str(uuid4())


def normalize_mongo_value(value):
    if isinstance(value, ObjectId):
        return str(value)
    if isinstance(value, list):
        return [normalize_mongo_value(item) for item in value]
    if isinstance(value, dict):
        return {key: normalize_mongo_value(item) for key, item in value.items()}
    return value


def to_api_document(document: dict | None) -> dict | None:
    if document is None:
        return None
    result = normalize_mongo_value(document)
    identifier = result.pop("_id", None)
    if identifier is not None:
        result["id"] = identifier
    return result


def id_values(entity_id: str) -> list:
    candidates = [entity_id]
    if ObjectId.is_valid(entity_id):
        candidates.append(ObjectId(entity_id))
    return candidates


def owned_entity_filter(customer_id: str, entity_id: str) -> dict:
    return {
        "customer_id": customer_id,
        "_id": {"$in": id_values(entity_id)},
    }


class EntityRepository:
    def __init__(self, database, collection_name: str) -> None:
        self.collection = database[collection_name]

    async def list(
        self,
        customer_id: str,
        *,
        filters: dict | None = None,
        limit: int = 25,
        offset: int = 0,
        sort_field: str = "created_at",
    ) -> tuple[list[dict], int]:
        customer_filter = {"customer_id": customer_id}
        query = {"$and": [customer_filter, filters]} if filters else customer_filter
        total = await self.collection.count_documents(query)
        cursor = (
            self.collection.find(query)
            .sort(sort_field, -1)
            .skip(offset)
            .limit(limit)
        )
        return [to_api_document(document) async for document in cursor], total

    async def get(self, customer_id: str, entity_id: str) -> dict | None:
        document = await self.collection.find_one(owned_entity_filter(customer_id, entity_id))
        return to_api_document(document)

    async def create(self, customer_id: str, payload: dict) -> dict:
        now = datetime.now(timezone.utc)
        document = {
            **payload,
            "_id": new_id(),
            "customer_id": customer_id,
            "created_at": now,
            "updated_at": now,
        }
        await self.collection.insert_one(document)
        return to_api_document(document)

    async def update(
        self,
        customer_id: str,
        entity_id: str,
        changes: dict,
        *,
        expected_fields: dict | None = None,
    ) -> dict | None:
        changes["updated_at"] = datetime.now(timezone.utc)
        query = owned_entity_filter(customer_id, entity_id)
        if expected_fields:
            query.update(expected_fields)
        document = await self.collection.find_one_and_update(
            query,
            {"$set": changes},
            return_document=ReturnDocument.AFTER,
        )
        return to_api_document(document)

    async def delete(self, customer_id: str, entity_id: str) -> bool:
        result = await self.collection.delete_one(owned_entity_filter(customer_id, entity_id))
        return result.deleted_count == 1

    async def add_item(self, customer_id: str, entity_id: str, item: dict) -> dict | None:
        now = datetime.now(timezone.utc)
        document = await self.collection.find_one_and_update(
            owned_entity_filter(customer_id, entity_id),
            {
                "$push": {"items": item},
                "$set": {"updated_at": now},
            },
            return_document=ReturnDocument.AFTER,
        )
        return to_api_document(document)

    async def update_item(
        self,
        customer_id: str,
        entity_id: str,
        item_id: str,
        changes: dict,
    ) -> dict | None:
        now = datetime.now(timezone.utc)
        set_fields = {f"items.$.{key}": value for key, value in changes.items()}
        set_fields["updated_at"] = now
        query = {
            **owned_entity_filter(customer_id, entity_id),
            "items.id": item_id,
        }
        document = await self.collection.find_one_and_update(
            query,
            {"$set": set_fields},
            return_document=ReturnDocument.AFTER,
        )
        return to_api_document(document)

    async def remove_item(self, customer_id: str, entity_id: str, item_id: str) -> dict | None:
        now = datetime.now(timezone.utc)
        query = {
            **owned_entity_filter(customer_id, entity_id),
            "items.id": item_id,
        }
        document = await self.collection.find_one_and_update(
            query,
            {
                "$pull": {"items": {"id": item_id}},
                "$set": {"updated_at": now},
            },
            return_document=ReturnDocument.AFTER,
        )
        return to_api_document(document)
