FROM python:3.12-slim

WORKDIR /app

RUN apt-get update && apt-get install -y \
    gcc curl \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Install Playwright and Chromium for the scraper
RUN pip install --no-cache-dir playwright \
    && playwright install --with-deps chromium

COPY backend/ ./backend/
COPY ai/ ./ai/
COPY pipeline/ ./pipeline/
COPY data_pipeline/ ./data_pipeline/

ENV PYTHONPATH=/app

EXPOSE 8001

CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8001"]
