import { useEffect, useRef } from "react";

import type { NamedBook } from "../../../shared/bible";
import type { ReaderSnapshot } from "../types";
import { prefetchReaderSnapshot } from "./use-reader-snapshot";

const schedulePrefetch = (
  book: number,
  target: number | null,
  chapterCount: number
) => {
  if (target === null) {
    return null;
  }

  const next = target;

  if ("requestIdleCallback" in window) {
    const handle = window.requestIdleCallback(() => {
      void prefetchReaderSnapshot(book, next, chapterCount);
    });

    return () => window.cancelIdleCallback(handle);
  }

  const handle = window.setTimeout(() => {
    void prefetchReaderSnapshot(book, next, chapterCount);
  }, 100);

  return () => window.clearTimeout(handle);
};

/**
 * Warms the cache for the one chapter the reader is moving toward. Tracks
 * the last nav delta so forward reads prefetch only next (and back reads
 * only prev) instead of both, halving prefetch I/O. Fires off the critical
 * path when the browser is idle, and a nav supersedes the pending prefetch.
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
  const prev = useRef<{ book: number; chapter: number } | null>(null);

  useEffect(() => {
    let target: number | null = null;
    let count = 0;

    if (selectedBook !== undefined) {
      const { chapterCount } = selectedBook;
      const last = prev.current;

      prev.current = { book, chapter };

      count = chapterCount;

      if (last !== null && last.book === book) {
        if (chapter > last.chapter && chapter < chapterCount) {
          target = chapter + 1;
        } else if (chapter < last.chapter && chapter > 1) {
          target = chapter - 1;
        }
      } else if (chapter < chapterCount) {
        target = chapter + 1;
      } else if (chapter > 1) {
        target = chapter - 1;
      }
    }

    const cleanup = schedulePrefetch(book, target, count);

    return () => cleanup?.();
  }, [book, chapter, selectedBook]);
};
