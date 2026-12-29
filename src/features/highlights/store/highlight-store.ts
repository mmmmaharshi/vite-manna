import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";

import type { Highlight } from "../../../shared/bible";

/**
 * The highlight list state. `highlights` holds the full list when `loadedFull`
 * is true or the newest window otherwise. `highlightedIds` mirrors global
 * membership so rows subscribe to one boolean: duplicating the ids (one Set
 * alongside the row array, kept in sync in every mutator below) trades a
 * small 8-bytes-per-id copy for O(1) per-row subscription without scanning
 * rows on every render.
 */
export interface HighlightStore {
  highlights: Array<Highlight>;
  highlightedIds: Set<number>;
  loaded: boolean;
  loadedFull: boolean;
  total: number | null;
  error: string | null;
  hydrate: (highlights: Array<Highlight>, full?: boolean) => void;
  mergeHighlightedIds: (ids: Array<number>) => void;
  setTotal: (total: number | null) => void;
  setError: (message: string | null) => void;
  upsertLocal: (highlight: Highlight) => void;
  upsertManyLocal: (rows: Array<Highlight>) => void;
  removeLocal: (verseId: number) => void;
  removeManyLocal: (verseIds: Array<number>) => void;
}

const highlightIdsOf = (rows: Array<Highlight>) =>
  new Set(rows.map((highlight) => highlight.verseId));

/**
 * The highlight list store. Membership is derived once per update, here —
 * components select the boolean, never a new Set.
 */
export const useHighlightStore = create<HighlightStore>()(
  subscribeWithSelector((set) => ({
    error: null,
    highlightedIds: new Set<number>(),
    highlights: [],
    hydrate: (highlights, full = true) => {
      set((state) => ({
        error: null,
        highlightedIds: full
          ? highlightIdsOf(highlights)
          : new Set([...state.highlightedIds, ...highlightIdsOf(highlights)]),
        highlights,
        loaded: true,
        loadedFull: full || state.loadedFull,
      }));
    },
    loaded: false,
    loadedFull: false,
    mergeHighlightedIds: (ids) => {
      set((state) => ({
        highlightedIds: new Set([...state.highlightedIds, ...ids]),
      }));
    },
    removeLocal: (verseId) => {
      set((state) => {
        if (!state.highlightedIds.has(verseId)) {
          return state;
        }

        const highlightedIds = new Set(state.highlightedIds);

        highlightedIds.delete(verseId);

        return {
          highlightedIds,
          highlights: state.highlights.filter((h) => h.verseId !== verseId),
          total:
            state.total === null ? state.total : Math.max(0, state.total - 1),
        };
      });
    },
    removeManyLocal: (verseIds) => {
      set((state) => {
        const targets = new Set(verseIds);
        const removedIds = new Set<number>();

        for (const verseId of targets) {
          if (state.highlightedIds.has(verseId)) {
            removedIds.add(verseId);
          }
        }

        for (const highlight of state.highlights) {
          if (targets.has(highlight.verseId)) {
            removedIds.add(highlight.verseId);
          }
        }

        if (removedIds.size === 0) {
          return state;
        }

        const highlightedIds = new Set(state.highlightedIds);

        for (const verseId of removedIds) {
          highlightedIds.delete(verseId);
        }

        return {
          highlightedIds,
          highlights: state.highlights.filter((h) => !targets.has(h.verseId)),
          total:
            state.total === null
              ? state.total
              : Math.max(0, state.total - removedIds.size),
        };
      });
    },
    setError: (message) => {
      set({ error: message });
    },
    setTotal: (total) => {
      set({ total });
    },
    total: null,
    upsertLocal: (highlight) => {
      set((state) => ({
        highlightedIds: new Set(state.highlightedIds).add(highlight.verseId),
        highlights: [
          highlight,
          ...state.highlights.filter((h) => h.verseId !== highlight.verseId),
        ],
      }));
    },
    upsertManyLocal: (rows) => {
      set((state) => {
        const incoming = new Map(
          rows.map((row) => [row.verseId, row] as const)
        );
        const highlightedIds = new Set(state.highlightedIds);

        for (const verseId of incoming.keys()) {
          highlightedIds.add(verseId);
        }

        return {
          highlightedIds,
          highlights: [
            ...rows,
            ...state.highlights.filter((h) => !incoming.has(h.verseId)),
          ],
        };
      });
    },
  }))
);
