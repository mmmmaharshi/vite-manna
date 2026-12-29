import { useEffect, useState } from "react";

import { attachBookNames, getBookSummaries } from "../../../shared/bible";
import type { NamedBook } from "../../../shared/bible";
import { recordLastCrash } from "../../../shared/lib/persistence";

const BOOKS_CACHE_KEY = "manna.cached-books";

const isRecord = (value: unknown): value is object =>
  typeof value === "object" && value !== null;

const isNamedBook = (value: unknown): value is NamedBook =>
  isRecord(value) &&
  "id" in value &&
  typeof value.id === "number" &&
  "chapterCount" in value &&
  typeof value.chapterCount === "number" &&
  "name" in value &&
  typeof value.name === "string";

const readStoredBooks = () => {
  try {
    const raw = localStorage.getItem(BOOKS_CACHE_KEY);

    if (raw === null) {
      return [];
    }

    const parsed: unknown = JSON.parse(raw);

    return Array.isArray(parsed) && parsed.every(isNamedBook) ? parsed : [];
  } catch (error) {
    recordLastCrash("Book cache read failed", String(error));

    return [];
  }
};

const writeStoredBooks = (books: Array<NamedBook>) => {
  try {
    localStorage.setItem(BOOKS_CACHE_KEY, JSON.stringify(books));
  } catch (error) {
    recordLastCrash("Book cache write failed", String(error));
  }
};

/**
 * The book list result.
 */
export interface UseBooksResult {
  books: Array<NamedBook>;
  hasLoadedBooks: boolean;
  reloadBooks: () => void;
}

let cachedBooks: Array<NamedBook> = readStoredBooks();
let cachedLoaded = false;
let inFlightBooks: Promise<Array<NamedBook>> | null = null;

const loadBooks = () => {
  if (inFlightBooks !== null) {
    return inFlightBooks;
  }

  const promise = getBookSummaries()
    .then((summaries) => {
      const mapped = attachBookNames(summaries);

      cachedBooks = mapped;
      cachedLoaded = true;
      writeStoredBooks(mapped);

      return mapped;
    })
    .finally(() => {
      inFlightBooks = null;
    });

  inFlightBooks = promise;

  return promise;
};

/**
 * Loads the book list once per session, sharing one module cache.
 *
 * @param enabled - Whether loading may start yet.
 * @returns The books, their load state, and a retry action.
 */
export const useBooks = (enabled = true) => {
  const [books, setBooks] = useState<Array<NamedBook>>(cachedBooks);
  const [hasLoadedBooks, setHasLoadedBooks] = useState(
    cachedLoaded || cachedBooks.length > 0
  );
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      if (!enabled) {
        return;
      }

      if (cachedLoaded && reloadToken === 0) {
        setBooks(cachedBooks);
        setHasLoadedBooks(true);

        return;
      }

      try {
        const mapped = await loadBooks();

        if (!mounted) {
          return;
        }

        setBooks(mapped);
        setHasLoadedBooks(true);
      } catch (error) {
        if (!mounted) {
          return;
        }

        recordLastCrash("Book list load failed", String(error));

        cachedLoaded = true;
        setHasLoadedBooks(true);
      }
    };

    void load();

    return () => {
      mounted = false;
    };
  }, [enabled, reloadToken]);

  return {
    books,
    hasLoadedBooks,
    reloadBooks: () => {
      cachedBooks = [];
      cachedLoaded = false;
      setBooks([]);
      setHasLoadedBooks(false);
      setReloadToken((token) => token + 1);
    },
  };
};
