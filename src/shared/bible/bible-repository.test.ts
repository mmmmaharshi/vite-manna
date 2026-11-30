import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vite-plus/test";

import {
  clearBibleSeed,
  clearChapterCountsCache,
  clearSearchCache,
  getBookSummaries,
  getChapterNumbers,
  getHighlights,
  getReaderSnapshot,
  getVerses,
  isBibleSeeded,
  markBibleSeeded,
  putVerses,
  removeHighlight,
  searchVerses,
  upsertHighlight,
} from "./bible-repository";
import { db } from "./db";

const versesFor = (book: number, chapter: number, texts: Array<string>) =>
  texts.map((text, index) => ({
    book,
    chapter,
    text,
    id: book * 1_000_000 + chapter * 1000 + index + 1,
    verse: index + 1,
  }));

describe("bible repository", () => {
  beforeEach(async () => {
    clearChapterCountsCache();
    clearSearchCache();
    await Promise.all([
      db.verses.clear(),
      db.meta.clear(),
      db.highlights.clear(),
    ]);
  });

  describe(isBibleSeeded, () => {
    it("reports unseeded until a seed is marked", async () => {
      await expect(isBibleSeeded()).resolves.toBeFalsy();

      await putVerses(versesFor(1, 1, ["a"]));
      await markBibleSeeded([
        [1, 3],
        [2, 1],
      ]);

      await expect(isBibleSeeded()).resolves.toBeTruthy();
    });

    it("reports unseeded when the flag has chapters but no verses", async () => {
      await markBibleSeeded([[1, 1]]);

      await expect(isBibleSeeded()).resolves.toBeFalsy();
    });

    it("reports unseeded when the flag has no chapter counts", async () => {
      await db.meta.put({ key: "bibleSeeded", value: true });

      await expect(isBibleSeeded()).resolves.toBeFalsy();
    });

    it("reports unseeded when the chapter counts are empty", async () => {
      await markBibleSeeded([]);

      await expect(isBibleSeeded()).resolves.toBeFalsy();
    });
  });

  describe(clearBibleSeed, () => {
    it("drops the verses and the marker", async () => {
      await putVerses(versesFor(1, 1, ["a"]));
      await markBibleSeeded([[1, 1]]);

      await clearBibleSeed();

      await expect(isBibleSeeded()).resolves.toBeFalsy();
      await expect(getVerses(1, 1)).resolves.toStrictEqual([]);
      await expect(getChapterNumbers(1)).resolves.toStrictEqual([]);
    });
  });

  describe(getChapterNumbers, () => {
    it("counts up to the seeded chapter count", async () => {
      await markBibleSeeded([
        [1, 3],
        [2, 1],
      ]);

      await expect(getChapterNumbers(1)).resolves.toStrictEqual([1, 2, 3]);
      await expect(getChapterNumbers(66)).resolves.toStrictEqual([]);
    });

    it("ignores chapter counts that are not pairs of numbers", async () => {
      await db.meta.put({ key: "chapterCounts", value: [[1, "x"]] });

      await expect(getChapterNumbers(1)).resolves.toStrictEqual([]);
    });
  });

  describe(getVerses, () => {
    it("returns a chapter in verse order", async () => {
      await putVerses([
        { book: 1, chapter: 1, id: 3, text: "third", verse: 3 },
        { book: 1, chapter: 1, id: 1, text: "first", verse: 1 },
      ]);

      const verses = await getVerses(1, 1);

      expect(verses.map((v) => v.text)).toStrictEqual(["first", "third"]);
    });
  });

  describe(getReaderSnapshot, () => {
    it("returns the requested chapter", async () => {
      await markBibleSeeded([[1, 2]]);
      await putVerses(versesFor(1, 2, ["b1", "b2"]));

      const snapshot = await getReaderSnapshot(1, 2);

      expect(snapshot.chapters).toStrictEqual([1, 2]);
      expect(snapshot.chapter).toBe(2);
      expect(snapshot.verses.map((v) => v.text)).toStrictEqual(["b1", "b2"]);
    });

    it("falls back to the first chapter for a chapter the book does not have", async () => {
      await markBibleSeeded([[1, 2]]);

      await expect(getReaderSnapshot(1, 9)).resolves.toMatchObject({
        chapter: 1,
        verses: [],
      });
    });
  });

  describe(getBookSummaries, () => {
    it("lists every seeded book with its chapter count", async () => {
      await markBibleSeeded([
        [1, 2],
        [2, 1],
      ]);

      await expect(getBookSummaries()).resolves.toStrictEqual([
        { chapterCount: 2, id: 1 },
        { chapterCount: 1, id: 2 },
      ]);
    });

    it("returns nothing without a seed", async () => {
      await expect(getBookSummaries()).resolves.toStrictEqual([]);
    });
  });

  describe(searchVerses, () => {
    it("matches case-insensitively and ignores a blank query", async () => {
      await putVerses([
        { book: 1, chapter: 1, id: 1, text: "In the beginning God", verse: 1 },
        { book: 1, chapter: 1, id: 2, text: "the darkness", verse: 2 },
      ]);

      const matches = await searchVerses("GOD");

      expect(matches.map((v) => v.id)).toStrictEqual([1]);
      await expect(searchVerses("   ")).resolves.toStrictEqual([]);
    });

    it("skips one-character queries without scanning the table", async () => {
      await putVerses([
        { book: 1, chapter: 1, id: 1, text: "In the beginning God", verse: 1 },
      ]);

      await expect(searchVerses("a")).resolves.toStrictEqual([]);
    });

    it("caps the results", async () => {
      await putVerses(
        versesFor(
          1,
          1,
          Array.from({ length: 60 }, () => "manna")
        )
      );

      const results = await searchVerses("manna");

      expect(results).toHaveLength(50);
    });

    it("discards a superseded search without crashing", async () => {
      await putVerses(
        versesFor(1, 1, ["manna bread from heaven", "daily manna provision"])
      );

      const stale = new AbortController();

      const pending = searchVerses("manna stale query", {
        signal: stale.signal,
      });

      stale.abort();

      await expect(pending).rejects.toMatchObject({ name: "AbortError" });

      const fresh = await searchVerses("manna");

      expect(fresh.map((v) => v.id)).toHaveLength(2);
    });

    it("serves a repeated query from the memo without rescanning", async () => {
      await putVerses([
        { book: 1, chapter: 1, id: 1, text: "god is good", verse: 1 },
        { book: 1, chapter: 1, id: 2, text: "godly love endures", verse: 2 },
        { book: 1, chapter: 1, id: 3, text: "unrelated verse", verse: 3 },
      ]);

      const first = await searchVerses("god");

      expect(first.map((v) => v.id)).toStrictEqual([1, 2]);

      await db.verses.clear();

      const repeated = await searchVerses("god");

      expect(repeated.map((v) => v.id)).toStrictEqual([1, 2]);
    });
  });

  describe(upsertHighlight, () => {
    it("stores one highlight per verse with the default color", async () => {
      await upsertHighlight({
        book: 43,
        chapter: 3,
        text: "For God so loved",
        verse: 16,
        verseId: 7,
      });
      await upsertHighlight({
        book: 43,
        chapter: 3,
        text: "For God so loved the world",
        verse: 16,
        verseId: 7,
      });

      const highlights = await getHighlights();

      expect(highlights).toHaveLength(1);
      expect(highlights[0]).toMatchObject({
        color: "yellow",
        text: "For God so loved the world",
        verseId: 7,
      });
    });
  });

  describe(getHighlights, () => {
    it("returns the most recently updated first, and removes by verse", async () => {
      await db.highlights.bulkPut([
        {
          book: 1,
          chapter: 1,
          color: "yellow",
          createdAt: 1,
          text: "old",
          updatedAt: 1,
          verse: 1,
          verseId: 1,
        },
        {
          book: 1,
          chapter: 2,
          color: "blue",
          createdAt: 2,
          text: "new",
          updatedAt: 2,
          verse: 1,
          verseId: 2,
        },
      ]);

      const newestFirst = await getHighlights();

      expect(newestFirst.map((h) => h.verseId)).toStrictEqual([2, 1]);

      await removeHighlight(2);

      const afterRemove = await getHighlights();

      expect(afterRemove.map((h) => h.verseId)).toStrictEqual([1]);
    });

    it("pages newest-first through the cursor without loading the full list", async () => {
      await db.highlights.bulkPut(
        [1, 2, 3, 4, 5].map((n) => ({
          book: 1,
          chapter: 1,
          color: "yellow",
          createdAt: n,
          text: `verse ${n}`,
          updatedAt: n,
          verse: n,
          verseId: n,
        }))
      );

      const first = await getHighlights(0, 2);
      const second = await getHighlights(1, 2);
      const third = await getHighlights(2, 2);

      expect(first.map((h) => h.verseId)).toStrictEqual([5, 4]);
      expect(second.map((h) => h.verseId)).toStrictEqual([3, 2]);
      expect(third.map((h) => h.verseId)).toStrictEqual([1]);
    });
  });
});
