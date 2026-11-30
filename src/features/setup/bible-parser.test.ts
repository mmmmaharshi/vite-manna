import { describe, expect, it } from "vite-plus/test";

import { parseBibleResponse, readBible } from "./bible-parser";

const FIXTURE = JSON.stringify({
  Book: [
    {
      Chapter: [
        {
          Verse: [
            { Verse: "ఆదియందు", Verseid: 1001 },
            { Verse: "రెండవ", Verseid: 1002 },
          ],
        },
        { Verse: [{ Verse: "మూడవ", Verseid: 2001 }] },
      ],
    },
    { Chapter: [{ Verse: [{ Verse: "నాలుగవ", Verseid: 3001 }] }] },
  ],
});

describe(readBible, () => {
  it("numbers books, chapters and verses from their position", () => {
    const { verses } = readBible(parseBibleResponse(FIXTURE));

    expect(verses.map((verse) => verse.book)).toStrictEqual([1, 1, 1, 2]);
    expect(verses.map((verse) => verse.chapter)).toStrictEqual([1, 1, 2, 1]);
    expect(verses.map((verse) => verse.verse)).toStrictEqual([1, 2, 1, 1]);
    expect(verses.map((verse) => verse.id)).toStrictEqual([
      1001, 1002, 2001, 3001,
    ]);
    expect(verses[0].text).toBe("ఆదియందు");
  });

  it("reports the chapter count of every book in order", () => {
    const { chapterCounts } = readBible(parseBibleResponse(FIXTURE));

    expect(chapterCounts).toStrictEqual([
      [1, 2],
      [2, 1],
    ]);
  });

  it("rejects JSON that is not a Bible response", () => {
    expect(() => parseBibleResponse("[]")).toThrow("unexpected shape");
    expect(() => parseBibleResponse("{}")).toThrow("unexpected shape");
    expect(() => parseBibleResponse("null")).toThrow("unexpected shape");
  });

  it("rejects books whose chapters are not arrays", () => {
    expect(() =>
      parseBibleResponse(JSON.stringify({ Book: [{ Chapter: {} }] }))
    ).toThrow("unexpected shape");
  });

  it("rejects chapters whose verses are not arrays", () => {
    expect(() =>
      parseBibleResponse(
        JSON.stringify({ Book: [{ Chapter: [{ Verse: {} }] }] })
      )
    ).toThrow("unexpected shape");
  });

  it("accepts the shipped zero-padded string ids and coerces them", () => {
    const shipped = JSON.stringify({
      Book: [
        {
          Chapter: [
            {
              Verse: [
                { Verse: "ఆదియందు", Verseid: "00000000" },
                { Verse: "రెండవ", Verseid: "00000001" },
              ],
            },
          ],
        },
      ],
    });

    const { verses } = readBible(parseBibleResponse(shipped));

    expect(verses.map((verse) => verse.id)).toStrictEqual([0, 1]);
    expect(verses[0].textSearch).toBe("ఆదియందు");
  });

  it("rejects verse rows with a bad shape", () => {
    const missingText = JSON.stringify({
      Book: [{ Chapter: [{ Verse: [{ Verseid: 1 }] }] }],
    });

    const badId = JSON.stringify({
      Book: [{ Chapter: [{ Verse: [{ Verse: "x", Verseid: "12x" }] }] }],
    });

    const emptyId = JSON.stringify({
      Book: [{ Chapter: [{ Verse: [{ Verse: "x", Verseid: "" }] }] }],
    });

    expect(() => parseBibleResponse(missingText)).toThrow("unexpected shape");
    expect(() => parseBibleResponse(badId)).toThrow("unexpected shape");
    expect(() => parseBibleResponse(emptyId)).toThrow("unexpected shape");
  });

  it("rejects invalid JSON", () => {
    expect(() => parseBibleResponse("{")).toThrow(/JSON/u);
  });

  it("stores textSearch NFC-normalized and lowercased", () => {
    // \u0c48 decomposes under NFD (\u0c46 + \u0c56); \u0c40 does not.
    const nfd = "\u0c15\u0c48".normalize("NFD");
    const { verses } = readBible(
      parseBibleResponse(
        JSON.stringify({
          Book: [{ Chapter: [{ Verse: [{ Verse: nfd, Verseid: 1 }] }] }],
        })
      )
    );

    expect(nfd).not.toBe("\u0c15\u0c48");
    expect(verses[0]?.textSearch).toBe("\u0c15\u0c48");
  });
});
