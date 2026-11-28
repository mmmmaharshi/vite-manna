import { useEffect } from "react";

import type { NamedBook } from "../../../shared/bible";
import type { ReaderSnapshot } from "../types";
import { prefetchReaderSnapshot } from "./use-reader-snapshot";

/**
 * Warms the cache for the chapters next to the one being read. Fires as soon
 * as the chapter is known instead of waiting for its snapshot, so the
 * neighbors load in parallel with the current chapter.
 *
 * @param book - The current book number.
 * @param chapter - The current chapter number.
 * @param selectedBook - The current book summary, if loaded.
 * @param _snapshot - Unused; kept so callers don't churn.
 * @returns Nothing.
 */
export const usePrefetchAdjacent = (
  book: number,
  chapter: number,
  selectedBook: NamedBook | undefined,
  _snapshot: ReaderSnapshot | null
) => {
  useEffect(() => {
    if (!selectedBook) {
      return;
    }

    const { chapterCount } = selectedBook;

    if (chapter > 1) {
      void prefetchReaderSnapshot(book, chapter - 1, chapterCount);
    }

    if (chapter < chapterCount) {
      void prefetchReaderSnapshot(book, chapter + 1, chapterCount);
    }
  }, [book, chapter, selectedBook]);
};
