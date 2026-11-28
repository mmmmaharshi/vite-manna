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

interface BibleResponse {
  Book: Array<BibleBookJson>;
}

const VERSE_ID_PATTERN = /^\d+$/u;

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

const isChapter = (value: unknown): value is BibleChapter => {
  if (typeof value !== "object" || value === null || !("Verse" in value)) {
    return false;
  }

  return Array.isArray(value.Verse) && value.Verse.every(isVerseRow);
};

const isBook = (value: unknown): value is BibleBookJson => {
  if (typeof value !== "object" || value === null || !("Chapter" in value)) {
    return false;
  }

  return Array.isArray(value.Chapter) && value.Chapter.every(isChapter);
};

const isBibleResponse = (value: unknown): value is BibleResponse => {
  if (typeof value !== "object" || value === null || !("Book" in value)) {
    return false;
  }

  return Array.isArray(value.Book) && value.Book.every(isBook);
};

/**
 * Parses and validates the downloaded Bible JSON.
 *
 * @param json - The raw response text.
 * @returns The validated Bible response.
 */
export const parseBibleResponse = (json: string) => {
  const parsed: unknown = JSON.parse(json);

  if (!isBibleResponse(parsed)) {
    throw new Error("Bible data has an unexpected shape");
  }

  return parsed;
};

/**
 * Flattens the nested JSON into rows. Book, chapter and verse numbers come from
 * position, so the first book is 1 and the first verse of a chapter is 1.
 *
 * @param bible - The validated Bible response.
 * @returns The chapter counts and the verse rows.
 */
export const readBible = (bible: BibleResponse) => {
  const verses: Array<BibleVerse> = [];
  const chapterCounts: ChapterCounts = [];

  for (const [bookIndex, book] of bible.Book.entries()) {
    const bookNumber = bookIndex + 1;

    chapterCounts.push([bookNumber, book.Chapter.length]);

    for (const [chapterIndex, chapter] of book.Chapter.entries()) {
      for (const [verseIndex, verse] of chapter.Verse.entries()) {
        verses.push({
          book: bookNumber,
          chapter: chapterIndex + 1,
          id: Number(verse.Verseid),
          text: verse.Verse,
          verse: verseIndex + 1,
        });
      }
    }
  }

  return { chapterCounts, verses };
};
