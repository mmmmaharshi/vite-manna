import { getBibleBookName } from "../bible/books";
import { parsePositiveInteger } from "./parse-positive-integer";

/** Query parameters that identify a place in the reader. */
export const URL_PARAM_BOOK = "book";
export const URL_PARAM_CHAPTER = "chapter";
export const URL_PARAM_VERSE = "verse";

/** Query parameters delivered by the Web Share Target API. */
export const SHARE_PARAM_KEYS = ["title", "text", "url"] as const;

/**
 * Formats a reference: `యోహాను 3`, or `యోహాను 3:16` when a verse is given.
 *
 * @param book - The book number.
 * @param chapter - The chapter number.
 * @param verse - The verse number, if any.
 * @returns The formatted reference.
 */
export const formatReference = (
  book: number,
  chapter: number,
  verse?: number
) =>
  verse === undefined
    ? `${getBibleBookName(book)} ${chapter}`
    : `${getBibleBookName(book)} ${chapter}:${verse}`;

/** A stable pointer to one verse, passed as a unit instead of three numbers. */
export interface VerseRef {
  book: number;
  chapter: number;
  verse: number;
}

const SHARED_URL_PATTERN = /https?:\/\/[^\s]+/gu;

const parseSharedUrl = (candidate: string) => {
  try {
    const url = new URL(candidate, "https://manna.invalid");
    const book = parsePositiveInteger(url.searchParams.get(URL_PARAM_BOOK));
    const chapter = parsePositiveInteger(
      url.searchParams.get(URL_PARAM_CHAPTER)
    );

    if (book === null || chapter === null) {
      return null;
    }

    return {
      book,
      chapter,
      verse: parsePositiveInteger(url.searchParams.get(URL_PARAM_VERSE)),
    };
  } catch {
    return null;
  }
};

/**
 * Finds a Manna verse permalink inside shared text or a shared URL.
 *
 * @param value - The shared URL or text.
 * @returns The linked verse, or null when no reader link is present.
 */
export const parseSharedVerse = (value: string | null | undefined) => {
  if (value === null || value === undefined || value.trim() === "") {
    return null;
  }

  const trimmed = value.trim();
  const candidates = trimmed.match(SHARED_URL_PATTERN) ?? [trimmed];

  for (const candidate of candidates) {
    const parsed = parseSharedUrl(candidate.replace(/[),.;]+$/u, ""));

    if (parsed !== null) {
      return parsed;
    }
  }

  return null;
};

/**
 * A link to a verse on the current origin, without any hash or stale params.
 *
 * @param book - The book number.
 * @param chapter - The chapter number.
 * @param verse - The verse number.
 * @returns The absolute permalink URL.
 */
export const buildPermalinkUrl = (
  book: number,
  chapter: number,
  verse: number
) => {
  const url = new URL(window.location.href);

  url.searchParams.set(URL_PARAM_BOOK, String(book));
  url.searchParams.set(URL_PARAM_CHAPTER, String(chapter));
  url.searchParams.set(URL_PARAM_VERSE, String(verse));
  url.hash = "";

  return url.toString();
};
