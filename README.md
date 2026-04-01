# AI BI Platform — CI Edition

An end-to-end Competitive Intelligence platform designed to scrape, clean, and visualize data for the Indian laptop e-commerce market. Built with a robust ETL pipeline, a fast API backend, an AI-powered insights engine (Vector DB + Groq LLM), and a dynamic Next.js dashboard.

## Tech Stack

| Component         | Technology                     |
| ----------------- | ------------------------------ |
| **Frontend**      | Next.js, React, Recharts, CSS  |
| **Backend API**   | FastAPI, Uvicorn, Python 3     |
| **Database**      | MongoDB, Motor                 |
| **Data Pipeline** | Selenium, BeautifulSoup, Pandas|
| **AI Engine**     | ChromaDB, SentenceTransformers, Groq |

## Quickstart

1. **Install dependencies:**
   ```powershell
   python -m venv venv
   .\venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   cd frontend
   npm install
   cd ..
   ```

2. **Configure Environment:**
   Copy `.env.example` to `.env` and fill in your keys (MongoDB URI, Groq API key, Custom Platform API key).

3. **Run the Data Pipeline:**
   ```powershell
   .\scripts\run_pipeline.ps1
   ```

4. **Start the Platform:**
   ```powershell
   .\scripts\run_all.ps1
   ```

## Folder Structure

```text
ai-bi-platform/
├── backend/            # FastAPI backend & routes (analytics, competitor, watchlist, ai)
├── frontend/           # Next.js UI dashboard & visualization components
├── pipeline/           # ETL components: Scraper, Cleaner, and Aggregations
├── ai/                 # Insight Vector Store generation & RAG Engine
├── scripts/            # Startup scripts for Dev & Production
├── .env                # App secrets (not in source control)
└── README.md
```

## Environment Variables

| Variable | Description | Default / Example |
| -------- | ----------- | ------- |
| `MONGO_URI` | MongoDB connection string | `mongodb://localhost:27017` |
| `GROQ_API_KEY` | Groq LLM API Key | `gsk_...` |
| `GROQ_CHAT_MODEL` | LLM model for RAG | `llama-3.3-70b-versatile` |
| `EMBEDDING_MODEL` | HuggingFace embedding | `all-MiniLM-L6-v2` |
| `PLATFORM_API_KEY` | Auth string for endpoints | `your-secret-api-key-here` |
| `ALLOWED_ORIGIN` | CORS config | `http://localhost:3000` |
| `INSIGHTS_TOP_K` | Vector search top docs | `3` |

## API Endpoints

| Endpoint | Method | Role |
| -------- | ------ | ---- |
| `/health` | GET | Check system & DB status (no auth required) |
| `/brands` | GET | Retrieve basic brand list |
| `/stats` | GET | Aggregate KPI statistics |
| `/competitor/brands` | GET | Get competitor brands ranking |
| `/competitor/market-map` | GET | Fetch data for price/rating quadrant |
| `/competitor/anomalies` | GET | Outlier detection |
| `/competitor/watchlist` | GET/POST | Manage user-tracked brands |
| `/ai/query` | POST | Ask natural language questions via Groq RAG |

## Roadmap

- [ ] Add Historical Trend Forecasting
- [ ] Connect Real-Time Stream Ingestion
- [ ] Incorporate Sentiment Analysis of Reviews
- [ ] Add Docker & Kubernetes Deployment Configs