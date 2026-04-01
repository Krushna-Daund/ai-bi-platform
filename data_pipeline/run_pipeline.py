"""
Pipeline Runner — Orchestrates Bronze → Silver → Gold
Run this to execute the full data pipeline end-to-end.
"""

import logging
import sys
import time
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger(__name__)


def main():
    total_start = time.time()

    # ── Step 1: Bronze — Scrape ────────────────────────────────────────
    logger.info("=" * 60)
    logger.info("STEP 1/3 — BRONZE: Scraping Amazon Laptops")
    logger.info("=" * 60)
    step_start = time.time()

    try:
        from data_pipeline.scrapers.amazon_laptops_scraper import run as run_scraper
        bronze_path = run_scraper()
        logger.info(f"✓ Bronze complete: {bronze_path} ({time.time() - step_start:.1f}s)")
    except Exception as exc:
        logger.error(f"✗ Bronze failed: {exc}")
        logger.info("  Attempting to continue with existing bronze data...")

    # ── Step 2: Silver — Transform ─────────────────────────────────────
    logger.info("")
    logger.info("=" * 60)
    logger.info("STEP 2/3 — SILVER: Transforming & Cleaning Data")
    logger.info("=" * 60)
    step_start = time.time()

    try:
        from data_pipeline.silver.transform_laptop_data import run as run_silver
        silver_path = run_silver()
        logger.info(f"✓ Silver complete: {silver_path} ({time.time() - step_start:.1f}s)")
    except Exception as exc:
        logger.error(f"✗ Silver failed: {exc}")
        logger.info("  Attempting to continue with existing silver data...")

    # ── Step 3: Gold — Aggregate ───────────────────────────────────────
    logger.info("")
    logger.info("=" * 60)
    logger.info("STEP 3/3 — GOLD: Aggregating Market Metrics")
    logger.info("=" * 60)
    step_start = time.time()

    try:
        from data_pipeline.gold.create_laptop_metrics import run as run_gold
        gold_path = run_gold()
        logger.info(f"✓ Gold complete: {gold_path} ({time.time() - step_start:.1f}s)")
    except Exception as exc:
        logger.error(f"✗ Gold failed: {exc}")

    # ── Summary ────────────────────────────────────────────────────────
    elapsed = time.time() - total_start
    logger.info("")
    logger.info("=" * 60)
    logger.info(f"PIPELINE COMPLETE — Total time: {elapsed:.1f}s")
    logger.info("=" * 60)


if __name__ == "__main__":
    main()
