import { useCallback, useEffect, useMemo } from "react";

import {
  DEFAULT_HIGHLIGHT_COLOR,
  getHighlights,
  removeHighlight as removeHl,
  removeHighlights as removeHls,
  upsertHighlight as upsertHl,
  upsertHighlights as upsertHls,
} from "../../../shared/bible";
import type { BibleVerse } from "../../../shared/bible";
import { useHighlightStore } from "../store/highlight-store";

export const HIGHLIGHTS_LOAD_ERROR = "Unable to load highlights.";

const buildHighlight = (verse: BibleVerse) => {
  const now = Date.now();

  return {
    book: verse.book,
    chapter: verse.chapter,
    color: DEFAULT_HIGHLIGHT_COLOR,
    createdAt: now,
    text: verse.text,
    updatedAt: now,
    verse: verse.verse,
    verseId: verse.id,
  };
};

const toHighlightInput = (verse: BibleVerse) => ({
  book: verse.book,
  chapter: verse.chapter,
  text: verse.text,
  verse: verse.verse,
  verseId: verse.id,
});

/**
 * Loads highlight state and exposes add/remove actions backed by IndexedDB.
 *
 * @returns The highlight state and actions.
 */
export const useHighlights = () => {
  const highlights = useHighlightStore((s) => s.highlights);

  const highlightedIds = useMemo(
    () => new Set(highlights.map((highlight) => highlight.verseId)),
    [highlights]
  );

  const loaded = useHighlightStore((s) => s.loaded);
  const error = useHighlightStore((s) => s.error);
  const hydrate = useHighlightStore((s) => s.hydrate);
  const setError = useHighlightStore((s) => s.setError);
  const upsertLocal = useHighlightStore((s) => s.upsertLocal);
  const removeLocal = useHighlightStore((s) => s.removeLocal);

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      if (loaded) {
        return;
      }

      try {
        const hlList = await getHighlights();

        if (mounted) {
          hydrate(hlList);
        }
      } catch {
        if (mounted) {
          setError(HIGHLIGHTS_LOAD_ERROR);
        }
      }
    };

    void load();

    return () => {
      mounted = false;
    };
  }, [loaded, hydrate, setError]);

  const add = useCallback(
    async (verse: BibleVerse) => {
      const prev = highlights.find((h) => h.verseId === verse.id);

      upsertLocal(buildHighlight(verse));

      try {
        await upsertHl(toHighlightInput(verse));

        return true;
      } catch {
        if (prev === undefined) {
          removeLocal(verse.id);
        } else {
          upsertLocal(prev);
        }

        return false;
      }
    },
    [highlights, upsertLocal, removeLocal]
  );

  const addMany = useCallback(
    async (verses: Array<BibleVerse>) => {
      if (verses.length === 0) {
        return true;
      }

      const prev = new Map(highlights.map((h) => [h.verseId, h] as const));
      const rows = verses.map(buildHighlight);

      for (const row of rows) {
        upsertLocal(row);
      }

      try {
        await upsertHls(verses.map(toHighlightInput));

        return true;
      } catch {
        for (const row of rows) {
          const old = prev.get(row.verseId);

          if (old === undefined) {
            removeLocal(row.verseId);
          } else {
            upsertLocal(old);
          }
        }

        return false;
      }
    },
    [highlights, upsertLocal, removeLocal]
  );

  const remove = useCallback(
    async (verseId: number) => {
      const prev = highlights.find((h) => h.verseId === verseId);

      removeLocal(verseId);

      try {
        await removeHl(verseId);

        return true;
      } catch {
        if (prev !== undefined) {
          upsertLocal(prev);
        }

        return false;
      }
    },
    [highlights, removeLocal, upsertLocal]
  );

  const removeMany = useCallback(
    async (verseIds: Array<number>) => {
      if (verseIds.length === 0) {
        return true;
      }

      const targets = new Set(verseIds);
      const prev = highlights.filter((h) => targets.has(h.verseId));

      for (const verseId of targets) {
        removeLocal(verseId);
      }

      try {
        await removeHls([...targets]);

        return true;
      } catch {
        for (const row of prev) {
          upsertLocal(row);
        }

        return false;
      }
    },
    [highlights, removeLocal, upsertLocal]
  );

  return {
    add,
    addMany,
    error,
    highlightedIds,
    highlights,
    loaded,
    remove,
    removeMany,
  };
};
