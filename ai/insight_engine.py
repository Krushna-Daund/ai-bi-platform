import os
import sys
from pathlib import Path
from typing import Any, Dict, List, Tuple

from pymongo.errors import PyMongoError

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.append(str(PROJECT_ROOT))

from backend.database.mongo import get_collection

try:
    import chromadb
except ModuleNotFoundError:
    chromadb = None

try:
    from openai import OpenAI
except ModuleNotFoundError:
    OpenAI = None


GOLD_COLLECTION_NAME = "quotes_by_author"
CHROMA_COLLECTION_NAME = "quotes_by_author_insights"
CHROMA_DIR = PROJECT_ROOT / "ai" / "chroma_db"
EMBEDDING_MODEL = os.getenv("OPENAI_EMBEDDING_MODEL", "text-embedding-3-small")
CHAT_MODEL = os.getenv("OPENAI_CHAT_MODEL", "gpt-4o-mini")
TOP_K = int(os.getenv("INSIGHTS_TOP_K", "3"))
BATCH_SIZE = 64


def _ensure_dependencies() -> None:
    missing_packages: List[str] = []
    if chromadb is None:
        missing_packages.append("chromadb")
    if OpenAI is None:
        missing_packages.append("openai")

    if missing_packages:
        missing = ", ".join(missing_packages)
        raise RuntimeError(
            f"Missing required package(s): {missing}. Install with: "
            f"pip install {' '.join(missing_packages)}"
        )


class InsightEngine:
    def __init__(self) -> None:
        _ensure_dependencies()
        self.openai_client = self._create_openai_client()
        CHROMA_DIR.mkdir(parents=True, exist_ok=True)
        self.chroma_client = chromadb.PersistentClient(path=str(CHROMA_DIR))
        self.collection = self.chroma_client.get_or_create_collection(
            name=CHROMA_COLLECTION_NAME
        )

    def _create_openai_client(self):
        api_key = os.getenv("OPENAI_API_KEY")
        if not api_key:
            raise ValueError("OPENAI_API_KEY environment variable is not set.")

        return OpenAI(api_key=api_key)

    def _get_database(self):
        raw_collection = get_collection()
        return raw_collection.database

    def _fetch_gold_documents(self) -> List[Dict[str, Any]]:
        try:
            database = self._get_database()
            collection = database[GOLD_COLLECTION_NAME]
            return list(
                collection.find(
                    {},
                    {
                        "_id": 0,
                        "author_name": 1,
                        "total_quotes": 1,
                        "average_quote_length": 1,
                        "average_word_count": 1,
                    },
                )
            )
        except PyMongoError as exc:
            raise RuntimeError(f"Failed to read from MongoDB: {exc}") from exc

    @staticmethod
    def _to_text_document(document: Dict[str, Any]) -> str:
        author_name = str(document.get("author_name", "Unknown")).strip() or "Unknown"
        total_quotes = int(document.get("total_quotes", 0) or 0)
        average_quote_length = float(document.get("average_quote_length", 0.0) or 0.0)
        average_word_count = float(document.get("average_word_count", 0.0) or 0.0)

        return (
            f"Author {author_name} has {total_quotes} quotes.\n"
            f"Average quote length is {average_quote_length}.\n"
            f"Average word count is {average_word_count}."
        )

    def _build_documents(self, records: List[Dict[str, Any]]) -> Tuple[List[str], List[str], List[Dict[str, Any]]]:
        ids: List[str] = []
        documents: List[str] = []
        metadatas: List[Dict[str, Any]] = []

        for index, record in enumerate(records):
            author_name = str(record.get("author_name", "Unknown")).strip() or "Unknown"
            total_quotes = int(record.get("total_quotes", 0) or 0)
            average_quote_length = float(record.get("average_quote_length", 0.0) or 0.0)
            average_word_count = float(record.get("average_word_count", 0.0) or 0.0)

            ids.append(f"author-{index}")
            documents.append(self._to_text_document(record))
            metadatas.append(
                {
                    "author_name": author_name,
                    "total_quotes": total_quotes,
                    "average_quote_length": average_quote_length,
                    "average_word_count": average_word_count,
                }
            )

        return ids, documents, metadatas

    def _create_embeddings(self, texts: List[str]) -> List[List[float]]:
        response = self.openai_client.embeddings.create(
            model=EMBEDDING_MODEL,
            input=texts,
        )
        ordered = sorted(response.data, key=lambda item: item.index)
        return [item.embedding for item in ordered]

    def build_vector_store(self) -> int:
        records = self._fetch_gold_documents()
        if not records:
            raise RuntimeError(
                "No documents found in ai_bi_platform.quotes_by_author. "
                "Run the gold metrics pipeline first."
            )

        ids, documents, metadatas = self._build_documents(records)

        try:
            self.chroma_client.delete_collection(CHROMA_COLLECTION_NAME)
        except Exception:
            pass

        self.collection = self.chroma_client.get_or_create_collection(
            name=CHROMA_COLLECTION_NAME
        )

        for start in range(0, len(documents), BATCH_SIZE):
            end = start + BATCH_SIZE
            batch_ids = ids[start:end]
            batch_documents = documents[start:end]
            batch_metadatas = metadatas[start:end]
            batch_embeddings = self._create_embeddings(batch_documents)

            self.collection.add(
                ids=batch_ids,
                documents=batch_documents,
                metadatas=batch_metadatas,
                embeddings=batch_embeddings,
            )

        return len(documents)

    def answer_question(self, question: str) -> str:
        cleaned_question = question.strip()
        if not cleaned_question:
            raise ValueError("Question cannot be empty.")

        if self.collection.count() == 0:
            self.build_vector_store()

        query_embedding = self._create_embeddings([cleaned_question])[0]
        query_result = self.collection.query(
            query_embeddings=[query_embedding],
            n_results=TOP_K,
            include=["documents", "metadatas", "distances"],
        )

        documents = query_result.get("documents", [[]])[0]
        metadatas = query_result.get("metadatas", [[]])[0]

        if not documents:
            return "I could not find relevant insights in the vector database."

        context_lines: List[str] = []
        for i, (document, metadata) in enumerate(zip(documents, metadatas), start=1):
            author_name = "Unknown"
            if isinstance(metadata, dict):
                author_name = str(metadata.get("author_name", "Unknown"))
            context_lines.append(f"[{i}] {author_name}: {document}")

        context = "\n\n".join(context_lines)
        response = self.openai_client.chat.completions.create(
            model=CHAT_MODEL,
            temperature=0.2,
            messages=[
                {
                    "role": "system",
                    "content": (
                        "You are an analytics assistant. Use only the provided context to answer. "
                        "If the context is insufficient, say so explicitly."
                    ),
                },
                {
                    "role": "user",
                    "content": (
                        f"Question: {cleaned_question}\n\n"
                        f"Context:\n{context}\n\n"
                        "Return a concise natural language answer."
                    ),
                },
            ],
        )

        answer = response.choices[0].message.content
        return answer.strip() if answer else "No answer generated by the LLM."


_ENGINE: InsightEngine | None = None


def _get_engine() -> InsightEngine:
    global _ENGINE
    if _ENGINE is None:
        _ENGINE = InsightEngine()
        _ENGINE.build_vector_store()
    return _ENGINE


def answer_question(question: str) -> str:
    engine = _get_engine()
    return engine.answer_question(question)


def run_cli() -> None:
    try:
        engine = _get_engine()
    except Exception as exc:
        print(f"Initialization error: {exc}")
        return

    while True:
        try:
            question = input("Ask a question: ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\nExiting.")
            break

        if not question:
            continue

        if question.lower() in {"exit", "quit"}:
            print("Exiting.")
            break

        try:
            answer = engine.answer_question(question)
            print(f"\n{answer}\n")
        except Exception as exc:
            print(f"\nError: {exc}\n")


if __name__ == "__main__":
    run_cli()
