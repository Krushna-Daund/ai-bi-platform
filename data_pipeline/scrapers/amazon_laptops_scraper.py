"""
Amazon Laptops Scraper — Bronze Layer
Scrapes laptop listings from Amazon.in using Playwright.
Outputs raw data to data_pipeline/bronze/amazon_laptops_raw.csv
"""

import csv
import logging
import random
import re
import sys
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

try:
    from playwright.sync_api import sync_playwright, Page, Browser
except ImportError:
    print("Playwright is not installed. Run: pip install playwright && playwright install chromium")
    sys.exit(1)

# ── Config ─────────────────────────────────────────────────────────────────
PROJECT_ROOT = Path(__file__).resolve().parents[2]
BRONZE_DIR = PROJECT_ROOT / "data_pipeline" / "bronze"
OUTPUT_FILE = BRONZE_DIR / "amazon_laptops_raw.csv"

BASE_URL = "https://www.amazon.in/s?k=laptops"
MAX_PAGES = 5
SCROLL_PAUSE = 0.6
PAGE_DELAY_MIN = 2
PAGE_DELAY_MAX = 4
TARGET_PRODUCTS = 500

USER_AGENTS = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4.1 Safari/605.1.15",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:126.0) Gecko/20100101 Firefox/126.0",
]

CSV_FIELDS = [
    "rank_position",
    "product_name",
    "brand",
    "price",
    "original_price",
    "discount_percent",
    "rating",
    "review_count",
    "product_url",
]

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger(__name__)


# ── Parsing helpers ────────────────────────────────────────────────────────

def _clean_price(raw: str) -> Optional[str]:
    """Remove ₹, commas and whitespace from a price string, return digits only."""
    if not raw:
        return None
    digits = re.sub(r"[^\d.]", "", raw.replace(",", ""))
    return digits if digits else None


def _extract_brand(title: str) -> str:
    """Extract brand from product title — typically the first word."""
    if not title:
        return ""
    return title.strip().split()[0]


def _parse_rating(raw: str) -> Optional[str]:
    """Extract numeric rating like '4.2' from '4.2 out of 5 stars'."""
    if not raw:
        return None
    match = re.search(r"(\d+(?:\.\d+)?)", raw)
    return match.group(1) if match else None


def _parse_review_count(raw: str) -> Optional[str]:
    """Extract numeric count from review text like '1,234' or '(1,234)'."""
    if not raw:
        return None
    digits = re.sub(r"[^\d]", "", raw)
    return digits if digits else None


def _compute_discount(price_str: Optional[str], orig_str: Optional[str]) -> Optional[str]:
    """Compute discount percentage from price and original price strings."""
    if not price_str or not orig_str:
        return None
    try:
        price = float(price_str)
        original = float(orig_str)
        if original <= 0 or price >= original:
            return None
        return str(round((original - price) / original * 100, 1))
    except (ValueError, ZeroDivisionError):
        return None


# ── Scrolling ──────────────────────────────────────────────────────────────

def _gradual_scroll(page: Page) -> None:
    """Scroll page gradually to trigger lazy-loaded content."""
    viewport_height = page.evaluate("window.innerHeight")
    total_height = page.evaluate("document.body.scrollHeight")
    current = 0

    while current < total_height:
        scroll_amount = viewport_height * random.uniform(0.5, 0.8)
        current += scroll_amount
        page.evaluate(f"window.scrollTo(0, {int(current)})")
        time.sleep(SCROLL_PAUSE + random.uniform(0, 0.3))
        # Re-check height (may have grown due to lazy loading)
        total_height = page.evaluate("document.body.scrollHeight")


# ── Extraction ─────────────────────────────────────────────────────────────

def _extract_products_from_page(page: Page, rank_offset: int) -> List[Dict[str, Any]]:
    """Extract product data from all search-result cards on the current page."""
    products: List[Dict[str, Any]] = []

    cards = page.query_selector_all('div[data-component-type="s-search-result"]')
    logger.info(f"  Found {len(cards)} product cards on page")

    for idx, card in enumerate(cards):
        try:
            # Product name
            title_el = card.query_selector("h2 span")
            product_name = title_el.inner_text().strip() if title_el else ""
            if not product_name:
                continue

            brand = _extract_brand(product_name)

            # Price (current)
            price_el = card.query_selector("span.a-price-whole")
            price_raw = price_el.inner_text().strip() if price_el else ""
            price = _clean_price(price_raw)

            # Original price (strikethrough)
            orig_el = card.query_selector("span.a-price.a-text-price span.a-offscreen")
            orig_raw = orig_el.inner_text().strip() if orig_el else ""
            original_price = _clean_price(orig_raw)

            # Discount — try to read Amazon's own label first
            discount_el = card.query_selector("span.a-letter-space + span")
            discount_text = discount_el.inner_text().strip() if discount_el else ""
            discount_match = re.search(r"(\d+)%", discount_text)
            discount_percent = discount_match.group(1) if discount_match else _compute_discount(price, original_price)

            # Rating
            rating_el = card.query_selector("span.a-icon-alt")
            rating = _parse_rating(rating_el.inner_text().strip() if rating_el else "")

            # Review count
            review_el = card.query_selector("span.a-size-base.s-underline-text")
            review_count = _parse_review_count(review_el.inner_text().strip() if review_el else "")

            # Product URL
            link_el = card.query_selector("h2 a")
            href = link_el.get_attribute("href") if link_el else ""
            product_url = f"https://www.amazon.in{href}" if href and not href.startswith("http") else (href or "")

            products.append({
                "rank_position": rank_offset + idx + 1,
                "product_name": product_name,
                "brand": brand,
                "price": price,
                "original_price": original_price,
                "discount_percent": discount_percent,
                "rating": rating,
                "review_count": review_count,
                "product_url": product_url,
            })
        except Exception as exc:
            logger.warning(f"  Skipping card {idx}: {exc}")
            continue

    return products


# ── Pagination ─────────────────────────────────────────────────────────────

def _go_to_next_page(page: Page) -> bool:
    """Click the 'Next' pagination button. Returns False if no next page."""
    next_btn = page.query_selector("a.s-pagination-next")
    if not next_btn:
        return False

    classes = next_btn.get_attribute("class") or ""
    if "s-pagination-disabled" in classes:
        return False

    try:
        next_btn.scroll_into_view_if_needed()
        next_btn.click()
        page.wait_for_load_state("domcontentloaded", timeout=15000)
        time.sleep(random.uniform(PAGE_DELAY_MIN, PAGE_DELAY_MAX))
        return True
    except Exception as exc:
        logger.warning(f"  Failed to navigate to next page: {exc}")
        return False


# ── Main scraper ───────────────────────────────────────────────────────────

def scrape_amazon_laptops(
    max_pages: int = MAX_PAGES,
    target_products: int = TARGET_PRODUCTS,
) -> List[Dict[str, Any]]:
    """Scrape Amazon.in laptop listings across multiple pages."""
    all_products: List[Dict[str, Any]] = []

    with sync_playwright() as pw:
        browser: Browser = pw.chromium.launch(
            headless=True,
            args=[
                "--disable-blink-features=AutomationControlled",
                "--no-sandbox",
                "--disable-dev-shm-usage",
            ],
        )

        context = browser.new_context(
            user_agent=random.choice(USER_AGENTS),
            viewport={"width": 1366, "height": 768},
            locale="en-IN",
        )

        page = context.new_page()

        # Block unnecessary resources for speed
        page.route("**/*.{png,jpg,jpeg,gif,svg,ico,woff,woff2}", lambda route: route.abort())

        logger.info(f"Navigating to {BASE_URL}")
        page.goto(BASE_URL, wait_until="domcontentloaded", timeout=30000)
        time.sleep(random.uniform(2, 3))

        for page_num in range(1, max_pages + 1):
            logger.info(f"Scraping page {page_num}/{max_pages}...")

            # Gradually scroll to load lazy content
            _gradual_scroll(page)

            # Extract products
            page_products = _extract_products_from_page(page, len(all_products))
            all_products.extend(page_products)

            logger.info(f"  Page {page_num}: {len(page_products)} products (total: {len(all_products)})")

            if len(all_products) >= target_products:
                logger.info(f"  Reached target of {target_products} products")
                break

            if page_num < max_pages:
                if not _go_to_next_page(page):
                    logger.info("  No more pages available")
                    break

        browser.close()

    logger.info(f"Scraping complete — {len(all_products)} products collected")
    return all_products


# ── CSV output ─────────────────────────────────────────────────────────────

def save_to_csv(products: List[Dict[str, Any]], output_path: Path = OUTPUT_FILE) -> Path:
    """Save scraped products to a CSV file."""
    output_path.parent.mkdir(parents=True, exist_ok=True)

    with open(output_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=CSV_FIELDS)
        writer.writeheader()
        writer.writerows(products)

    logger.info(f"Saved {len(products)} products to {output_path}")
    return output_path


# ── Entry point ────────────────────────────────────────────────────────────

def run() -> Path:
    """Run the full scraper and return path to output CSV."""
    products = scrape_amazon_laptops()
    return save_to_csv(products)


if __name__ == "__main__":
    output = run()
    print(f"Bronze layer output: {output}")
