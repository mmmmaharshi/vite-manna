import { db, DEFAULT_HIGHLIGHT_COLOR } from "./db";
import type { BibleVerse, ChapterCounts } from "./db";
import {
  trigramsBulkPut,
  trigramsClear,
  trigramsCount,
  trigramsGet,
  versesBulkGet,
  versesMatching,
  versesPaged,
} from "./indexed-db";

const META_CHAPTER_COUNTS = "chapterCounts";
const META_SEEDED = "bibleSeeded";

const isChapterCount = (value: unknown): value is [number, number] =>
  Array.isArray(value) &&
  value.length === 2 &&
  typeof value[0] === "number" &&
  typeof value[1] === "number";

const isChapterCounts = (value: unknown): value is ChapterCounts =>
  Array.isArray(value) && value.every(isChapterCount);

let chapterCountsCache: ChapterCounts | null = null;

const readChapterCounts = async () => {
  if (chapterCountsCache !== null) {
    return chapterCountsCache;
  }

  const entry = await db.meta.get(META_CHAPTER_COUNTS);
  const counts = isChapterCounts(entry?.value) ? entry.value : [];

  chapterCountsCache = counts;

  return counts;
};

/**
 * Whether the Bible text is seeded in IndexedDB.
 *
 * A lone flag with no chapter counts is a failed seed, so it reads as
 * missing and the next boot reseeds instead of bricking the reader.
 *
 * @returns True when the seed flag, chapter counts, and verses are present.
 */
export const isBibleSeeded = async () => {
  const entry = await db.meta.get(META_SEEDED);

  if (entry?.value !== true) {
    return false;
  }

  const counts = await readChapterCounts();

  if (counts.length === 0) {
    return false;
  }

  return (await db.verses.count()) > 0;
};

/**
 * Marks the Bible seeded with its per-book chapter counts.
 *
 * @param chapterCounts - The `[book, chapterCount]` pairs.
 * @returns A promise that resolves once the flag is stored.
 */
export const markBibleSeeded = (chapterCounts: ChapterCounts) => {
  chapterCountsCache = chapterCounts;

  return db.meta.bulkPut([
    { key: META_CHAPTER_COUNTS, value: chapterCounts },
    { key: META_SEEDED, value: true },
  ]);
};

/**
 * Clears the in-memory chapter-counts cache (tests and reseed paths).
 * Verses are immutable once seeded, so the cache is otherwise safe to keep
 * for the session and every reader snapshot skips one IndexedDB read.
 */
export const clearChapterCountsCache = () => {
  chapterCountsCache = null;
};

/**
 * Clears the seeded verses and the seed flag.
 *
 * @returns A promise that resolves once the store is empty.
 */
export const clearBibleSeed = async () => {
  await db.verses.clear();
  await db.meta.bulkDelete([META_CHAPTER_COUNTS, META_SEEDED]);
  chapterCountsCache = null;
};

/**
 * Builds chapter numbers one-based from a count.
 *
 * @param chapterCount - How many chapters the book has.
 * @returns The numbers `1..chapterCount`.
 */
export const getContiguousChapterNumbers = (chapterCount: number) =>
  Array.from({ length: chapterCount }, (_, index) => index + 1);

const clampChapter = (chapters: Array<number>, chapter: number) =>
  chapters.includes(chapter) ? chapter : chapters[0];

const readChapterSnapshot = async (
  book: number,
  chapters: Array<number>,
  chapter: number
) => {
  const selectedChapter = clampChapter(chapters, chapter);

  return {
    chapters,
    chapter: selectedChapter,
    verses:
      selectedChapter === undefined
        ? []
        : await getVerses(book, selectedChapter),
  };
};

/**
 * Lists the chapter numbers of a book.
 *
 * @param book - The book number.
 * @returns The chapter numbers, empty when the book is unknown.
 */
export const getChapterNumbers = async (book: number) => {
  const counts = await readChapterCounts();
  const chapterCount = counts.find(([bookId]) => bookId === book)?.[1] ?? 0;

  return getContiguousChapterNumbers(chapterCount);
};

/**
 * Lists the books with their chapter counts, without loading any verses.
 *
 * @returns The book summaries in book order.
 */
export const getBookSummaries = async () => {
  const counts = await readChapterCounts();

  return counts.map(([id, chapterCount]) => ({ chapterCount, id }));
};

/**
 * Reads every verse of a chapter in verse order via one indexed range scan.
 *
 * @param book - The book number.
 * @param chapter - The chapter number.
 * @returns The chapter verses.
 */
export const getVerses = (book: number, chapter: number) =>
  db.verses
    .where("[book+chapter+verse]")
    .between([book, chapter, 0], [book, chapter, Number.MAX_SAFE_INTEGER])
    .toArray();

/**
 * Loads the chapter data the reader renders, clamping to a valid chapter.
 *
 * @param book - The book number.
 * @param chapter - The requested chapter number.
 * @param chapterCount - The known chapter count, if any.
 * @returns The snapshot with chapters and verses.
 */
export const getReaderSnapshot = async (
  book: number,
  chapter: number,
  chapterCount?: number
) => {
  const chapters =
    chapterCount === undefined
      ? await getChapterNumbers(book)
      : getContiguousChapterNumbers(chapterCount);

  return {
    book,
    ...(await readChapterSnapshot(book, chapters, chapter)),
  };
};

/**
 * Stores parsed verses in bulk.
 *
 * @param verses - The verses to store.
 * @returns A promise that resolves once the verses are stored.
 */
export const putVerses = (verses: Array<BibleVerse>) =>
  db.verses.bulkPut(verses);

const SEARCH_CACHE_LIMIT = 20;
const SEARCH_RESULT_LIMIT = 50;

const searchCache = new Map<string, Array<BibleVerse>>();

const normalizeQuery = (query: string) =>
  query.trim().normalize("NFC").toLowerCase();

const haystackOf = (verse: BibleVerse & { textSearch?: string }) =>
  verse.textSearch ?? verse.text.normalize("NFC").toLowerCase();

const getCachedSearch = (key: string) => {
  const rows = searchCache.get(key);

  if (rows === undefined) {
    return;
  }

  searchCache.delete(key);
  searchCache.set(key, rows);

  return rows;
};

const evictOldestSearch = () => {
  if (searchCache.size <= SEARCH_CACHE_LIMIT) {
    return;
  }

  const oldest = searchCache.keys().next().value;

  if (oldest !== undefined) {
    searchCache.delete(oldest);
  }
};

// Memoization write (command); searchVerses/versesTrigram memoize via this.
const memoizeSearch = (key: string, rows: Array<BibleVerse>) => {
  searchCache.delete(key);
  searchCache.set(key, rows);
  evictOldestSearch();
};

/**
 * Clears the in-memory search cache (tests call it directly; reseed calls it
 * from initializeBible so stale results never survive a reseed).
 *
 * @returns Nothing.
 */
export const clearSearchCache = () => {
  searchCache.clear();
};

const executeFullScan = async (needle: string, signal?: AbortSignal) => {
  const matchesNeedle = (verse: BibleVerse) =>
    haystackOf(verse).includes(needle);

  for (let len = needle.length - 1; len >= 2; len -= 1) {
    const prefix = getCachedSearch(needle.slice(0, len));

    if (prefix === undefined) {
      continue;
    }

    if (prefix.length < SEARCH_RESULT_LIMIT) {
      const narrowed = prefix
        .filter(matchesNeedle)
        .slice(0, SEARCH_RESULT_LIMIT);

      memoizeSearch(needle, narrowed);

      return narrowed;
    }
  }

  const rows = await versesMatching(matchesNeedle, SEARCH_RESULT_LIMIT, {
    signal,
  });

  memoizeSearch(needle, rows);

  return rows;
};

/**
 * Searches verse text across all books.
 *
 * Query: normalizes once and memoizes via memoizeSearch (command). Single
 * characters skip the scan entirely; a narrowing query reuses an exhaustive
 * cached prefix hit-set. Uses the trigram index when built, else scans.
 *
 * @param query - The search text.
 * @param options - Optional abort signal for a superseded search.
 * @returns Up to 50 matching verses.
 */
export const searchVerses = async (
  query: string,
  options?: { signal?: AbortSignal }
) => {
  const needle = normalizeQuery(query);

  if (needle.length < 2) {
    return [];
  }

  const signal = options?.signal;

  if (signal?.aborted) {
    throw signal.reason ?? new DOMException("Aborted", "AbortError");
  }

  const cached = getCachedSearch(needle);

  if (cached !== undefined) {
    return cached;
  }

  const indexed = await isTrigramIndexReady().catch(() => false);

  if (indexed) {
    return versesTrigram(query, options);
  }

  return executeFullScan(needle, signal);
};

/**
 * The fields needed to store a highlight.
 */
export interface HighlightInput {
  verseId: number;
  book: number;
  chapter: number;
  verse: number;
  text: string;
}

/**
 * Stores one highlight per verse, replacing any previous highlight.
 *
 * @returns A promise that resolves once the highlight is stored.
 */
export const upsertHighlight = ({
  verseId,
  book,
  chapter,
  verse,
  text,
}: HighlightInput) =>
  db.highlights.put({
    book,
    chapter,
    text,
    verse,
    verseId,
    color: DEFAULT_HIGHLIGHT_COLOR,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  });

/**
 * Stores highlights for many verses in one transaction.
 *
 * @param inputs - The highlights to store.
 * @returns A promise that resolves once the write commits.
 */
export const upsertHighlights = (inputs: Array<HighlightInput>) => {
  const now = Date.now();

  return db.highlights.bulkPut(
    inputs.map(({ verseId, book, chapter, verse, text }) => ({
      book,
      chapter,
      text,
      verse,
      verseId,
      color: DEFAULT_HIGHLIGHT_COLOR,
      createdAt: now,
      updatedAt: now,
    }))
  );
};

/**
 * Removes verse highlights in one transaction.
 *
 * @param verseIds - The verse ids to remove.
 * @returns A promise that resolves once the write commits.
 */
export const removeHighlights = (verseIds: Array<number>) =>
  db.highlights.bulkDelete(verseIds);

/**
 * Removes a verse highlight.
 *
 * @param verseId - The verse id.
 * @returns A promise that resolves once the highlight is removed.
 */
export const removeHighlight = (verseId: number) =>
  db.highlights.delete(verseId);

/**
 * Counts stored highlights.
 *
 * @returns The highlight count.
 */
export const countHighlights = () => db.highlights.count();

/** The trigram index schema version; bump to force a rebuild. */
export const TRIGRAM_VERSION = 1;

const META_TRIGRAM_VERSION = "trigramVersion";
const TRIGRAM_PUT_CHUNK = 1000;

/**
 * Splits text into extended grapheme clusters for Telugu.
 *
 * Naive UTF-16/code-point splits shatter conjuncts (\u0c15\u0c4d\u0c30\u0c3f)
 * and detach matras (\u0c15\u0c40); the segmenter keeps each akshara whole.
 *
 * @param text - The text to split.
 * @returns The grapheme clusters.
 */
/**
 * Builds the unique trigram set of normalized text, in first-seen order.
 *
 * Triples are code points, deliberately not grapheme clusters: a query sliced
 * mid-akshara segments differently in isolation than inside a row, so
 * grapheme triples can miss true matches. Every occurrence of the needle
 * contains its code-point triples whatever the surrounding text, and the
 * includes() verify step restores exact substring semantics.
 *
 * @param normalized - Text already NFC-normalized and lowercased.
 * @returns The unique trigrams.
 */
export const trigramsOf = (normalized: string) => {
  const chars = Array.from(normalized);
  const seen = new Set<string>();
  const out: Array<string> = [];

  for (let i = 0; i + 3 <= chars.length; i += 1) {
    const trigram = chars[i] + chars[i + 1] + chars[i + 2];

    if (!seen.has(trigram)) {
      seen.add(trigram);
      out.push(trigram);
    }
  }

  return out;
};

/**
 * Whether the trigram index is built for the current version.
 *
 * @returns True when the version key matches and postings exist.
 */
export const isTrigramIndexReady = async () => {
  const entry = await db.meta.get(META_TRIGRAM_VERSION);

  if (entry?.value !== TRIGRAM_VERSION) {
    return false;
  }

  return (await trigramsCount()) > 0;
};

/**
 * Builds the trigram index from every stored verse.
 *
 * Idempotent (put by trigram key) and resumable: an interrupted build leaves
 * the version key unset, so the next run rebuilds from scratch. Each chunked
 * put is its own transaction and an awaited commit is a yield point.
 */
export const buildTrigramIndex = async () => {
  if (await isTrigramIndexReady()) {
    return;
  }

  const postings = new Map<string, Array<number>>();

  // Chunked reads (1000 rows in memory at a time); writes chunk below too.
  for (let offset = 0; ; offset += TRIGRAM_PUT_CHUNK) {
    // eslint-disable-next-line no-await-in-loop, react-doctor/async-await-in-loop -- pages must read serially
    const page = await versesPaged(offset, TRIGRAM_PUT_CHUNK);

    for (const verse of page) {
      const haystack = haystackOf(verse);

      for (const trigram of trigramsOf(haystack)) {
        const ids = postings.get(trigram);

        if (ids === undefined) {
          postings.set(trigram, [verse.id]);
        } else {
          ids.push(verse.id);
        }
      }
    }

    if (page.length < TRIGRAM_PUT_CHUNK) {
      break;
    }
  }

  const rows = [...postings].map(([trigram, ids]) => ({ ids, trigram }));

  for (let start = 0; start < rows.length; start += TRIGRAM_PUT_CHUNK) {
    // eslint-disable-next-line no-await-in-loop, react-doctor/async-await-in-loop -- chunks must commit serially
    await trigramsBulkPut(rows.slice(start, start + TRIGRAM_PUT_CHUNK));
  }

  await db.meta.put({ key: META_TRIGRAM_VERSION, value: TRIGRAM_VERSION });
};

/**
 * Searches verses through the trigram index, verifying every candidate with
 * includes() so results match the full-scan semantics exactly.
 *
 * Falls back to the full scan when the query is too short for a trigram or
 * the index is missing/incomplete.
 *
 * @param query - The search text.
 * @returns Up to 50 matching verses.
 */
export const versesTrigram = async (
  query: string,
  options?: { signal?: AbortSignal }
) => {
  const needle = normalizeQuery(query);

  if (needle.length < 2) {
    return [];
  }

  const needles = trigramsOf(needle);

  if (needles.length === 0) {
    return executeFullScan(needle, options?.signal);
  }

  const postings = await Promise.all(needles.map((t) => trigramsGet(t)));

  if (postings.some((p) => p === undefined)) {
    return executeFullScan(needle, options?.signal);
  }

  // Intersect first (smallest posting outer), cap only after includes() verify
  // so no true match is lost. Postings are id-ordered, so candidates stay in
  // the same order a full scan would return.
  const sorted = postings
    .map((p) => p?.ids ?? [])
    .toSorted((a, b) => a.length - b.length);

  const [smallest = [], ...rest] = sorted;
  const keepers = rest.map((ids) => new Set(ids));
  const candidates: Array<number> = [];

  for (const id of smallest) {
    if (keepers.every((keep) => keep.has(id))) {
      candidates.push(id);
    }
  }

  if (candidates.length === 0) {
    memoizeSearch(needle, []);

    return [];
  }

  const rows = await versesBulkGet(candidates);

  const verified = rows
    .filter((verse) => haystackOf(verse).includes(needle))
    .slice(0, SEARCH_RESULT_LIMIT);

  memoizeSearch(needle, verified);

  return verified;
};

/**
 * Drops the trigram postings and version so the next reseed rebuilds.
 * Reseed calls it; tests call trigramsClear directly.
 *
 * @returns A promise that resolves once the index is cleared.
 */
export const resetTrigramIndex = async () => {
  await trigramsClear();
  await db.meta.bulkDelete([META_TRIGRAM_VERSION]);
};

/**
 * Lists highlights newest first, reading one bounded cursor window per page.
 *
 * @param page - The zero-based page; ignored without `pageSize`.
 * @param pageSize - The page size; omit for the full list.
 * @returns The highlights in reverse chronological order.
 */
export const getHighlights = async (page = 0, pageSize?: number) => {
  if (pageSize === undefined) {
    const highlights = await db.highlights.orderBy("updatedAt").toArray();

    return highlights.toReversed();
  }

  const start = Math.max(0, page) * pageSize;

  return db.highlights
    .orderBy("updatedAt")
    .newestFirst()
    .offset(start)
    .limit(pageSize)
    .toArray();
};
