# Deployment Guide

## Local Docker (test before hosting)

```bash
# Copy and fill in your env vars
cp .env.example .env

# Build and start everything
docker-compose up --build

# Stop everything
docker-compose down

# View logs
docker-compose logs -f backend
docker-compose logs -f frontend
```

## Environment variables for production

All variables from `.env.example` are required.
`ALLOWED_ORIGIN` must be set to your production domain.
`MONGO_URI` must point to MongoDB Atlas (not localhost).

## Re-run the data pipeline inside Docker

```bash
docker exec aibi-backend python pipeline/scraper.py
docker exec aibi-backend python pipeline/etl_products.py
docker exec aibi-backend python pipeline/gold_metrics.py
docker exec aibi-backend python ai/engine.py
```

## Health check

```bash
curl http://your-domain:8001/health
```
