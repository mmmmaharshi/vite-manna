# Performance plan (following "How we made claude.ai 3x faster")

Methodology borrowed from the blog: pick the 4 journeys that are 95% of activity, measure each end-to-end with comparable boundaries, find bottlenecks in the lab, ship behind flags, ratchet benchmarks down.

## Journeys for manna (Bible reader, offline-first)

1. Cold launch: splash -> typeable reader (book/chapter loaded).
2. Load chapter: select book/chapter -> verses rendered.
3. Navigate chapter: prev/next chapter -> verses rendered.
4. Search verses: query -> results rendered.
5. Highlights: reader mount -> highlights hydrated.

## Measurements to add (lab + field)

- Time-to-typeable on fresh load (user interaction -> first verse visible).
- Chapter-switch latency (tap -> new verses painted).
- React commits per chapter switch (target: <= 1).
- Style recalcs per chapter switch.
- DOM mutations per chapter switch.
- IndexedDB read bytes per chapter switch (no duplicate clones).
- Search: time-to-first-result and rows scanned.

## Bottlenecks found (this pass)

- `VerseList`/`VerseActionBar` rebuilt `new Set(selectedVerseIds)` every render.
- `ReaderScreen` recomputed `visibleChapters` every render.
- `searchVerses` full-table scan via `.filter()` (acceptable for now; candidate for a dedicated index or prefix search).
- `getVerses` sorts in Dexie memory (`.sortBy`); candidate for compound index `[book+chapter+verse]`.
- The snapshot prefetch cache grew without a bound.

## Fixes shipped

- Memoized `selectedSet` in `VerseList` and `VerseActionBar`.
- Memoized `visibleChapters` in `ReaderScreen`.
- Prefetch adjacent chapters on chapter switch (was "Next", now shipped).
- Snapshot cache capped at 8 entries with oldest-first eviction.
- Chapter reads use the `[book+chapter+verse]` index: one ordered range scan, no in-memory `sortBy`.
- Chapter counts memoized in memory (`markBibleSeeded`/`clearBibleSeed` keep it fresh); every snapshot and book list skips one meta read.
- Snapshot cache is write-through and cache-first: prefetched chapters paint with zero IndexedDB reads; `clearSnapshotCache` runs on reseed.
- Prefetch fires from the chapter number (not the snapshot), so neighbors load in parallel with the current chapter.
- Boot no longer gates on fonts (`font-display: swap` covers the swap) and the 500 ms minimum splash runs from mount, overlapping data load instead of following it.
- One-character searches return `[]` without a full-table scan.
- Dropped `@reactuses/core` (one `useLocalStorage` call) for a 12-line local hook: index chunk 152.36 -> 133.48 kB raw (50.88 -> 44.14 kB gzip), precache 1323.15 -> 1304.71 KiB, 645 fewer transformed modules.
- Scoped `@heroui/styles` to the 27 used component stylesheets (was: full 80-component bundle + `tw-animate-css`, which no component JS references): CSS 485.56 -> 168.54 kB raw (46.76 -> 20.05 kB gzip), precache 1304.80 -> 995.22 KiB. Verified every `__slot` class the used variant modules reference resolves to an included stylesheet.
- Replaced `react-router` (single `path="*"` route + 3 `useSearchParams` sites) with a 40-line `shared/lib/search-params` store hook (history + popstate, same `URLSearchParams` in/out and `{ replace: true }` semantics): vendor 213.61 -> 178.19 kB raw (68.62 -> 56.29 kB gzip), precache 995.22 -> 961.05 KiB, 56 fewer transformed modules.
- Single-transaction seed (was 32 batched transactions) plus dropped the two dead `verses` indexes (`book`, `[book+chapter]`; only `[book+chapter+verse]` is ever queried, db v17): cold boot 4.1-4.3 s -> 2.2-3.0 s. Phase instrumentation showed the 31k-row bulk write was ~4.2 s of the total; raw-IDB batch probes confirmed index count, not batching, dominates (batch 1000: 3.5 s, 5000: 2.2 s, 31102: 3.1 s at 4 indexes).
- Replaced Dexie (129 kB minified monolith, no ESM to tree-shake) with a raw-IndexedDB adapter (`shared/bible/indexed-db.ts`) covering exactly the used surface, including the v1-v17 migration chain (auto-increment highlights dedup, staged highlightsV12 carry-forward, dead index removal) with 6 migration tests: index chunk 134.07 -> 42.26 kB raw (44.33 -> 14.07 kB gzip), precache 961.03 -> 871.38 KiB. Repository and all existing tests unchanged (identical facade). 5k-row batched seeding measured slower than one atomic transaction (3.9-5.2 s vs 2.3-3.0 s), so the single write stays.
- Split HeroUI by usage: lazy `VerseActionBar` (selection-only) + interaction-gated `ToastProvider` (`app/deferred-toast`, mounts on first pointer/key/click) + `manualChunks` routing toast/tooltip/search-field/toggle-button/alert-dialog into an async `heroui-lazy` chunk (sourcemap-verified: only those components plus their exclusive RAC deps; shared overlay/selection utils stay in core). Initial JS 576 -> 521 kB raw, 182 -> 166 kB gzip; the 57 kB lazy chunk loads on first selection/search, well within interaction budgets (selection 58 ms cold / ~40 ms warm in-lab).
- Fixed the shipped `bible.json` failing validation: `Verseid` values are zero-padded numeric strings (`BBCCCVVV`, 31,102 unique), but the parser demanded numbers, so every fresh install died on the error screen. The guard now accepts numeric strings and coerces them; cold boot works.
- Tests + build + lint green (101 tests).

## Lab measurements (headless Chromium, production build, real IndexedDB)

- Cold boot, fresh profile (11 MB download gzipped to 1.8 MB in transit + parse + seed 31k verses): **~2.3 s typical, 2.2-3.0 s range** (was 4.1-4.3 s; before the parser fix: error screen, seed never succeeded). Download is stable at ~0.5-1.0 s; outliers coincide with box saturation (one run with 130+ orphaned preview servers showed 8-25 s colds). In-page 5x repetitions are stable: chapter 44-52 ms after first, search ~325-360 ms, selection ~36-58 ms (first includes lazy chunk load).
- Warm boot, seeded IDB: ~890-1040 ms, ~66-100 kB transferred.
- Chapter switch: ~40-80 ms, **0 network requests, 0 bytes** (pure IndexedDB).
- Search end-to-end incl. 300 ms debounce: ~330-350 ms (20 ms store scan + render; verified by in-app marks, DOM polling, and painted screenshot).
- Selection (tap verse -> action bar, incl. lazy chunk fetch on first use): ~40-60 ms warm, ~170 ms worst observed.
- Toast (share tap -> deferred provider + runtime -> toast painted): ~70-160 ms; verifies the deferred provider end-to-end.
- Router parity: `?book=1&chapter=2` URLs maintained across search/reader tab switches.
- Measurement note: Playwright's `text=` selector waiter reported ~830 ms for search while screenshots, DOM polling, and in-app logs all showed paint at ~380 ms; the lab now waits on live-region text via `wait_for_function`. Trust the DOM-grounded number.

## Why the remaining chunks stay

- HeroUI JS (319 kB raw, 263 kB core + 57 kB async `heroui-lazy` after the split): per-component autopsy shows tailwind-variants (~85 kB rendered) + react-aria (~150 kB, required by every used overlay/form component) + the used components themselves. Core keeps only first-paint components; toast/tooltip/search-field/toggle-button/alert-dialog and their exclusive RAC deps load on demand.
- Vendor (178 kB): react-dom + scheduler; react-router already removed.
- Dexie: removed (see above). Remaining store code is one index + cursors.
- `bible.json` (11 MB): transfer is already gzip-compressed to 1.8 MB by the server; payload minification saves ~5%. Seed time is LevelDB index maintenance, cut by dropping dead indexes; batch-size sweep showed no further win.

## Shim measurements (vitest + fake-indexeddb, 24k-verse corpus, directional)

- Chapter switch cold, 176-verse chapter: 4.5 ms.
- Chapter switch prefetched (cache-first, zero IDB): 0.0 ms.
- Normal 30-verse chapter read: 0.5 ms.
- Search common term (50 capped): 6.6 ms; multi-word: 8.9 ms.
- Search 1-char (guarded, no scan): 0.1 ms, [].

## Guardrails

- Unit tests before optimizations (existing suite).
- Keep changes behind flags for risky UX (none added this pass; candidates: splash duration, stale-while-revalidate).
- Ratchet: add a React-commits-per-chapter-switch test next.

## Next (wacky ideas)

- Stale-while-revalidate snapshot: keep old verses visible during navigation.
- Static first-paint verse text in boot splash (like static composer).
- 120 Hz frame budget check for scroll/streaming (N/A here; chapter scroll).
- Cut sidebar (chapter strip) re-renders by memoizing chapter buttons.
