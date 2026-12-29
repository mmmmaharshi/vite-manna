import { recordLastCrash } from "../../../shared/lib/persistence";
import type { ReaderSnapshot } from "../types";

const MAX_SNAPSHOT_CACHE_SIZE = 4;
const SNAPSHOT_CACHE_KEY = "manna.snapshot-cache";

const snapshotCache = new Map<string, ReaderSnapshot>();
let didLoadStored = false;
let pendingPersist: ReturnType<typeof setTimeout> | null = null;

const cacheKey = (book: number, chapter: number) => `${book}:${chapter}`;

const isRecord = (value: unknown): value is object =>
  typeof value === "object" && value !== null;

const isStoredVerse = (value: unknown) =>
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
  typeof value.text === "string";

const isStoredSnapshot = (value: unknown): value is ReaderSnapshot =>
  isRecord(value) &&
  "book" in value &&
  typeof value.book === "number" &&
  "chapters" in value &&
  Array.isArray(value.chapters) &&
  value.chapters.every((chapter) => typeof chapter === "number") &&
  "verses" in value &&
  Array.isArray(value.verses) &&
  value.verses.every(isStoredVerse) &&
  (!("chapter" in value) ||
    value.chapter === undefined ||
    typeof value.chapter === "number");

const persistSnapshots = () => {
  pendingPersist = null;

  try {
    localStorage.setItem(
      SNAPSHOT_CACHE_KEY,
      JSON.stringify([...snapshotCache.entries()])
    );
  } catch (error) {
    recordLastCrash("Snapshot cache write failed", String(error));
  }
};

const schedulePersistSnapshots = () => {
  if (pendingPersist !== null) {
    return;
  }

  pendingPersist = setTimeout(persistSnapshots, 0);
};

const loadStoredSnapshots = () => {
  if (didLoadStored) {
    return;
  }

  didLoadStored = true;

  try {
    const raw = localStorage.getItem(SNAPSHOT_CACHE_KEY);

    if (raw === null) {
      return;
    }

    const parsed: unknown = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
      return;
    }

    for (const entry of parsed) {
      if (
        Array.isArray(entry) &&
        entry.length === 2 &&
        typeof entry[0] === "string" &&
        isStoredSnapshot(entry[1]) &&
        entry[1].chapter !== undefined
      ) {
        snapshotCache.set(cacheKey(entry[1].book, entry[1].chapter), entry[1]);
      }
    }
  } catch (error) {
    recordLastCrash("Snapshot cache read failed", String(error));
  }
};

/**
 * Reads a cached chapter snapshot, if present.
 *
 * @param book - The book number.
 * @param chapter - The chapter number.
 * @returns The cached snapshot, or null on a miss.
 */
export const getCachedSnapshot = (book: number, chapter: number) => {
  loadStoredSnapshots();

  return snapshotCache.get(cacheKey(book, chapter)) ?? null;
};

/**
 * Stores a chapter snapshot, evicting the oldest entry when full.
 * Verses are immutable once seeded, so entries need no expiry and hits
 * return the shared frozen ref directly with no structuredClone.
 * Snapshots without a chapter (unknown book) are not cached.
 *
 * @param snapshot - The snapshot to cache.
 * @returns Nothing.
 */
export const cacheSnapshot = (snapshot: ReaderSnapshot) => {
  if (snapshot.chapter === undefined) {
    return;
  }

  loadStoredSnapshots();

  const key = cacheKey(snapshot.book, snapshot.chapter);

  if (
    !snapshotCache.has(key) &&
    snapshotCache.size >= MAX_SNAPSHOT_CACHE_SIZE
  ) {
    const oldest = snapshotCache.keys().next();

    if (!oldest.done) {
      snapshotCache.delete(oldest.value);
    }
  }

  const verses = [...(snapshot.verses ?? [])];

  Object.freeze(verses);

  const frozen: ReaderSnapshot = { ...snapshot, verses };

  Object.freeze(frozen);

  snapshotCache.set(key, frozen);
  schedulePersistSnapshots();
};

/**
 * Drops all cached snapshots (reseed paths; verses are otherwise immutable).
 *
 * @returns Nothing.
 */
export const clearSnapshotCache = () => {
  snapshotCache.clear();
  didLoadStored = true;

  if (pendingPersist !== null) {
    clearTimeout(pendingPersist);
    pendingPersist = null;
  }

  try {
    localStorage.removeItem(SNAPSHOT_CACHE_KEY);
  } catch (error) {
    recordLastCrash("Snapshot cache clear failed", String(error));
  }
};
