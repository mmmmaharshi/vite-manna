import type { BibleVerse, Highlight, MetaEntry } from "./db";

const DB_NAME = "BibleDB";
const DB_VERSION = 19;

const VERSES_STORE = "verses";
const META_STORE = "meta";
const HIGHLIGHTS_STORE = "highlights";
const LEGACY_V12_STORE = "highlightsV12";
const LEGACY_HISTORY_STORE = "readingHistory";

const TRIGRAMS_STORE = "trigrams";

const TRIPLE_INDEX = "[book+chapter+verse]";
const UPDATED_AT_INDEX = "updatedAt";
const DEAD_VERSE_INDEXES = ["book", "[book+chapter]"];

const READWRITE = "readwrite";
const READONLY = "readonly";
const ABORT_MESSAGE = "BibleDB write aborted";

interface LegacyHighlightRow {
  book: number;
  chapter: number;
  color: string;
  createdAt: number;
  text: string;
  updatedAt: number;
  verse: number;
  verseId: number;
}

const isRecord = (value: unknown): value is object =>
  typeof value === "object" && value !== null;

const isMetaEntry = (value: unknown): value is MetaEntry =>
  isRecord(value) &&
  "key" in value &&
  typeof value.key === "string" &&
  "value" in value;

const isBibleVerse = (value: unknown): value is BibleVerse =>
  isRecord(value) &&
  "id" in value &&
  typeof value.id === "number" &&
  "book" in value &&
  typeof value.book === "number" &&
  "chapter" in value &&
  typeof value.chapter === "number" &&
  "verse" in value &&
  typeof value.verse === "number" &&
  "text" in value &&
  typeof value.text === "string" &&
  (!("textSearch" in value) || typeof value.textSearch === "string");

const isHighlight = (value: unknown): value is Highlight =>
  isRecord(value) &&
  "verseId" in value &&
  typeof value.verseId === "number" &&
  "book" in value &&
  typeof value.book === "number" &&
  "chapter" in value &&
  typeof value.chapter === "number" &&
  "verse" in value &&
  typeof value.verse === "number" &&
  "text" in value &&
  typeof value.text === "string" &&
  "color" in value &&
  typeof value.color === "string" &&
  "createdAt" in value &&
  typeof value.createdAt === "number" &&
  "updatedAt" in value &&
  typeof value.updatedAt === "number";

const isTrigramRow = (value: unknown): value is TrigramRow =>
  isRecord(value) &&
  "trigram" in value &&
  typeof value.trigram === "string" &&
  "ids" in value &&
  Array.isArray(value.ids) &&
  value.ids.every((id) => typeof id === "number");

const isMigratableRow = (value: unknown): value is LegacyHighlightRow => {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  if (!("verseId" in value) || !("updatedAt" in value)) {
    return false;
  }

  return Number.isInteger(value.verseId) && Number.isInteger(value.updatedAt);
};

const dedupeHighlights = (rows: Array<unknown>) => {
  const latest = new Map<number, LegacyHighlightRow>();

  for (const row of rows) {
    if (!isMigratableRow(row)) {
      continue;
    }

    const prev = latest.get(row.verseId);

    if (prev === undefined || row.updatedAt > prev.updatedAt) {
      latest.set(row.verseId, row);
    }
  }

  return [...latest.values()].map((row) => ({
    book: row.book,
    chapter: row.chapter,
    color: row.color,
    createdAt: row.createdAt,
    text: row.text,
    updatedAt: row.updatedAt,
    verse: row.verse,
    verseId: row.verseId,
  }));
};

const createFinalHighlights = (db: IDBDatabase) => {
  const store = db.createObjectStore(HIGHLIGHTS_STORE, { keyPath: "verseId" });

  store.createIndex(UPDATED_AT_INDEX, UPDATED_AT_INDEX);
};

const ensureVerseStore = (db: IDBDatabase, tx: IDBTransaction) => {
  const store = db.objectStoreNames.contains(VERSES_STORE)
    ? tx.objectStore(VERSES_STORE)
    : db.createObjectStore(VERSES_STORE, { keyPath: "id" });

  for (const dead of DEAD_VERSE_INDEXES) {
    if (store.indexNames.contains(dead)) {
      store.deleteIndex(dead);
    }
  }

  if (!store.indexNames.contains(TRIPLE_INDEX)) {
    store.createIndex(TRIPLE_INDEX, ["book", "chapter", "verse"]);
  }
};

const migrateHighlights = (db: IDBDatabase, tx: IDBTransaction) => {
  if (
    db.objectStoreNames.contains(HIGHLIGHTS_STORE) &&
    tx.objectStore(HIGHLIGHTS_STORE).keyPath === "verseId"
  ) {
    const store = tx.objectStore(HIGHLIGHTS_STORE);

    if (!store.indexNames.contains(UPDATED_AT_INDEX)) {
      store.createIndex(UPDATED_AT_INDEX, UPDATED_AT_INDEX);
    }

    if (db.objectStoreNames.contains(LEGACY_V12_STORE)) {
      db.deleteObjectStore(LEGACY_V12_STORE);
    }

    return;
  }

  const source = db.objectStoreNames.contains(HIGHLIGHTS_STORE)
    ? HIGHLIGHTS_STORE
    : LEGACY_V12_STORE;

  if (!db.objectStoreNames.contains(source)) {
    createFinalHighlights(db);

    return;
  }

  const request = tx.objectStore(source).getAll();

  request.addEventListener("success", () => {
    const rows = dedupeHighlights(request.result);

    if (db.objectStoreNames.contains(HIGHLIGHTS_STORE)) {
      db.deleteObjectStore(HIGHLIGHTS_STORE);
    }

    if (db.objectStoreNames.contains(LEGACY_V12_STORE)) {
      db.deleteObjectStore(LEGACY_V12_STORE);
    }

    createFinalHighlights(db);

    const store = tx.objectStore(HIGHLIGHTS_STORE);

    for (const row of rows) {
      store.put(row);
    }
  });
};

const upgradeDatabase = (db: IDBDatabase, tx: IDBTransaction) => {
  ensureVerseStore(db, tx);

  if (!db.objectStoreNames.contains(META_STORE)) {
    db.createObjectStore(META_STORE, { keyPath: "key" });
  }

  if (!db.objectStoreNames.contains(TRIGRAMS_STORE)) {
    db.createObjectStore(TRIGRAMS_STORE, { keyPath: "trigram" });
  }

  if (db.objectStoreNames.contains(LEGACY_HISTORY_STORE)) {
    db.deleteObjectStore(LEGACY_HISTORY_STORE);
  }

  migrateHighlights(db, tx);
};

let connection: Promise<IDBDatabase> | null = null;

const openDatabase = () => {
  if (connection === null) {
    const { promise, resolve, reject } = Promise.withResolvers<IDBDatabase>();
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.addEventListener("upgradeneeded", () => {
      const db = request.result;
      const tx = request.transaction;

      if (tx === null) {
        throw new Error("BibleDB upgrade started without a transaction");
      }

      upgradeDatabase(db, tx);
    });
    request.addEventListener("success", () => {
      resolve(request.result);
    });
    request.addEventListener("error", () => {
      reject(request.error);
    });
    connection = promise;
  }

  return connection;
};

/**
 * Closes the shared connection so tests can delete or rebuild the database.
 *
 * @returns Nothing.
 */
export const closeDatabase = () => {
  const current = connection;

  connection = null;

  if (current !== null) {
    void current.then((db) => db.close());
  }
};

const commit = (tx: IDBTransaction) => {
  const { promise, resolve, reject } = Promise.withResolvers<undefined>();

  tx.addEventListener("complete", () => {
    resolve(undefined);
  });
  tx.addEventListener("error", () => {
    reject(tx.error);
  });
  tx.addEventListener("abort", () => {
    reject(tx.error ?? new Error(ABORT_MESSAGE));
  });

  return promise;
};

const writeRows = (
  storeName: string,
  rows: Array<BibleVerse | Highlight | MetaEntry>
) =>
  openDatabase().then((db) => {
    const tx = db.transaction(storeName, READWRITE);
    const store = tx.objectStore(storeName);

    for (const row of rows) {
      store.put(row);
    }

    return commit(tx);
  });

/**
 * Reads one meta row by key.
 *
 * @param key - The meta key.
 * @returns The entry, or undefined when missing.
 */
export const metaGet = (key: string) =>
  openDatabase().then((db) => {
    const { promise, resolve, reject } = Promise.withResolvers<
      MetaEntry | undefined
    >();

    const request = db
      .transaction(META_STORE, READONLY)
      .objectStore(META_STORE)
      .get(key);

    request.addEventListener("success", () => {
      const result: unknown = request.result;

      resolve(isMetaEntry(result) ? result : undefined);
    });
    request.addEventListener("error", () => {
      reject(request.error);
    });

    return promise;
  });

/**
 * Stores one meta row, replacing any previous value.
 *
 * @param entry - The entry to store.
 * @returns A promise that resolves once the write commits.
 */
export const metaPut = (entry: MetaEntry) => writeRows(META_STORE, [entry]);

/**
 * Stores meta rows in one transaction.
 *
 * @param entries - The entries to store.
 * @returns A promise that resolves once the write commits.
 */
export const metaBulkPut = (entries: Array<MetaEntry>) =>
  writeRows(META_STORE, entries);

/**
 * Deletes meta rows by key.
 *
 * @param keys - The keys to delete.
 * @returns A promise that resolves once the write commits.
 */
export const metaBulkDelete = (keys: Array<string>) =>
  openDatabase().then((db) => {
    const tx = db.transaction(META_STORE, READWRITE);
    const store = tx.objectStore(META_STORE);

    for (const key of keys) {
      store.delete(key);
    }

    return commit(tx);
  });

/**
 * Clears the meta store.
 *
 * @returns A promise that resolves once the write commits.
 */
export const metaClear = () =>
  openDatabase().then((db) => {
    const tx = db.transaction(META_STORE, READWRITE);

    tx.objectStore(META_STORE).clear();

    return commit(tx);
  });

/**
 * Stores verses in one transaction, replacing rows with the same id.
 *
 * @param rows - The verses to store.
 * @returns A promise that resolves once the write commits.
 */
export const versesBulkPut = (rows: Array<BibleVerse>) =>
  writeRows(VERSES_STORE, rows);

/**
 * Clears the verses store.
 *
 * @returns A promise that resolves once the write commits.
 */
export const versesClear = () =>
  openDatabase().then((db) => {
    const tx = db.transaction(VERSES_STORE, READWRITE);

    tx.objectStore(VERSES_STORE).clear();

    return commit(tx);
  });

/**
 * Counts the stored verses.
 *
 * @returns The verse count.
 */
export const versesCount = () =>
  openDatabase().then((db) => {
    const { promise, resolve, reject } = Promise.withResolvers<number>();

    const request = db
      .transaction(VERSES_STORE, READONLY)
      .objectStore(VERSES_STORE)
      .count();

    request.addEventListener("success", () => {
      resolve(request.result);
    });
    request.addEventListener("error", () => {
      reject(request.error);
    });

    return promise;
  });

/**
 * Reads every verse whose compound key falls in the range, in index order.
 *
 * @param lower - The inclusive lower `[book, chapter, verse]` bound.
 * @param upper - The inclusive upper bound.
 * @returns The matching verses.
 */
export const versesByRange = (lower: Array<number>, upper: Array<number>) =>
  openDatabase().then((db) => {
    const { promise, resolve, reject } =
      Promise.withResolvers<Array<BibleVerse>>();

    const request = db
      .transaction(VERSES_STORE, READONLY)
      .objectStore(VERSES_STORE)
      .index(TRIPLE_INDEX)
      .getAll(IDBKeyRange.bound(lower, upper));

    request.addEventListener("success", () => {
      resolve(request.result);
    });
    request.addEventListener("error", () => {
      reject(request.error);
    });

    return promise;
  });

/**
 * Scans verses in key order, collecting up to `limit` rows that match.
 *
 * @param predicate - The row test.
 * @param limit - The maximum rows to collect.
 * @param options - Optional abort signal; aborts the scan per chunk.
 * @returns The matching verses.
 */
export const versesMatching = (
  predicate: (row: BibleVerse) => boolean,
  limit: number,
  options?: { signal?: AbortSignal }
) =>
  openDatabase().then((db) => {
    const { promise, resolve, reject } =
      Promise.withResolvers<Array<BibleVerse>>();

    const signal = options?.signal;

    if (signal?.aborted) {
      reject(signal.reason ?? new DOMException("Aborted", "AbortError"));

      return promise;
    }

    const matches: Array<BibleVerse> = [];
    let scanned = 0;
    let settled = false;

    const tx = db.transaction(VERSES_STORE, READONLY);
    const request = tx.objectStore(VERSES_STORE).openCursor();

    const abort = () => {
      if (settled) {
        return;
      }

      settled = true;

      try {
        tx.abort();
      } catch {
        // WARNING: abort() throws on a finished transaction; rejection below still ends the search.
      }

      reject(signal?.reason ?? new DOMException("Aborted", "AbortError"));
    };

    signal?.addEventListener("abort", abort, { once: true });

    request.addEventListener("success", () => {
      if (settled || signal?.aborted) {
        abort();

        return;
      }

      const cursor = request.result;

      if (cursor === null || matches.length >= limit) {
        settled = true;
        signal?.removeEventListener("abort", abort);
        resolve(matches);

        return;
      }

      const value: unknown = cursor.value;

      if (isBibleVerse(value) && predicate(value)) {
        matches.push(value);
      }

      scanned += 1;

      if (scanned % 200 === 0 && signal?.aborted) {
        abort();

        return;
      }

      cursor.continue();
    });
    request.addEventListener("error", () => {
      if (settled) {
        return;
      }

      settled = true;
      signal?.removeEventListener("abort", abort);
      reject(request.error);
    });

    return promise;
  });

/**
 * Stores one highlight, replacing the highlight for the same verse.
 *
 * @param row - The highlight to store.
 * @returns A promise that resolves once the write commits.
 */
export const highlightsPut = (row: Highlight) =>
  writeRows(HIGHLIGHTS_STORE, [row]);

/**
 * Removes the highlight for a verse.
 *
 * @param verseId - The verse id.
 * @returns A promise that resolves once the write commits.
 */
export const highlightsDelete = (verseId: number) =>
  openDatabase().then((db) => {
    const tx = db.transaction(HIGHLIGHTS_STORE, READWRITE);

    tx.objectStore(HIGHLIGHTS_STORE).delete(verseId);

    return commit(tx);
  });

/**
 * Stores highlights in one transaction.
 *
 * @param rows - The highlights to store.
 * @returns A promise that resolves once the write commits.
 */
export const highlightsBulkPut = (rows: Array<Highlight>) =>
  writeRows(HIGHLIGHTS_STORE, rows);

/**
 * Deletes highlights by verse id in one transaction.
 *
 * @param verseIds - The verse ids to delete.
 * @returns A promise that resolves once the write commits.
 */
export const highlightsBulkDelete = (verseIds: Array<number>) =>
  openDatabase().then((db) => {
    const tx = db.transaction(HIGHLIGHTS_STORE, READWRITE);
    const store = tx.objectStore(HIGHLIGHTS_STORE);

    for (const verseId of verseIds) {
      store.delete(verseId);
    }

    return commit(tx);
  });

/**
 * Clears the highlights store.
 *
 * @returns A promise that resolves once the write commits.
 */
export const highlightsClear = () =>
  openDatabase().then((db) => {
    const tx = db.transaction(HIGHLIGHTS_STORE, READWRITE);

    tx.objectStore(HIGHLIGHTS_STORE).clear();

    return commit(tx);
  });

/**
 * Counts the stored highlights.
 *
 * @returns The highlight count.
 */
export const highlightsCount = () =>
  openDatabase().then((db) => {
    const { promise, resolve, reject } = Promise.withResolvers<number>();

    const request = db
      .transaction(HIGHLIGHTS_STORE, READONLY)
      .objectStore(HIGHLIGHTS_STORE)
      .count();

    request.addEventListener("success", () => {
      resolve(request.result);
    });
    request.addEventListener("error", () => {
      reject(request.error);
    });

    return promise;
  });

/**
 * Lists highlight rows newest first without materializing the full index.
 *
 * @param offset - The rows to skip from the newest end.
 * @param limit - The maximum rows to collect.
 * @returns The window, newest first.
 */
export const highlightsPage = (offset: number, limit: number) =>
  openDatabase().then((db) => {
    const { promise, resolve, reject } =
      Promise.withResolvers<Array<Highlight>>();

    const rows: Array<Highlight> = [];

    let advanced = offset <= 0;

    const request = db
      .transaction(HIGHLIGHTS_STORE, READONLY)
      .objectStore(HIGHLIGHTS_STORE)
      .index(UPDATED_AT_INDEX)
      .openCursor(null, "prev");

    request.addEventListener("success", () => {
      const cursor = request.result;

      if (cursor === null || rows.length >= limit) {
        resolve(rows);

        return;
      }

      if (!advanced) {
        advanced = true;
        cursor.advance(offset);

        return;
      }

      const value: unknown = cursor.value;

      if (isHighlight(value)) {
        rows.push(value);
      }

      cursor.continue();
    });
    request.addEventListener("error", () => {
      reject(request.error);
    });

    return promise;
  });

/** A trigram posting row: the trigram and the verse ids containing it. */
export interface TrigramRow {
  trigram: string;
  ids: Array<number>;
}

/**
 * Stores trigram postings in one transaction, replacing rows by trigram.
 *
 * @param rows - The postings to store.
 * @returns A promise that resolves once the write commits.
 */
export const trigramsBulkPut = (rows: Array<TrigramRow>) =>
  openDatabase().then((db) => {
    const tx = db.transaction(TRIGRAMS_STORE, READWRITE);
    const store = tx.objectStore(TRIGRAMS_STORE);

    for (const row of rows) {
      store.put(row);
    }

    return commit(tx);
  });

/**
 * Reads one trigram posting.
 *
 * @param trigram - The trigram key.
 * @returns The posting, or undefined when the index lacks it.
 */
export const trigramsGet = (trigram: string) =>
  openDatabase().then((db) => {
    const { promise, resolve, reject } = Promise.withResolvers<
      TrigramRow | undefined
    >();

    const request = db
      .transaction(TRIGRAMS_STORE, READONLY)
      .objectStore(TRIGRAMS_STORE)
      .get(trigram);

    request.addEventListener("success", () => {
      const result: unknown = request.result;

      resolve(isTrigramRow(result) ? result : undefined);
    });
    request.addEventListener("error", () => {
      reject(request.error);
    });

    return promise;
  });

/**
 * Counts the stored trigram postings.
 *
 * @returns The posting count.
 */
export const trigramsCount = () =>
  openDatabase().then((db) => {
    const { promise, resolve, reject } = Promise.withResolvers<number>();

    const request = db
      .transaction(TRIGRAMS_STORE, READONLY)
      .objectStore(TRIGRAMS_STORE)
      .count();

    request.addEventListener("success", () => {
      resolve(request.result);
    });
    request.addEventListener("error", () => {
      reject(request.error);
    });

    return promise;
  });

/**
 * Clears the trigram store.
 *
 * @returns A promise that resolves once the write commits.
 */
export const trigramsClear = () =>
  openDatabase().then((db) => {
    const tx = db.transaction(TRIGRAMS_STORE, READWRITE);

    tx.objectStore(TRIGRAMS_STORE).clear();

    return commit(tx);
  });

const getOneVerse = (store: IDBObjectStore, id: number) => {
  const { promise, resolve, reject } = Promise.withResolvers<
    BibleVerse | undefined
  >();
  const request = store.get(id);

  request.addEventListener("success", () => {
    const result: unknown = request.result;

    resolve(isBibleVerse(result) ? result : undefined);
  });
  request.addEventListener("error", () => {
    reject(request.error);
  });

  return promise;
};

export const versesBulkGet = (ids: Array<number>) =>
  openDatabase().then(async (db) => {
    if (ids.length === 0) {
      return [];
    }

    const store = db
      .transaction(VERSES_STORE, READONLY)
      .objectStore(VERSES_STORE);
    const found: Array<BibleVerse> = [];

    for (const row of await Promise.all(
      ids.map((id) => getOneVerse(store, id))
    )) {
      if (row !== undefined) {
        found.push(row);
      }
    }

    return found;
  });

/**
 * Streams every verse in key order, one chunk at a time, in a single cursor
 * pass. The callback must be synchronous; it runs once per full chunk plus
 * once for the final partial chunk.
 *
 * @param chunkSize - The rows per callback.
 * @param onChunk - Receives each chunk in key order.
 * @returns A promise that resolves once the cursor is exhausted.
 */
export const versesEachChunk = (
  chunkSize: number,
  onChunk: (rows: Array<BibleVerse>) => void
) =>
  openDatabase().then((db) => {
    const { promise, resolve, reject } = Promise.withResolvers<void>();

    let batch: Array<BibleVerse> = [];

    const request = db
      .transaction(VERSES_STORE, READONLY)
      .objectStore(VERSES_STORE)
      .openCursor();

    request.addEventListener("success", () => {
      const cursor = request.result;

      if (cursor === null) {
        if (batch.length > 0) {
          onChunk(batch);
        }

        resolve();

        return;
      }

      const value: unknown = cursor.value;

      if (isBibleVerse(value)) {
        batch.push(value);
      }

      if (batch.length >= chunkSize) {
        const full = batch;

        batch = [];
        onChunk(full);
      }

      cursor.continue();
    });
    request.addEventListener("error", () => {
      reject(request.error);
    });

    return promise;
  });

/**
 * Lists every highlight in `updatedAt` order.
 *
 * @returns The highlights, oldest first.
 */
export const highlightsByUpdatedAt = () =>
  openDatabase().then((db) => {
    const { promise, resolve, reject } =
      Promise.withResolvers<Array<Highlight>>();

    const request = db
      .transaction(HIGHLIGHTS_STORE, READONLY)
      .objectStore(HIGHLIGHTS_STORE)
      .index(UPDATED_AT_INDEX)
      .getAll();

    request.addEventListener("success", () => {
      resolve(request.result);
    });
    request.addEventListener("error", () => {
      reject(request.error);
    });

    return promise;
  });
