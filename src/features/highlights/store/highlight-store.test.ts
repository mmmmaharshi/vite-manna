import { beforeEach, describe, expect, it } from "vite-plus/test";

import { selectHasHighlight, useHighlightStore } from "./highlight-store";

const highlight = (verseId: number, color = "yellow") => ({
  book: 1,
  chapter: 1,
  createdAt: verseId,
  text: `verse ${verseId}`,
  updatedAt: verseId,
  verse: verseId,
  color,
  verseId,
});

describe("highlight store", () => {
  beforeEach(() => {
    useHighlightStore.setState({
      error: null,
      highlightedIds: new Set(),
      highlights: [],
      loaded: false,
      loadedFull: false,
      total: null,
    });
  });

  describe("hydrate", () => {
    it("loads the highlights and clears any error", () => {
      useHighlightStore.getState().setError("Unable to load highlights.");
      useHighlightStore.getState().hydrate([highlight(1), highlight(2)]);

      const state = useHighlightStore.getState();

      expect(state.loaded).toBeTruthy();
      expect(state.error).toBeNull();
      expect(state.highlights).toHaveLength(2);
    });
  });

  describe("upsertManyLocal", () => {
    it("prepends the batch in order with one state update", () => {
      useHighlightStore.getState().hydrate([highlight(1)]);
      useHighlightStore
        .getState()
        .upsertManyLocal([highlight(2), highlight(3)]);

      expect(
        useHighlightStore.getState().highlights.map((h) => h.verseId)
      ).toStrictEqual([2, 3, 1]);
    });
  });

  describe("removeManyLocal", () => {
    it("drops the batch in one state update", () => {
      useHighlightStore.getState().hydrate([highlight(1), highlight(2)]);
      useHighlightStore.getState().removeManyLocal([1, 2]);

      expect(useHighlightStore.getState().highlights).toStrictEqual([]);
    });
  });

  describe("upsertLocal", () => {
    it("prepends the highlight and replaces text for the same verse", () => {
      useHighlightStore.getState().hydrate([highlight(1)]);
      useHighlightStore.getState().upsertLocal(highlight(2));
      useHighlightStore
        .getState()
        .upsertLocal({ ...highlight(1), text: "updated" });

      const state = useHighlightStore.getState();

      expect(state.highlights.map((h) => h.verseId)).toStrictEqual([1, 2]);
      expect(state.highlights[0].text).toBe("updated");
    });
  });

  describe("removeLocal", () => {
    it("drops the highlight", () => {
      useHighlightStore.getState().hydrate([highlight(1), highlight(2)]);

      useHighlightStore.getState().removeLocal(1);

      const state = useHighlightStore.getState();

      expect(state.highlights.map((h) => h.verseId)).toStrictEqual([2]);
    });

    it("keeps the list when the id is missing", () => {
      useHighlightStore.getState().hydrate([highlight(1)]);

      useHighlightStore.getState().removeLocal(9);

      expect(useHighlightStore.getState().highlights).toHaveLength(1);
    });
  });

  describe("setError", () => {
    it("stores and clears the message", () => {
      useHighlightStore.getState().setError("Unable to load highlights.");

      expect(useHighlightStore.getState().error).toBe(
        "Unable to load highlights."
      );

      useHighlightStore.getState().setError(null);

      expect(useHighlightStore.getState().error).toBeNull();
    });
  });

  describe("highlightedIds", () => {
    it("builds the membership set once on hydrate", () => {
      useHighlightStore.getState().hydrate([highlight(1), highlight(2)]);

      expect(useHighlightStore.getState().highlightedIds).toStrictEqual(
        new Set([1, 2])
      );
    });

    it("tracks upserts and removals in the store", () => {
      useHighlightStore.getState().hydrate([highlight(1)]);
      useHighlightStore.getState().upsertLocal(highlight(2));

      expect(selectHasHighlight(useHighlightStore.getState(), 2)).toBe(true);

      useHighlightStore.getState().removeManyLocal([1, 2]);

      expect(useHighlightStore.getState().highlightedIds.size).toBe(0);
    });
  });

  describe("selectHasHighlight", () => {
    it("returns a boolean and only notifies when it flips", () => {
      useHighlightStore.getState().hydrate([highlight(1), highlight(2)]);

      expect(selectHasHighlight(useHighlightStore.getState(), 1)).toBe(true);
      expect(selectHasHighlight(useHighlightStore.getState(), 9)).toBe(false);

      const seen: Array<boolean> = [];
      const unsubscribe = useHighlightStore.subscribe(
        (state) => selectHasHighlight(state, 1),
        (has) => {
          seen.push(has);
        }
      );

      useHighlightStore.getState().removeLocal(2);

      expect(seen).toStrictEqual([]);

      useHighlightStore.getState().removeLocal(1);

      expect(seen).toStrictEqual([false]);

      unsubscribe();
    });
  });
});
