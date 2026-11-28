import json
import time

from playwright.sync_api import sync_playwright

URL = "http://localhost:4173"
SHOTS = "C:/Users/manoh/AppData/Local/Temp/opencode"
OUT = {"runs": []}


def wait_verses(page, timeout=180000):
    page.wait_for_selector(".verse-row", timeout=timeout)


def wait_results(page, timeout=30000):
    page.wait_for_function(
        "document.querySelector('[aria-atomic=\"true\"]').innerText.match(/\\d+ results?/)",
        timeout=timeout,
    )


def run_once(p, tag):
    browser = p.chromium.launch(headless=True)
    page = browser.new_page()
    res = {"tag": tag}
    try:
        t0 = time.perf_counter()
        page.goto(URL)
        wait_verses(page)
        res["cold_boot_ms"] = round((time.perf_counter() - t0) * 1000)
        res["bible_kb"] = round(
            (
                page.evaluate(
                    """() => (performance.getEntriesByType('resource').find(
                      e => e.name.endsWith('/bible.json')) || {}).transferSize || 0"""
                )
            )
            / 1024
        )
        page.screenshot(path=f"{SHOTS}/lab-{tag}-reader.png")

        t0 = time.perf_counter()
        page.reload()
        wait_verses(page)
        res["warm_boot_ms"] = round((time.perf_counter() - t0) * 1000)

        before = page.title()
        t0 = time.perf_counter()
        page.keyboard.press("ArrowRight")
        page.wait_for_function(
            f"document.title !== {json.dumps(before)}", timeout=30000
        )
        wait_verses(page)
        res["chapter_switch_ms"] = round((time.perf_counter() - t0) * 1000)
        page.keyboard.press("ArrowLeft")
        wait_verses(page)

        page.get_by_role("button", name="Search").click()
        box = page.get_by_role("searchbox", name="Search verses")
        box.fill("దేవుడు")
        t0 = time.perf_counter()
        wait_results(page)
        res["search_ms"] = round((time.perf_counter() - t0) * 1000)
        page.screenshot(path=f"{SHOTS}/lab-{tag}-search.png")
        page.get_by_role("button", name="Reading").click()
        wait_verses(page)

        t0 = time.perf_counter()
        page.locator(".verse-row button").first.click()
        page.wait_for_function(
            "document.body.innerText.match(/\\d+ selected/)", timeout=30000
        )
        res["selection_ms"] = round((time.perf_counter() - t0) * 1000)
        page.screenshot(path=f"{SHOTS}/lab-{tag}-selection.png")

        t0 = time.perf_counter()
        page.get_by_role("button", name="Share verses").click()
        page.wait_for_function(
            "document.body.innerText.includes('Sharing isn')", timeout=30000
        )
        res["toast_ms"] = round((time.perf_counter() - t0) * 1000)
        OUT["runs"].append(res)
    finally:
        browser.close()


try:
    with sync_playwright() as p:
        for i in (1, 2, 3):
            run_once(p, f"r{i}")
except Exception as e:
    OUT["lab_error"] = f"{type(e).__name__}: {str(e)[:200]}"

print(json.dumps(OUT, indent=1, ensure_ascii=False))
