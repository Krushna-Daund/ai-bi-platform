import re
import sys
import unicodedata
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Iterable, List, Set, Tuple

from pymongo.errors import PyMongoError

PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.append(str(PROJECT_ROOT))

from backend.database.mongo import get_collection


WHITESPACE_RE = re.compile(r"\s+")
QUOTE_TRANSLATION_TABLE = str.maketrans(
    {
        "“": '"',
        "”": '"',
        "„": '"',
        "‟": '"',
        "‘": "'",
        "’": "'",
        "‚": "'",
        "`": "'",
        "´": "'",
    }
)


def normalize_whitespace(value: str) -> str:
    normalized = unicodedata.normalize("NFKC", value)
    return WHITESPACE_RE.sub(" ", normalized).strip()


def normalize_quote_text(value: str) -> str:
    normalized = normalize_whitespace(value).translate(QUOTE_TRANSLATION_TABLE)

    if len(normalized) >= 2:
        if normalized[0] == normalized[-1] and normalized[0] in {'"', "'"}:
            normalized = normalized[1:-1].strip()

    return normalized


def normalize_author_name(value: str) -> str:
    return normalize_whitespace(value)


def quote_key(quote_text: str) -> str:
    return quote_text.casefold()


def existing_clean_quote_keys(clean_collection: Any) -> Set[str]:
    existing_values: Iterable[str] = clean_collection.distinct("quote_text")
    return {quote_key(normalize_quote_text(value)) for value in existing_values if isinstance(value, str)}


def clean_documents(raw_documents: Iterable[Dict[str, Any]], existing_keys: Set[str]) -> Tuple[int, int, List[Dict[str, Any]]]:
    processed_count = 0
    duplicate_count = 0
    cleaned_documents: List[Dict[str, Any]] = []
    seen_keys = set(existing_keys)

    for raw_doc in raw_documents:
        processed_count += 1

        raw_quote = raw_doc.get("quote", "")
        raw_author = raw_doc.get("author", "")
        raw_source = raw_doc.get("source_url", "")

        quote_text = normalize_quote_text(str(raw_quote))
        author_name = normalize_author_name(str(raw_author))
        source_url = normalize_whitespace(str(raw_source))

        if not quote_text:
            continue

        dedupe_key = quote_key(quote_text)
        if dedupe_key in seen_keys:
            duplicate_count += 1
            continue

        seen_keys.add(dedupe_key)
        cleaned_documents.append(
            {
                "quote_text": quote_text,
                "author_name": author_name,
                "quote_length": len(quote_text),
                "word_count": len(quote_text.split()),
                "source_url": source_url,
                "ingested_at": datetime.now(timezone.utc),
            }
        )

    return processed_count, duplicate_count, cleaned_documents


def run() -> Tuple[int, int, int]:
    try:
        raw_collection = get_collection()
        clean_collection = raw_collection.database["clean_quotes"]

        raw_documents = raw_collection.find({})
        existing_keys = existing_clean_quote_keys(clean_collection)
        processed_count, duplicate_count, cleaned_documents = clean_documents(raw_documents, existing_keys)

        inserted_count = 0
        if cleaned_documents:
            result = clean_collection.insert_many(cleaned_documents)
            inserted_count = len(result.inserted_ids)

        return processed_count, inserted_count, duplicate_count
    except PyMongoError as exc:
        print(f"MongoDB error: {exc}")
        raise


if __name__ == "__main__":
    processed, inserted, duplicates = run()
    print(f"Total raw documents processed: {processed}")
    print(f"Total cleaned records inserted: {inserted}")
    print(f"Total duplicates removed: {duplicates}")
