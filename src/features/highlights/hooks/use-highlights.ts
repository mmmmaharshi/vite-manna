import { useCallback, useEffect } from "react";

import {
  countHighlights,
  DEFAULT_HIGHLIGHT_COLOR,
  getHighlightIds,
  getHighlights,
  removeHighlight as removeHl,
  removeHighlights as removeHls,
  upsertHighlight as upsertHl,
  upsertHighlights as upsertHls,
} from "../../../shared/bible";
import type { BibleVerse, Highlight } from "../../../shared/bible";
import { useHighlightStore } from "../store/highlight-store";

export const HIGHLIGHTS_LOAD_ERROR = "Unable to load highlights.";

export const HIGHLIGHT_SAVE_ERROR = "Unable to save highlight.";

export const HIGHLIGHT_REMOVE_ERROR = "Unable to remove highlight.";

const highlightBase = (verse: BibleVerse) => ({
  book: verse.book,
  chapter: verse.chapter,
  text: verse.text,
  verse: verse.verse,
  verseId: verse.id,
});

const buildHighlight = (verse: BibleVerse) => {
  const now = Date.now();

  return {
    ...highlightBase(verse),
    color: DEFAULT_HIGHLIGHT_COLOR,
    createdAt: now,
    updatedAt: now,
  };
};

const toHighlightInput = (verse: BibleVerse) => highlightBase(verse);

const selectWindow = (
  highlights: Array<Highlight>,
  pageSize: number | undefined,
  loadedFull: boolean
) => {
  if (pageSize === undefined) {
    return highlights;
  }

  if (loadedFull) {
    return highlights.slice(0, pageSize);
  }

  return highlights;
};

/**
 * Loads highlighted verse ids only, for reader membership checks.
 *
 * @returns The set of highlighted verse ids.
 */
export const useHighlightIds = () => {
  const highlightedIds = useHighlightStore((s) => s.highlightedIds);

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      try {
        const ids = await getHighlightIds();

        if (mounted) {
          useHighlightStore.getState().mergeHighlightedIds(ids);
        }
      } catch {
        return;
      }
    };

    void load();

    return () => {
      mounted = false;
    };
  }, []);

  return highlightedIds;
};

/**
 * Loads highlight state and exposes add/remove actions backed by IndexedDB.
 *
 * Without `pageSize` the full newest-first list loads once, so reader
 * membership sees every id. With `pageSize` only the newest window loads
 * and grows with `pageSize`, so large histories cost one bounded cursor read.
 *
 * @param pageSize - The newest rows to keep; omit for the full list.
 * @returns The highlight state and actions.
 */
export const useHighlights = (pageSize?: number) => {
  const highlights = useHighlightStore((s) => s.highlights);
  const loaded = useHighlightStore((s) => s.loaded);
  const loadedFull = useHighlightStore((s) => s.loadedFull);
  const total = useHighlightStore((s) => s.total);
  const error = useHighlightStore((s) => s.error);

  const highlightedIds = useHighlightStore((s) => s.highlightedIds);

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      const state = useHighlightStore.getState();

      if (pageSize === undefined) {
        if (state.loadedFull) {
          return;
        }

        try {
          const [rows, count] = await Promise.all([
            getHighlights(),
            countHighlights(),
          ]);

          if (!mounted) {
            return;
          }

          useHighlightStore.getState().hydrate(rows);
          useHighlightStore.getState().setTotal(count);
        } catch {
          if (mounted) {
            useHighlightStore.getState().setError(HIGHLIGHTS_LOAD_ERROR);
          }
        }

        return;
      }

      if (state.loadedFull) {
        return;
      }

      if (state.loaded && state.highlights.length >= pageSize) {
        return;
      }

      try {
        const [rows, count] = await Promise.all([
          getHighlights(0, pageSize),
          countHighlights(),
        ]);

        if (!mounted) {
          return;
        }

        useHighlightStore.getState().hydrate(rows, false);
        useHighlightStore.getState().setTotal(count);
      } catch {
        if (mounted) {
          useHighlightStore.getState().setError(HIGHLIGHTS_LOAD_ERROR);
        }
      }
    };

    void load();

    return () => {
      mounted = false;
    };
  }, [pageSize]);

  const visibleHighlights = selectWindow(highlights, pageSize, loadedFull);

  const hasMore =
    pageSize !== undefined &&
    total !== null &&
    visibleHighlights.length < total;

  const add = useCallback(async (verse: BibleVerse) => {
    const {
      highlights: current,
      removeLocal,
      upsertLocal,
    } = useHighlightStore.getState();

    const prev = current.find((h) => h.verseId === verse.id);

    upsertLocal(buildHighlight(verse));

    try {
      await upsertHl(toHighlightInput(verse));
    } catch {
      if (prev === undefined) {
        removeLocal(verse.id);
      } else {
        upsertLocal(prev);
      }

      throw new Error(HIGHLIGHT_SAVE_ERROR);
    }
  }, []);

  const addMany = useCallback(async (verses: Array<BibleVerse>) => {
    if (verses.length === 0) {
      return;
    }

    const {
      highlights: current,
      removeLocal,
      upsertManyLocal,
      upsertLocal,
    } = useHighlightStore.getState();

    const prev = new Map(current.map((h) => [h.verseId, h] as const));
    const rows = verses.map(buildHighlight);

    upsertManyLocal(rows);

    try {
      await upsertHls(verses.map(toHighlightInput));
    } catch {
      for (const row of rows) {
        const old = prev.get(row.verseId);

        if (old === undefined) {
          removeLocal(row.verseId);
        } else {
          upsertLocal(old);
        }
      }

      throw new Error(HIGHLIGHT_SAVE_ERROR);
    }
  }, []);

  const remove = useCallback(async (verseId: number) => {
    const state = useHighlightStore.getState();
    const prev = state.highlights.find((h) => h.verseId === verseId);
    const wasHighlighted = state.highlightedIds.has(verseId);
    const prevTotal = state.total;

    state.removeLocal(verseId);

    try {
      await removeHl(verseId);
    } catch {
      const current = useHighlightStore.getState();

      if (prev !== undefined) {
        current.upsertLocal(prev);
      } else if (wasHighlighted) {
        current.mergeHighlightedIds([verseId]);
      }

      current.setTotal(prevTotal);

      throw new Error(HIGHLIGHT_REMOVE_ERROR);
    }
  }, []);

  const removeMany = useCallback(async (verseIds: Array<number>) => {
    if (verseIds.length === 0) {
      return;
    }

    const state = useHighlightStore.getState();
    const targets = new Set(verseIds);
    const prevRows = state.highlights.filter((h) => targets.has(h.verseId));
    const prevIds = [...targets].filter((id) => state.highlightedIds.has(id));
    const prevTotal = state.total;

    state.removeManyLocal([...targets]);

    try {
      await removeHls([...targets]);
    } catch {
      const current = useHighlightStore.getState();

      if (prevRows.length > 0) {
        current.upsertManyLocal(prevRows);
      }

      if (prevIds.length > 0) {
        current.mergeHighlightedIds(prevIds);
      }

      current.setTotal(prevTotal);

      throw new Error(HIGHLIGHT_REMOVE_ERROR);
    }
  }, []);

  return {
    add,
    addMany,
    error,
    hasMore,
    highlightedIds,
    loaded,
    remove,
    removeMany,
    total,
    highlights: visibleHighlights,
  };
};
