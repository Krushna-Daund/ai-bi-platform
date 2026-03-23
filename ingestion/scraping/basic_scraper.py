import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from time import sleep
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import urljoin

from pymongo.errors import PyMongoError
from selenium import webdriver
from selenium.common.exceptions import NoSuchElementException, TimeoutException, WebDriverException
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait
from webdriver_manager.chrome import ChromeDriverManager

PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.append(str(PROJECT_ROOT))

from backend.database.mongo import get_collection


START_URL = "https://www.amazon.in/s?k=laptop"
REQUEST_DELAY_SECONDS = 2
MAX_PAGES = 10
PAGE_WAIT_SECONDS = 20
USER_AGENT = "Mozilla/5.0"


def parse_price(value: str) -> Optional[int]:
    digits_only = re.sub(r"[^\d]", "", value)
    if not digits_only:
        return None
    return int(digits_only)


def parse_rating(value: str) -> Optional[float]:
    match = re.search(r"\d+(?:\.\d+)?", value)
    if not match:
        return None
    return float(match.group())


def parse_review_count(value: str) -> Optional[int]:
    digits_only = re.sub(r"[^\d]", "", value)
    if not digits_only:
        return None
    return int(digits_only)


def setup_driver() -> webdriver.Chrome:
    options = Options()
    options.add_argument("--headless=new")
    options.add_argument("--disable-gpu")
    options.add_argument("--no-sandbox")
    options.add_argument("--disable-dev-shm-usage")
    options.add_argument(f"user-agent={USER_AGENT}")

    service = Service(ChromeDriverManager().install())
    driver = webdriver.Chrome(service=service, options=options)
    return driver


def wait_for_product_cards(driver: webdriver.Chrome) -> None:
    WebDriverWait(driver, PAGE_WAIT_SECONDS).until(
        EC.presence_of_all_elements_located(
            (By.CSS_SELECTOR, 'div[data-component-type="s-search-result"]')
        )
    )


def get_text_or_empty(parent: Any, selector: str) -> str:
    try:
        return parent.find_element(By.CSS_SELECTOR, selector).text.strip()
    except NoSuchElementException:
        return ""


def get_href_or_empty(parent: Any, selector: str) -> str:
    try:
        href = parent.find_element(By.CSS_SELECTOR, selector).get_attribute("href")
        return href.strip() if isinstance(href, str) else ""
    except NoSuchElementException:
        return ""


def extract_products_from_page(driver: webdriver.Chrome) -> List[Dict[str, Any]]:
    documents: List[Dict[str, Any]] = []

    product_cards = driver.find_elements(By.CSS_SELECTOR, 'div[data-component-type="s-search-result"]')

    for product_card in product_cards:
        product_name = get_text_or_empty(product_card, "h2 span")
        price_text = get_text_or_empty(product_card, "span.a-price-whole")
        rating_text = get_text_or_empty(product_card, "span.a-icon-alt")
        product_href = get_href_or_empty(product_card, "h2 a")

        price_value = parse_price(price_text) if price_text else None

        if not product_name or price_value is None:
            continue

        rating_value = parse_rating(rating_text) if rating_text else None

        review_count_value: Optional[int] = None
        review_candidates = product_card.find_elements(By.CSS_SELECTOR, "span.a-size-base")
        for review_candidate in review_candidates:
            parsed_review_count = parse_review_count(review_candidate.text.strip())
            if parsed_review_count is not None:
                review_count_value = parsed_review_count
                break

        product_url = urljoin("https://www.amazon.in", product_href) if product_href else ""

        documents.append(
            {
                "product_name": product_name,
                "price": price_value,
                "rating": float(rating_value) if rating_value is not None else 0.0,
                "review_count": int(review_count_value) if review_count_value is not None else 0,
                "product_url": product_url,
                "scraped_at": datetime.now(timezone.utc),
            }
        )

    return documents


def click_next_page(driver: webdriver.Chrome) -> bool:
    try:
        next_button = WebDriverWait(driver, 5).until(
            EC.presence_of_element_located((By.CSS_SELECTOR, "a.s-pagination-next"))
        )
    except TimeoutException:
        return False

    classes = next_button.get_attribute("class") or ""
    if "s-pagination-disabled" in classes:
        return False

    current_url = driver.current_url
    driver.execute_script("arguments[0].scrollIntoView({block: 'center'});", next_button)
    try:
        next_button.click()
    except WebDriverException:
        driver.execute_script("arguments[0].click();", next_button)

    try:
        WebDriverWait(driver, PAGE_WAIT_SECONDS).until(lambda d: d.current_url != current_url)
    except TimeoutException:
        return False

    return True


def crawl_products(max_pages: int = MAX_PAGES) -> Tuple[int, List[Dict[str, Any]]]:
    pages_crawled = 0
    all_documents: List[Dict[str, Any]] = []
    driver = setup_driver()

    try:
        driver.get(START_URL)

        for page_number in range(1, max_pages + 1):
            try:
                wait_for_product_cards(driver)
                page_products = extract_products_from_page(driver)
            except (TimeoutException, WebDriverException):
                page_products = []

            pages_crawled += 1
            all_documents.extend(page_products)

            print(f"Page scraped: {page_number}")
            print(f"Products found: {len(page_products)}")

            if page_number >= max_pages:
                break

            if not click_next_page(driver):
                break

            sleep(REQUEST_DELAY_SECONDS)
    finally:
        try:
            driver.quit()
        except WebDriverException:
            pass

    return pages_crawled, all_documents


def store_products(documents: List[Dict[str, Any]]) -> int:
    if not documents:
        return 0

    try:
        database = get_collection().database
        collection = database["raw_products"]
        result = collection.insert_many(documents)
        return len(result.inserted_ids)
    except PyMongoError as exc:
        print(f"MongoDB error: {exc}")
        raise


def run() -> Tuple[int, int, int]:
    pages_crawled, documents = crawl_products()
    inserted_count = store_products(documents)
    return pages_crawled, len(documents), inserted_count


if __name__ == "__main__":
    try:
        _, total_products_scraped, total_inserted = run()
        print(f"Total products scraped: {total_products_scraped}")
        print(f"Total inserted: {total_inserted}")
    except Exception as exc:
        print(f"Ingestion failed: {exc}")
        raise
