# 🚀 AI BI Platform — Complete Project Overview

> **Project Root:** `c:\Users\krush\Downloads\BestProject\ai-bi-platform`
> **Last Updated:** March 2026

---

## 🎯 What Is This Project?

The **AI BI Platform** is an end-to-end, full-stack Competitive Intelligence and Business Intelligence (BI) platform. It is designed to scrape e-commerce laptop data, process it through a robust ETL pipeline, store it, and expose both quantitative analytics and AI-powered qualitative insights via a modern web dashboard.

The core workflow:
1. **Scrape:** Extract real-world product data (prices, ratings, reviews) from e-commerce sites.
2. **Transform (ETL):** Clean raw data, aggregate brand metrics, detect anomalies, and track historical pricing trends.
3. **Serve:** Expose the finalized datasets via a fast, secure REST API.
4. **Visualize:** Provide an interactive, dark-mode SaaS dashboard with React & Recharts.
5. **Analyze (AI):** Use an embedded Retrieval-Augmented Generation (RAG) engine powered by Groq (LLaMA 3) and local ChromaDB to answer complex market questions in natural language.

---

## 🏗️ Architecture Overview

```text
┌──────────────────────────────────────────────────────────────┐
│                     FRONTEND (Next.js 15)                    │
│   Pages: /dashboard, /competitor, /watchlist, /insights      │
└─────────────────────────┬────────────────────────────────────┘
                          │  HTTP REST calls (Client-side fetch)
┌─────────────────────────▼────────────────────────────────────┐
│                  BACKEND (FastAPI + Python)                  │
│   Routes: /analytics, /competitor, /watchlist, /ai, /health  │
└──────────┬──────────────────────────┬────────────────────────┘
           │                          │
┌──────────▼──────────┐   ┌──────────▼──────────────────────┐
│  MongoDB (Atlas)    │   │  ChromaDB (Local Vector Store)  │
│  - raw_products     │   │  - laptop_insights              │
│  - clean_products   │   │  (Embeddings via Sentence-Ts)   │
│  - brand_stats      │   └──────────────────────────────────┘
│  - price_history    │
│  - watchlist        │
└──────────┬──────────┘
           │
┌──────────▼──────────────────────────────────────────────────┐
│            DATA PIPELINE (Python ETL)                        │
│  pipeline/scraper.py        ← Web Scraper                    │
│  pipeline/etl_products.py   ← Silver layer cleaning          │
│  pipeline/gold_metrics.py   ← Gold layer aggregations        │
│  pipeline/track_history.py  ← Time-series price tracking     │
└─────────────────────────────────────────────────────────────┘
```

---

## 📁 Folder Structure Explained

| Folder/File | Purpose |
|---|---|
| `backend/` | FastAPI application, middleware (CORS, Auth), and route controllers. |
| `frontend/` | Next.js App Router UI, CSS Modules, and React components (Recharts). |
| `pipeline/` | ETL scripts for scraping, cleaning, and aggregating MongoDB data. |
| `ai/` | RAG engine (`engine.py`) connecting to Groq API and local ChromaDB store. |
| `scripts/` | PowerShell scripts for starting servers (`run_all.ps1`) and pipelines. |
| `.env` | Environment variables: `MONGO_URI`, `GROQ_API_KEY`, `PLATFORM_API_KEY`. |
| `README.md` | Quickstart developer guide. |

---

## ⚙️ Backend — FastAPI REST API (`backend/main.py`)

The backend is modularized using FastAPI `APIRouter` across multiple files in `backend/routes/`.

| Endpoint | Method | Role / Description |
|---|---|---|
| `/health` | GET | Validates DB connections and API keys without authentication. |
| `/brands` | GET | Returns top-level brand list. |
| `/stats` | GET | Aggregate KPI statistics (total products, average price/rating). |
| `/competitor/brands` | GET | Ranks competitor brands by market presence and product count. |
| `/competitor/market-map`| GET | Powers the 3D scatter/bubble charts (Price vs. Rating vs. Volume). |
| `/competitor/anomalies` | GET | Identifies statistical outliers (e.g., severe price drops). |
| `/watchlist/*` | GET/POST | Manages the user's tracked brands for personalized monitoring. |
| `/ai/query` | POST | Ask natural language questions; returns AI-generated market answers. |
| `/ai/market-insight` | POST | Generates pre-defined automated qualitative insights for dashboards. |

*Note: All endpoints except `/health` are protected by a `PLATFORM_API_KEY` verification middleware.*

---

## 🤖 AI Layer — Groq RAG Engine (`ai/engine.py`)

Migrated from OpenAI to a locally-embedded, cost-effective, high-performance RAG pipeline:
1. **Vector Store Build:** Reads `brand_stats` from MongoDB, converts to text documents, embeds them using local `sentence-transformers` (`all-MiniLM-L6-v2`), and saves to ChromaDB.
2. **Query Flow:** User queries are embedded locally, relevant documents are retrieved from ChromaDB, and a prompt is sent to the ultrafast **Groq API** (`llama-3.3-70b-versatile`) to generate a highly analytical response.

**Key Environment Variables:**
- `GROQ_API_KEY`: API key for the LLM.
- `GROQ_CHAT_MODEL`: `llama-3.3-70b-versatile`
- `EMBEDDING_MODEL`: `all-MiniLM-L6-v2` (runs locally, no API cost).

---

## 🔄 Data Pipeline — ETL Layers (`pipeline/`)

### 1. Bronze (Raw Ingestion)
- **`scraper.py`**: Scrapes e-commerce sites, bypassing basic bot protections. Extracts raw strings for price, rating, and review counts.
- **Storage**: `raw_products` collection.

### 2. Silver (Cleaned Data)
- **`etl_products.py`**: Validates product names, categorizes by brand, strips currency symbols and commas, converts types (string to float/int), drops invalid rows.
- **Storage**: `clean_products` collection.

### 3. Gold (Aggregated Metrics)
- **`gold_metrics.py`**: Aggregates product counts, average prices, and ratings per brand. Generates discrete buckets for price blocks and rating blocks.
- **Storage**: `brand_stats`, `price_distribution`, `rating_distribution`.

### 4. Platinum (Time-Series)
- **`track_history.py`**: Snapshots average prices for brands at a given point in time, allowing over-time line charts of price volatility.
- **Storage**: `price_history` collection.

*The full pipeline can be run sequentially via `.\scripts\run_pipeline.ps1`.*

---

## 🖥️ Frontend — Next.js UI (`frontend/`)

Built with **Next.js 15 (App Router)** and **React**.
- **Styling**: Pure CSS Modules with a carefully curated dark-mode color palette (`var(--color-bg-card)`, `var(--color-accent)`, etc.). Sidebars are sticky and responsive.
- **Data Fetching**: React `useEffect` hooks fetch from Next.js proxy routes (`/api/backend/*`) to bypass CORS and securely attach the `PLATFORM_API_KEY`.
- **Visualizations**: Uses **Recharts** heavily customized with dark-mode tooltips, muted text, and invisible grid lines.

### Key Dashboards
1. **Dashboard (`/dashboard`)**: High-level KPI strips, Brand market share, distributions, and the embedded global AI Chat.
2. **Competitor Intel (`/competitor`)**: In-depth tabular comparisons, anomaly detection (outlier tracking), and multi-metric scatter plots.
3. **Watchlist (`/watchlist`)**: Track specific competitor brands. Shows 30-day historical pricing trend graphs per brand.
4. **AI Insights (`/insights`)**: Completely automated qualitative analysis cards (e.g., "Best Value Brand", "Riskiest to Stock") powered heavily by the Groq RAG engine.

---

## 🚀 Working Flow (How it all connects)

1. A scheduled task runs `.\scripts\run_pipeline.ps1`.
2. New products populate MongoDB, and the pipeline updates `brand_stats` and `price_history`.
3. The end of the pipeline triggers `python ai/engine.py` to transparently rebuild the ChromaDB semantic search index with the new aggregated numbers.
4. The user opens `http://localhost:3000`. The Next.js server proxies safe HTTP requests to `http://localhost:8001` (FastAPI).
5. The user seamlessly interacts with interactive charts (pulling from MongoDB stats) and queries the AI market analyst (pulling from Groq LLM + ChromaDB Vector Store) simultaneously from the React Dashboard.

---

*This document was auto-generated by System Analytics on 2026-03-24.*
