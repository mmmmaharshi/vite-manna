import { create } from "zustand";

import type { Highlight } from "../../../shared/bible";

/**
 * The highlight list state. `highlights` holds the full list when `loadedFull`
 * is true (reader membership needs every id) or the newest window otherwise.
 */
export interface HighlightStore {
  highlights: Array<Highlight>;
  loaded: boolean;
  loadedFull: boolean;
  total: number | null;
  error: string | null;
  hydrate: (highlights: Array<Highlight>, full?: boolean) => void;
  setTotal: (total: number | null) => void;
  setError: (message: string | null) => void;
  upsertLocal: (highlight: Highlight) => void;
  upsertManyLocal: (rows: Array<Highlight>) => void;
  removeLocal: (verseId: number) => void;
  removeManyLocal: (verseIds: Array<number>) => void;
}

/**
 * The highlight list store. Membership is derived from `highlights`, never
 * stored twice.
 */
export const useHighlightStore = create<HighlightStore>((set) => ({
  error: null,
  highlights: [],
  hydrate: (highlights, full = true) => {
    set((state) => ({
      highlights,
      error: null,
      loaded: true,
      loadedFull: full || state.loadedFull,
    }));
  },
  loaded: false,
  loadedFull: false,
  removeLocal: (verseId) => {
    set((state) => ({
      highlights: state.highlights.filter((h) => h.verseId !== verseId),
      total:
        state.total === null ||
        !state.highlights.some((h) => h.verseId === verseId)
          ? state.total
          : Math.max(0, state.total - 1),
    }));
  },
  removeManyLocal: (verseIds) => {
    set((state) => {
      const targets = new Set(verseIds);

      const removed = state.highlights.filter((h) =>
        targets.has(h.verseId)
      ).length;

      return {
        highlights: state.highlights.filter((h) => !targets.has(h.verseId)),
        total:
          state.total === null || removed === 0
            ? state.total
            : Math.max(0, state.total - removed),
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
      highlights: [
        highlight,
        ...state.highlights.filter((h) => h.verseId !== highlight.verseId),
      ],
    }));
  },
  upsertManyLocal: (rows) => {
    set((state) => {
      const incoming = new Map(rows.map((row) => [row.verseId, row] as const));

      return {
        highlights: [
          ...rows,
          ...state.highlights.filter((h) => !incoming.has(h.verseId)),
        ],
      };
    });
  },
}));
