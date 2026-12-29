import type { BibleVerse, ChapterCounts } from "../../shared/bible";

interface BibleVerseRow {
  Verse: string;
  Verseid: number | string;
}

interface BibleChapter {
  Verse: Array<BibleVerseRow>;
}

interface BibleBookJson {
  Chapter: Array<BibleChapter>;
}

/** The validated nested Bible payload, in book order. */
export interface BibleResponse {
  Book: Array<BibleBookJson>;
}

const VERSE_ID_PATTERN = /^\d+$/u;

const INVALID_BIBLE = "Bible data has an unexpected shape";

const EXPECTED_BOOKS = 66;

const EXPECTED_VERSES = 31_000;

const VERSE_TOLERANCE = 500;

const SCALE_CHECK_MIN_VERSES = 1000;

const isVerseId = (value: unknown): value is number | string =>
  typeof value === "number" ||
  (typeof value === "string" && VERSE_ID_PATTERN.test(value));

const isVerseRow = (value: unknown): value is BibleVerseRow => {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  if (!("Verse" in value) || !("Verseid" in value)) {
    return false;
  }

  return typeof value.Verse === "string" && isVerseId(value.Verseid);
};

const hasBooks = (value: unknown): value is { Book: Array<unknown> } => {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  return "Book" in value && Array.isArray(value.Book);
};

const hasChapters = (value: unknown): value is { Chapter: Array<unknown> } => {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  if (!("Chapter" in value)) {
    return false;
  }

  return Array.isArray(value.Chapter);
};

const hasVerses = (value: unknown): value is { Verse: Array<unknown> } => {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  if (!("Verse" in value)) {
    return false;
  }

  return Array.isArray(value.Verse);
};

const rejectBible = (): never => {
  throw new Error(INVALID_BIBLE);
};

const sampleBook = (
  book: { Chapter: Array<unknown> },
  samples: Array<unknown>
) => {
  let last: unknown;

  for (const chapter of book.Chapter) {
    if (hasVerses(chapter)) {
      if (chapter.Verse.length > 0) {
        samples.push(chapter.Verse.at(0));
        last = chapter.Verse.at(-1);
      }
    } else {
      rejectBible();
    }
  }

  return last;
};

const collectSamples = (books: Array<unknown>) => {
  const samples: Array<unknown> = [];

  let last: unknown;

  for (const book of books) {
    if (hasChapters(book)) {
      const verse = sampleBook(book, samples);

      if (verse !== undefined) {
        last = verse;
      }
    } else {
      rejectBible();
    }
  }

  const middle = books.at(Math.floor(books.length / 2));

  if (hasChapters(middle)) {
    const firstChapter = middle.Chapter.at(0);

    if (hasVerses(firstChapter) && firstChapter.Verse.length > 0) {
      samples.push(firstChapter.Verse.at(0));
    }
  }

  if (last !== undefined) {
    samples.push(last);
  }

  return samples;
};

const isBibleResponse = (value: unknown): value is BibleResponse => {
  if (!hasBooks(value)) {
    return false;
  }

  for (const book of value.Book) {
    if (!hasChapters(book)) {
      return false;
    }

    for (const chapter of book.Chapter) {
      if (!hasVerses(chapter)) {
        return false;
      }
    }
  }

  const samples = collectSamples(value.Book);

  return samples.every(isVerseRow);
};

/**
 * Validates an already-parsed Bible payload.
 *
 * Header shape (Book/Chapter/Verse arrays) is checked in full because it only
 * walks about a thousand chapters; verse rows are spot-checked (first row per
 * chapter, first row of the middle book, last row overall) instead of running
 * a regex over all 31k rows on every seed.
 *
 * @param payload - The parsed response body.
 * @returns The validated Bible response.
 */
export const parseBiblePayload = (payload: unknown) =>
  isBibleResponse(payload) ? payload : rejectBible();

/**
 * Parses and validates the downloaded Bible JSON text.
 *
 * @param json - The raw response text.
 * @returns The validated Bible response.
 */
export const parseBibleResponse = (json: string) =>
  parseBiblePayload(JSON.parse(json));

/**
 * Flattens the nested JSON into rows. Book, chapter and verse numbers come from
 * position, so the first book is 1 and the first verse of a chapter is 1.
 *
 * The verse array is pre-sized from one header-only count pass, so flattening
 * allocates once and never regrows. Payloads at full-Bible scale must hold 66
 * books and about 31k verses; smaller fixtures skip that check so unit tests
 * can use tiny payloads.
 *
 * @param bible - The validated Bible response.
 * @returns The chapter counts and the verse rows.
 */
export const readBible = (bible: BibleResponse) => {
  let total = 0;

  for (const book of bible.Book) {
    for (const chapter of book.Chapter) {
      total += chapter.Verse.length;
    }
  }

  if (
    total >= SCALE_CHECK_MIN_VERSES &&
    (bible.Book.length !== EXPECTED_BOOKS ||
      Math.abs(total - EXPECTED_VERSES) > VERSE_TOLERANCE)
  ) {
    rejectBible();
  }

  const verses: Array<BibleVerse> = [];

  verses.length = total;

  const chapterCounts: ChapterCounts = [];

  let index = 0;

  for (const [bookIndex, book] of bible.Book.entries()) {
    const bookNumber = bookIndex + 1;

    chapterCounts.push([bookNumber, book.Chapter.length]);

    for (const [chapterIndex, chapter] of book.Chapter.entries()) {
      const chapterNumber = chapterIndex + 1;

      for (const [verseIndex, row] of chapter.Verse.entries()) {
        const { Verse: text, Verseid: verseId } = row;

        verses[index] = {
          text,
          book: bookNumber,
          chapter: chapterNumber,
          id: Number(verseId),
          verse: verseIndex + 1,
          textSearch: text.normalize("NFC").toLowerCase(),
        };
        index += 1;
      }
    }
  }

  return { chapterCounts, verses };
};
