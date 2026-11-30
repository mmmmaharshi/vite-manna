import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vite-plus/test";

import {
  buildTrigramIndex,
  clearChapterCountsCache,
  isTrigramIndexReady,
  putVerses,
  searchVerses,
  splitGraphemes,
  trigramsOf,
  versesTrigram,
} from "../../shared/bible/bible-repository";
import { db } from "../../shared/bible/db";

const normalize = (text: string) => text.normalize("NFC").toLowerCase();

const CONJUNCTS = [
  "\u0c15\u0c4d\u0c30\u0c3f",
  "\u0c38\u0c4d\u0c24\u0c4d\u0c30\u0c40",
  "\u0c15\u0c4d\u0c37",
  "\u0c24\u0c4d\u0c30",
];

describe("telugu grapheme trigrams", () => {
  it("keeps conjuncts intact where naive UTF-16 split breaks them", () => {
    for (const word of CONJUNCTS) {
      // Naive code-unit split shatters the conjunct into pieces.
      expect([...word].length).toBeGreaterThan(splitGraphemes(word).length);
      expect(splitGraphemes(word)).toStrictEqual([word]);
    }
  });

  it("keeps base + matra together (naive split separates them)", () => {
    const word = "\u0c15\u0c40"; // \u0c15\u0c40

    expect([...word].length).toBe(2);
    expect(splitGraphemes(word)).toStrictEqual([word]);
  });

  it("normalizes NFC on both sides before comparing", () => {
    // \u0c48 decomposes under NFD (\u0c46 + \u0c56); \u0c40 does not.
    const nfc = "\u0c15\u0c48";
    const nfd = nfc.normalize("NFD");

    expect(nfd).not.toBe(nfc);
    expect(normalize(nfd)).toBe(normalize(nfc));
    expect(trigramsOf(normalize(nfd))).toStrictEqual(
      trigramsOf(normalize(nfc))
    );
  });

  it("emits unique grapheme trigrams in first-seen order", () => {
    const text = normalize("\u0c05\u0c06\u0c07\u0c05\u0c06\u0c07");

    expect(trigramsOf(text)).toStrictEqual([
      "\u0c05\u0c06\u0c07",
      "\u0c06\u0c07\u0c05",
      "\u0c07\u0c05\u0c06",
    ]);
  });
});

describe("versesTrigram", () => {
  beforeEach(async () => {
    await Promise.all([db.verses.clear(), db.meta.clear()]);
    clearChapterCountsCache();
  });

  it("matches includes() semantics and falls back without an index", async () => {
    const first = "\u0c06\u0c26\u0c3f\u0c2f\u0c02\u0c26\u0c41";
    const second = "\u0c30\u0c46\u0c02\u0c21\u0c35";

    await putVerses([
      {
        book: 1,
        chapter: 1,
        id: 1,
        text: first,
        textSearch: normalize(first),
        verse: 1,
      },
      {
        book: 1,
        chapter: 1,
        id: 2,
        text: second,
        textSearch: normalize(second),
        verse: 2,
      },
    ]);

    // No index yet: falls back to the full scan.
    await expect(isTrigramIndexReady()).resolves.toBe(false);
    await expect(versesTrigram(first)).resolves.toHaveLength(1);

    await buildTrigramIndex();
    await expect(isTrigramIndexReady()).resolves.toBe(true);

    const indexed = await versesTrigram(first);
    const scanned = await searchVerses(first);

    expect(indexed.map((v) => v.id)).toStrictEqual(scanned.map((v) => v.id));

    // Short queries skip the index, like searchVerses.
    await expect(versesTrigram("\u0c05")).resolves.toStrictEqual([]);

    // buildTrigramIndex is idempotent: rebuilding changes nothing.
    await buildTrigramIndex();
    const again = await versesTrigram(first);

    expect(again.map((v) => v.id)).toStrictEqual([1]);
  });
});
