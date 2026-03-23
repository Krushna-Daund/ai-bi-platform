import os
from pathlib import Path

from dotenv import load_dotenv
from pymongo import MongoClient
from pymongo.collection import Collection

# Load .env from the project root (ai-bi-platform/.env).
load_dotenv(Path(__file__).resolve().parents[2] / ".env")

_collection: Collection | None = None


def get_collection() -> Collection:
    global _collection

    if _collection is not None:
        return _collection

    mongo_uri = os.getenv("MONGO_URI")
    if not mongo_uri:
        raise ValueError("MONGO_URI environment variable is not set.")

    client = MongoClient(mongo_uri)
    database = client["ai_bi_platform"]

    if "raw_scraped_data" not in database.list_collection_names():
        database.create_collection("raw_scraped_data")

    _collection = database["raw_scraped_data"]
    return _collection
