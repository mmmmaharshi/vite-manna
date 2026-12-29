import { useEffect } from "react";

import { parsePositiveInteger } from "../../shared/lib/parse-positive-integer";
import {
  flushScheduledReaderLocation,
  scheduleSaveReaderLocation,
} from "../../shared/lib/persistence";
import {
  parseSharedVerse,
  SHARE_PARAM_KEYS,
  URL_PARAM_BOOK,
  URL_PARAM_CHAPTER,
  URL_PARAM_VERSE,
} from "../../shared/lib/reference";
import { useSearchParams } from "../../shared/lib/search-params";
import { useReaderStore } from "./store/reader-store";

const goToSharedVerse = (value: string | null) => {
  const shared = parseSharedVerse(value);

  if (shared === null) {
    return;
  }

  const state = useReaderStore.getState();

  state.goToChapter(shared.book, shared.chapter);

  if (shared.verse !== null) {
    state.setPermalinkVerse(shared.verse);
  }
};

/**
 * Keeps the reader store, URL, and storage in sync both ways.
 *
 * @returns Nothing.
 */
export const useUrlSync = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const book = useReaderStore((state) => state.book);
  const chapter = useReaderStore((state) => state.chapter);
  const permalinkVerse = useReaderStore((state) => state.permalinkVerse);
  const chaptersByBook = useReaderStore((state) => state.chaptersByBook);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);

    goToSharedVerse(params.get("url") ?? params.get("text"));
  }, []);

  useEffect(() => {
    const queue = window.launchQueue;

    if (queue === undefined) {
      return;
    }

    queue.setConsumer((params) => {
      const [handle] = params.files;

      if (handle === undefined) {
        return;
      }

      void handle
        .getFile()
        .then(async (file) => {
          goToSharedVerse(await file.text());
        })
        .catch(() => undefined);
    });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      const nextBook = parsePositiveInteger(params.get(URL_PARAM_BOOK));
      const nextChapter = parsePositiveInteger(params.get(URL_PARAM_CHAPTER));

      if (nextBook === null || nextChapter === null) {
        return;
      }

      const state = useReaderStore.getState();

      state.goToChapter(nextBook, nextChapter);

      const nextVerse = parsePositiveInteger(params.get(URL_PARAM_VERSE));

      if (nextVerse !== null) {
        state.setPermalinkVerse(nextVerse);
      }
    };

    window.addEventListener("popstate", onPopState);

    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    const next = new URLSearchParams(searchParams);

    next.set(URL_PARAM_BOOK, String(book));
    next.set(URL_PARAM_CHAPTER, String(chapter));

    if (permalinkVerse === null) {
      next.delete(URL_PARAM_VERSE);
    } else {
      next.set(URL_PARAM_VERSE, String(permalinkVerse));
    }

    const hadShareParams = SHARE_PARAM_KEYS.some((key) =>
      searchParams.has(key)
    );

    for (const key of SHARE_PARAM_KEYS) {
      next.delete(key);
    }

    // WARNING: removing this equality check reintroduces a popstate write-back loop.
    if (
      !hadShareParams &&
      next.get(URL_PARAM_BOOK) === searchParams.get(URL_PARAM_BOOK) &&
      next.get(URL_PARAM_CHAPTER) === searchParams.get(URL_PARAM_CHAPTER) &&
      next.get(URL_PARAM_VERSE) === searchParams.get(URL_PARAM_VERSE)
    ) {
      return;
    }

    setSearchParams(next, { replace: true });
  }, [book, chapter, permalinkVerse, searchParams, setSearchParams]);

  useEffect(() => {
    scheduleSaveReaderLocation({ book, chapter, chaptersByBook });
  }, [book, chapter, chaptersByBook]);

  useEffect(() => {
    const flush = () => flushScheduledReaderLocation();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        flush();
      }
    };

    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);
};
