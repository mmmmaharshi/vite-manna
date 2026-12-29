import {
  highlightsBulkDelete,
  highlightsBulkPut,
  highlightsByUpdatedAt,
  highlightsClear,
  highlightsCount,
  highlightsDelete,
  highlightsIds,
  highlightsPage,
  highlightsPut,
  metaBulkDelete,
  metaBulkPut,
  metaClear,
  metaGet,
  metaPut,
  versesBulkPut,
  versesByRange,
  versesClear,
  versesCount,
  versesMatching,
} from "./indexed-db";

/**
 * A stored Bible verse.
 */
export interface BibleVerse {
  id: number;
  book: number;
  chapter: number;
  verse: number;
  text: string;
}

/**
 * A key-value metadata row.
 */
export interface MetaEntry {
  key: string;
  value: unknown;
}

/** `[book, chapterCount]` pairs in book order, stored under the `chapterCounts` meta key. */
export type ChapterCounts = Array<[number, number]>;

/** The product highlights in one color; rows carry the value so older installs
 * keep working with no migration.
 *
 * @remarks Kept as a named constant so the single color has one owner.
 */
export const DEFAULT_HIGHLIGHT_COLOR = "yellow";

export { closeDatabase } from "./indexed-db";

/**
 * A stored highlight.
 */
export interface Highlight {
  verseId: number;
  book: number;
  chapter: number;
  verse: number;
  text: string;
  color: string;
  createdAt: number;
  updatedAt: number;
}

/**
 * The local database behind the repository. Same table shapes the Dexie
 * version exposed, backed by raw IndexedDB.
 */
export const db = {
  highlights: {
    bulkDelete: highlightsBulkDelete,
    bulkPut: highlightsBulkPut,
    clear: highlightsClear,
    count: highlightsCount,
    delete: highlightsDelete,
    ids: highlightsIds,
    orderBy: (_index: string) => {
      let desc = false;
      let skip = 0;
      let take: number | undefined;

      const chain = {
        limit: (count: number) => {
          take = count;

          return chain;
        },
        offset: (count: number) => {
          skip = count;

          return chain;
        },
        newestFirst: () => {
          desc = true;

          return chain;
        },
        toArray: () => {
          if (desc && take !== undefined) {
            return highlightsPage(skip, take);
          }

          return highlightsByUpdatedAt().then((rows) =>
            desc ? [...rows].toReversed() : rows
          );
        },
      };

      return chain;
    },
    put: highlightsPut,
  },
  meta: {
    bulkDelete: metaBulkDelete,
    bulkPut: metaBulkPut,
    clear: metaClear,
    get: metaGet,
    put: metaPut,
  },
  verses: {
    bulkPut: versesBulkPut,
    clear: versesClear,
    count: versesCount,
    filter: (predicate: (row: BibleVerse) => boolean) => ({
      limit: (count: number) => ({
        toArray: () => versesMatching(predicate, count),
      }),
    }),
    where: (_index: string) => ({
      between: (lower: Array<number>, upper: Array<number>) => ({
        toArray: () => versesByRange(lower, upper),
      }),
    }),
  },
};
