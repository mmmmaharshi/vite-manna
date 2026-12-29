import "fake-indexeddb/auto";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";

import {
  clearChapterCountsCache,
  getChapterNumbers,
  getVerses,
  isBibleSeeded,
  markBibleSeeded,
  putVerses,
} from "../../shared/bible/bible-repository";
import { db } from "../../shared/bible/db";
import { initializeBible } from "./initialize-bible";

const BIBLE_JSON = JSON.stringify({
  Book: [
    {
      Chapter: [
        {
          Verse: [
            { Verse: "ఆదియందు", Verseid: 1001 },
            { Verse: "రెండవ", Verseid: 1002 },
          ],
        },
      ],
    },
    { Chapter: [{ Verse: [{ Verse: "మూడవ", Verseid: 2001 }] }] },
  ],
});

interface StubBible {
  Book: Array<{
    Chapter: Array<{ Verse: Array<{ Verse: string; Verseid: number }> }>;
  }>;
}

interface StubResponse {
  body: ReadableStream<Uint8Array> | null;
  headers: Headers;
  json: () => Promise<StubBible | null>;
  ok: boolean;
  status: number;
}

const stubBible: StubBible = JSON.parse(BIBLE_JSON);

const responseWith = (contentLength?: number) => ({
  body: new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(BIBLE_JSON));
      controller.close();
    },
  }),
  headers: new Headers(
    contentLength === undefined
      ? {}
      : { "content-length": String(contentLength) }
  ),
  json: () => Promise.resolve(stubBible),
  ok: true,
  status: 200,
});

let fetchCount = 0;

const stubFetch = (response: StubResponse) => {
  fetchCount = 0;
  vi.stubGlobal("fetch", () => {
    fetchCount += 1;

    return Promise.resolve(response);
  });
};

describe(initializeBible, () => {
  beforeEach(async () => {
    await Promise.all([db.verses.clear(), db.meta.clear()]);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("skips the download when the Bible is already seeded", async () => {
    await putVerses([{ book: 1, chapter: 1, id: 1, text: "seeded", verse: 1 }]);
    await markBibleSeeded([
      [1, 1],
      [2, 1],
    ]);
    stubFetch(responseWith());
    const progress: Array<number | null> = [];

    await expect(
      initializeBible((p) => progress.push(p))
    ).resolves.toBeTruthy();

    expect(fetchCount).toBe(0);
    expect(progress).toStrictEqual([100]);
  });

  it("reports determinate progress when the response has a content-length", async () => {
    stubFetch(responseWith(new TextEncoder().encode(BIBLE_JSON).length));
    const progress: Array<number | null> = [];

    await expect(
      initializeBible((p) => progress.push(p))
    ).resolves.toBeTruthy();

    expect(progress[0]).toBe(0);
    expect(progress).toContain(75);
    expect(progress.at(-1)).toBe(100);
  });

  it("reports indeterminate progress without a content-length", async () => {
    stubFetch(responseWith());
    const progress: Array<number | null> = [];

    await initializeBible((p) => progress.push(p));

    expect(progress[0]).toBeNull();
  });

  it("saves every verse and the chapter counts", async () => {
    stubFetch(responseWith());

    await initializeBible();

    await expect(isBibleSeeded()).resolves.toBeTruthy();
    await expect(getChapterNumbers(2)).resolves.toStrictEqual([1]);

    const verses = await getVerses(1, 1);

    expect(verses.map((v) => v.text)).toStrictEqual(["ఆదియందు", "రెండవ"]);
  });

  it("keeps the existing verses when the download fails", async () => {
    await putVerses([{ book: 1, chapter: 1, id: 1, text: "old", verse: 1 }]);
    stubFetch({
      body: null,
      headers: new Headers(),
      json: () => Promise.resolve(null),
      ok: false,
      status: 500,
    });

    await expect(initializeBible()).rejects.toThrow("Failed to load Bible");

    const verses = await getVerses(1, 1);

    expect(verses.map((v) => v.text)).toStrictEqual(["old"]);
    await expect(isBibleSeeded()).resolves.toBeFalsy();
  });

  it("throws when the response has no body", async () => {
    stubFetch({
      body: null,
      headers: new Headers(),
      json: () => Promise.resolve(null),
      ok: true,
      status: 200,
    });

    await expect(initializeBible()).rejects.toThrow(
      "Unable to read response stream"
    );
  });

  it("falls back to direct seeding when module workers are blocked", async () => {
    stubFetch(responseWith());
    vi.stubGlobal(
      "Worker",
      class {
        constructor() {
          throw new Error("Worker blocked");
        }
      }
    );

    await expect(initializeBible()).resolves.toBeTruthy();
    await expect(isBibleSeeded()).resolves.toBeTruthy();
  });

  it("refuses an empty Bible payload without destroying the seed", async () => {
    await putVerses([{ book: 1, chapter: 1, id: 1, text: "old", verse: 1 }]);
    await markBibleSeeded([[1, 1]]);
    await db.meta.bulkDelete(["chapterCounts"]);
    clearChapterCountsCache();
    vi.stubGlobal("fetch", () =>
      Promise.resolve({
        body: new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(
              new TextEncoder().encode(JSON.stringify({ Book: [] }))
            );
            controller.close();
          },
        }),
        headers: new Headers(),
        json: () => Promise.resolve({ Book: [] }),
        ok: true,
        status: 200,
      })
    );

    await expect(initializeBible()).rejects.toThrow("Bible data is empty");

    const verses = await getVerses(1, 1);

    expect(verses.map((v) => v.text)).toStrictEqual(["old"]);
    await expect(isBibleSeeded()).resolves.toBeFalsy();
  });
});
