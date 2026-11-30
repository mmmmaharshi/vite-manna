import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vite-plus/test";

import { closeDatabase, db } from "./db";

type LegacyId = number | string;

const highlightRow = (verseId: LegacyId, updatedAt: number) => ({
  book: 1,
  chapter: 1,
  color: "yellow",
  createdAt: 1,
  text: "row",
  verse: 1,
  updatedAt,
  verseId,
});

const deleteDatabase = () => {
  const { promise, resolve, reject } = Promise.withResolvers<undefined>();
  const request = indexedDB.deleteDatabase("BibleDB");

  request.addEventListener("success", () => {
    resolve(undefined);
  });
  request.addEventListener("error", () => {
    reject(request.error);
  });
  request.addEventListener("blocked", () => {
    reject(new Error("database delete blocked"));
  });

  return promise;
};

const openAt = (version: number, build: (database: IDBDatabase) => void) => {
  const { promise, resolve, reject } = Promise.withResolvers<undefined>();
  const request = indexedDB.open("BibleDB", version);

  request.addEventListener("upgradeneeded", () => {
    build(request.result);
  });
  request.addEventListener("success", () => {
    request.result.close();
    resolve(undefined);
  });
  request.addEventListener("error", () => {
    reject(request.error);
  });

  return promise;
};

const openCurrent = () => {
  const { promise, resolve, reject } = Promise.withResolvers<IDBDatabase>();
  const request = indexedDB.open("BibleDB");

  request.addEventListener("success", () => {
    resolve(request.result);
  });
  request.addEventListener("error", () => {
    reject(request.error);
  });

  return promise;
};

const putLegacyRows = (
  store: string,
  rows: Array<Record<string, LegacyId | number | string>>
) =>
  openCurrent().then((database) => {
    const { promise, resolve, reject } = Promise.withResolvers<undefined>();
    const tx = database.transaction(store, "readwrite");
    const objectStore = tx.objectStore(store);

    for (const row of rows) {
      objectStore.put(row);
    }

    tx.addEventListener("complete", () => {
      database.close();
      resolve(undefined);
    });
    tx.addEventListener("error", () => {
      reject(tx.error);
    });

    return promise;
  });

const listStores = () =>
  openCurrent().then((database) => {
    const names: Array<string> = [];

    for (let i = 0; i < database.objectStoreNames.length; i += 1) {
      const name = database.objectStoreNames.item(i);

      if (name !== null) {
        names.push(name);
      }
    }

    database.close();

    return names;
  });

const listVerseIndexes = () =>
  openCurrent().then((database) => {
    const { promise, resolve, reject } = Promise.withResolvers<Array<string>>();
    const tx = database.transaction("verses", "readonly");
    const indexes = tx.objectStore("verses").indexNames;
    const names: Array<string> = [];

    for (let i = 0; i < indexes.length; i += 1) {
      const name = indexes.item(i);

      if (name !== null) {
        names.push(name);
      }
    }

    tx.addEventListener("complete", () => {
      database.close();
      resolve(names);
    });
    tx.addEventListener("error", () => {
      reject(tx.error);
    });

    return promise;
  });

describe("bible database", () => {
  beforeEach(async () => {
    closeDatabase();

    await deleteDatabase();
  });

  it("reads and writes meta rows", async () => {
    await db.meta.put({ key: "bibleSeeded", value: true });
    await expect(db.meta.get("bibleSeeded")).resolves.toMatchObject({
      value: true,
    });
    await expect(db.meta.get("missing")).resolves.toBeUndefined();

    await db.meta.bulkDelete(["bibleSeeded"]);
    await expect(db.meta.get("bibleSeeded")).resolves.toBeUndefined();
  });

  it("reads verses in index order and scans with a limit", async () => {
    await db.verses.bulkPut([
      { book: 1, chapter: 1, id: 3, text: "third", verse: 3 },
      { book: 1, chapter: 1, id: 1, text: "first", verse: 1 },
      { book: 1, chapter: 2, id: 2, text: "other", verse: 1 },
    ]);

    await expect(
      db.verses
        .where("[book+chapter+verse]")
        .between([1, 1, 0], [1, 1, Number.MAX_SAFE_INTEGER])
        .toArray()
    ).resolves.toMatchObject([{ id: 1 }, { id: 3 }]);

    await expect(
      db.verses
        .filter((verse) => verse.text.includes("i"))
        .limit(1)
        .toArray()
    ).resolves.toHaveLength(1);
  });

  it("orders, counts, and removes highlights", async () => {
    await db.highlights.put({ ...highlightRow(7, 2), verseId: 7 });
    await db.highlights.bulkPut([
      { ...highlightRow(9, 3), verseId: 9 },
      { ...highlightRow(8, 1), verseId: 8 },
    ]);
    await expect(db.highlights.count()).resolves.toBe(3);

    await expect(
      db.highlights.orderBy("updatedAt").toArray()
    ).resolves.toMatchObject([{ verseId: 8 }, { verseId: 7 }, { verseId: 9 }]);

    await db.highlights.delete(7);
    await expect(db.highlights.count()).resolves.toBe(2);
  });

  it("migrates auto-increment highlights, deduping by newest", async () => {
    await openAt(1, (database) => {
      const verses = database.createObjectStore("verses", { keyPath: "id" });

      verses.createIndex("book", "book");
      verses.createIndex("[book+chapter]", ["book", "chapter"]);
      database.createObjectStore("meta", { keyPath: "key" });

      const highlights = database.createObjectStore("highlights", {
        autoIncrement: true,
        keyPath: "id",
      });

      highlights.createIndex("verseId", "verseId");
      highlights.createIndex("updatedAt", "updatedAt");
      database.createObjectStore("readingHistory", { keyPath: "id" });
    });

    await putLegacyRows("verses", [
      { book: 1, chapter: 1, id: 1, text: "kept", verse: 1 },
    ]);
    await putLegacyRows("highlights", [
      highlightRow(7, 1),
      highlightRow(7, 2),
      highlightRow(8, 3),
      highlightRow("junk", 4),
    ]);
    await putLegacyRows("readingHistory", [{ id: 1 }]);

    await expect(
      db.verses
        .where("[book+chapter+verse]")
        .between([1, 1, 0], [1, 1, Number.MAX_SAFE_INTEGER])
        .toArray()
    ).resolves.toMatchObject([{ id: 1, text: "kept" }]);

    const found = await db.highlights.orderBy("updatedAt").toArray();

    await expect(found).toMatchObject([
      { updatedAt: 2, verseId: 7 },
      { updatedAt: 3, verseId: 8 },
    ]);

    await expect(listStores()).resolves.toStrictEqual([
      "highlights",
      "meta",
      "trigrams",
      "verses",
    ]);

    await expect(listVerseIndexes()).resolves.toStrictEqual([
      "[book+chapter+verse]",
    ]);
  });

  it("carries a staged highlightsV12-only database forward", async () => {
    await openAt(1, (database) => {
      database.createObjectStore("verses", { keyPath: "id" });
      database.createObjectStore("meta", { keyPath: "key" });
      database.createObjectStore("highlightsV12", { keyPath: "verseId" });
    });

    await putLegacyRows("highlightsV12", [
      highlightRow(4, 1),
      highlightRow(5, 2),
      highlightRow("junk", 3),
    ]);

    await expect(
      db.highlights.orderBy("updatedAt").toArray()
    ).resolves.toMatchObject([{ verseId: 4 }, { verseId: 5 }]);

    await expect(listStores()).resolves.toStrictEqual([
      "highlights",
      "meta",
      "trigrams",
      "verses",
    ]);
  });

  it("keeps verseId-keyed highlights untouched and drops staging", async () => {
    await openAt(1, (database) => {
      database.createObjectStore("verses", { keyPath: "id" });
      database.createObjectStore("meta", { keyPath: "key" });

      const highlights = database.createObjectStore("highlights", {
        keyPath: "verseId",
      });

      highlights.createIndex("updatedAt", "updatedAt");
      database.createObjectStore("highlightsV12", { keyPath: "verseId" });
    });

    const current = { ...highlightRow(6, 9), verseId: 6 };

    await putLegacyRows("highlights", [current]);
    await putLegacyRows("highlightsV12", [highlightRow(7, 1)]);

    await expect(
      db.highlights.orderBy("updatedAt").toArray()
    ).resolves.toStrictEqual([current]);

    await expect(listStores()).resolves.toStrictEqual([
      "highlights",
      "meta",
      "trigrams",
      "verses",
    ]);
  });
});
