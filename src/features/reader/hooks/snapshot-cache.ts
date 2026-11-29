import type { ReaderSnapshot } from "../types";

const MAX_SNAPSHOT_CACHE_SIZE = 4;

const snapshotCache = new Map<string, ReaderSnapshot>();

const cacheKey = (book: number, chapter: number) => `${book}:${chapter}`;

/**
 * Reads a cached chapter snapshot, if present.
 *
 * @param book - The book number.
 * @param chapter - The chapter number.
 * @returns The cached snapshot, or null on a miss.
 */
export const getCachedSnapshot = (book: number, chapter: number) =>
  snapshotCache.get(cacheKey(book, chapter)) ?? null;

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
};

/**
 * Drops all cached snapshots (reseed paths; verses are otherwise immutable).
 *
 * @returns Nothing.
 */
export const clearSnapshotCache = () => {
  snapshotCache.clear();
};
