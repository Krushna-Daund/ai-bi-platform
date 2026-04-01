"""AI insight engine — vector store + Groq LLM for market intelligence queries."""
import json
import os
import sys
from pathlib import Path

from dotenv import load_dotenv

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.append(str(PROJECT_ROOT))

load_dotenv(PROJECT_ROOT / ".env")

from groq import Groq
from sentence_transformers import SentenceTransformer
import chromadb

from backend.database.mongo import get_collection

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
GROQ_MODEL   = os.getenv("GROQ_CHAT_MODEL", "llama-3.3-70b-versatile")
EMBED_MODEL  = os.getenv("EMBEDDING_MODEL", "all-MiniLM-L6-v2")
TOP_K        = int(os.getenv("INSIGHTS_TOP_K", 3))

groq_client   = Groq(api_key=GROQ_API_KEY)
embed_model   = SentenceTransformer(EMBED_MODEL)
chroma_client = chromadb.PersistentClient(path=str(PROJECT_ROOT / "ai" / "chroma_db"))


def _get_chroma_collection():
    return chroma_client.get_or_create_collection(
        name="laptop_insights",
        metadata={"hnsw:space": "cosine"},
    )


def build_vector_store():
    db = get_collection().database
    brand_stats = list(db["brand_stats"].find({}, {"_id": 0}))
    if not brand_stats:
        print("No brand_stats found. Run ETL first.")
        return

    collection = _get_chroma_collection()
    try:
        collection.delete(where={"source": "brand_stats"})
    except Exception:
        pass

    docs, ids, metas = [], [], []
    for b in brand_stats:
        text = (
            f"Brand: {b.get('brand', 'Unknown')}. "
            f"Products: {b.get('product_count', 0)}. "
            f"Average price: Rs {b.get('average_price', 0):.0f}. "
            f"Average rating: {b.get('average_rating', 0):.2f} out of 5."
        )
        docs.append(text)
        ids.append(f"brand_{b.get('brand','unknown').lower().replace(' ','_').replace('/','_')}")
        metas.append({"brand": b.get("brand", ""), "source": "brand_stats"})

    vecs = embed_model.encode(docs, show_progress_bar=True).tolist()
    collection.add(documents=docs, ids=ids, metadatas=metas, embeddings=vecs)
    print(f"Vector store built: {len(docs)} brands indexed.")


def query_insight(question: str) -> str:
    collection = _get_chroma_collection()
    count = collection.count()

    if count == 0:
        return "Vector store is empty. Please run: python ai/engine.py"

    q_vec = embed_model.encode([question]).tolist()
    results = collection.query(query_embeddings=q_vec, n_results=min(TOP_K, count))
    context_chunks = results["documents"][0] if results["documents"] else []
    context = "\n".join(context_chunks)

    db = get_collection().database
    brand_stats = list(db["brand_stats"].find({}, {"_id": 0}))
    full_stats = json.dumps(brand_stats[:20], default=str)

    system_prompt = f"""You are a sharp market intelligence analyst \
specializing in the Indian laptop e-commerce market.
You have real data on {len(brand_stats)} brands scraped from e-commerce sites.

Relevant context from vector search:
{context}

Full brand stats:
{full_stats}

Rules:
- Be specific — always mention exact prices in Rs and star ratings
- Compare at least 2 brands when the question is about comparison
- Give short, actionable business advice
- Keep answers under 150 words
- Never say I don't know — always work with the data provided"""

    response = groq_client.chat.completions.create(
        model=GROQ_MODEL,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user",   "content": question},
        ],
        temperature=0.4,
        max_tokens=300,
    )
    return response.choices[0].message.content


if __name__ == "__main__":
    build_vector_store()
    answer = query_insight("Which brand offers the best value under Rs 50000?")
    print("\nTest answer:", answer)
