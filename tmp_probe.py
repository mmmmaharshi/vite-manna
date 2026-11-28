import json
import time

from playwright.sync_api import sync_playwright

URL = "http://localhost:4173"
OUT = {}

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page()
    t0 = time.perf_counter()
    page.goto(URL)
    page.wait_for_selector(".verse-row", timeout=180000)
    OUT["paint_ms"] = round((time.perf_counter() - t0) * 1000)
    OUT["timing"] = page.evaluate(
        """() => {
          const nav = performance.getEntriesByType('navigation')[0] || {};
          const bible = performance.getEntriesByType('resource').find(
            e => e.name.endsWith('/bible.json')) || {};
          const js = performance.getEntriesByType('resource').filter(
            e => e.name.endsWith('.js'));
          return {
            dcl: Math.round(nav.domContentLoadedEventEnd || 0),
            bible_start: Math.round(bible.startTime || 0),
            bible_dur: Math.round(bible.duration || 0),
            bible_kb: Math.round((bible.transferSize || 0) / 1024),
            js_count: js.length,
            js_max_dur: Math.round(Math.max(...js.map(e => e.duration || 0))),
          };
        }"""
    )
    print(json.dumps(OUT, indent=1))
    browser.close()
