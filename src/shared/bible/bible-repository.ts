import { db, DEFAULT_HIGHLIGHT_COLOR } from "./db";
import type { BibleVerse, ChapterCounts } from "./db";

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

/**
 * Searches verse text across all books.
 *
 * Single characters match tens of thousands of verses just to throw most of
 * them away at the limit, so they skip the full-table scan entirely.
 * NFC on the needle only keeps Telugu ZWJ/ZWNJ sequences intact with no per-row normalize.
 *
 * @param query - The search text.
 * @returns Up to 50 matching verses.
 */
export const searchVerses = (query: string) => {
  const needle = query.trim().normalize("NFC").toLowerCase();

  if (needle.length < 2) {
    return Promise.resolve([]);
  }

  return db.verses
    .filter((v: BibleVerse & { textSearch?: string }) =>
      v.textSearch
        ? v.textSearch.includes(needle)
        : v.text.normalize("NFC").toLowerCase().includes(needle)
    )
    .limit(50)
    .toArray();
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
