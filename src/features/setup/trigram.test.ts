import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vite-plus/test";

import {
  buildTrigramIndex,
  clearChapterCountsCache,
  isTrigramIndexReady,
  putVerses,
  resetTrigramIndex,
  searchVerses,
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

describe("telugu code-point trigrams", () => {
  it("splits conjuncts into code points (segmentation-independent by design)", () => {
    for (const word of CONJUNCTS) {
      // Triples must be substrings of the word itself: any row containing a
      // query contains its code-point triples, whatever the surrounding text.
      for (const trigram of trigramsOf(normalize(word))) {
        expect(word.includes(trigram)).toBe(true);
      }

      expect(trigramsOf(normalize(word))).toHaveLength(
        Math.max(0, Array.from(normalize(word)).length - 2)
      );
    }
  });

  it("keeps astral characters whole (Array.from, not code units)", () => {
    expect(trigramsOf("a\u{1F600}bc")).toStrictEqual([
      "a\u{1F600}b",
      "\u{1F600}bc",
    ]);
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

  it("matches the full scan even for queries sliced mid-akshara", async () => {
    const verseText =
      "\u0c06\u0c26\u0c3f\u0c2f\u0c02\u0c26\u0c41 \u0c15\u0c4d\u0c30\u0c3f\u0c38\u0c4d\u0c24\u0c41";

    await putVerses([
      {
        book: 1,
        chapter: 1,
        id: 11,
        text: verseText,
        textSearch: normalize(verseText),
        verse: 1,
      },
      {
        book: 1,
        chapter: 1,
        id: 12,
        text: "\u0c2f\u0c4b\u0c39\u0c3e\u0c28\u0c41",
        textSearch: normalize("\u0c2f\u0c4b\u0c39\u0c3e\u0c28\u0c41"),
        verse: 2,
      },
    ]);
    await buildTrigramIndex();

    // Raw 6-code-unit slices can split a grapheme cluster; the index must
    // still agree with the full scan on every slice of a real verse.
    for (let end = 2; end <= Math.min(12, verseText.length); end += 1) {
      const query = verseText.slice(0, end);
      const indexed = await versesTrigram(query);

      await resetTrigramIndex();
      const scanned = await searchVerses(query);
      await buildTrigramIndex();

      expect(
        indexed.map((v) => v.id).sort(),
        `query ${JSON.stringify(query)}`
      ).toStrictEqual(scanned.map((v) => v.id).sort());
    }
  });
});
