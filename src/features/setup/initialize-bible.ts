import {
  clearBibleSeed,
  isBibleSeeded,
  markBibleSeeded,
  putVerses,
} from "../../shared/bible";
import {
  buildTrigramIndex,
  clearSearchCache,
  resetTrigramIndex,
} from "../../shared/bible/bible-repository";
import { db } from "../../shared/bible/db";
import { recordLastCrash } from "../../shared/lib/persistence";
import { clearSnapshotCache } from "../reader/hooks/snapshot-cache";
import { parseBiblePayload, readBible } from "./bible-parser";

const BIBLE_URL = "/bible.json";

const SEED_CHUNK_SIZE = 1000;
const PARSED_PERCENT = 75;
const SAVED_PERCENT = 90;
const DOWNLOAD_TIMEOUT_MS = 120_000;

/**
 * Downloads the Bible JSON once, then stores it in IndexedDB in chunks.
 *
 * Response.json leaves Content-Encoding (br/gzip) to the platform. Chunks
 * commit serially through a promise chain, and each awaited commit is a yield
 * point, so no extra timer is needed.
 * shortcut: 1000-row transactions dodge the single 31k-row transaction iOS
 * Safari can abort; raise only after measuring a real device.
 *
 * Tries one transaction for all verses first (fewer commits, less total
 * I/O); iOS Safari can abort a single 31k-row transaction, so any failure
 * falls back to the 1000-row chunks that older installs already survive.
 * The seed flag is promoted only when the stored count matches the parsed
 * verses, so a half-written seed never reads as complete.
 *
 * @param onProgress - Receives download and save progress.
 * @returns True once the Bible is seeded.
 */
export const initializeBible = async (
  onProgress?: (progress: number | null) => void,
  options?: { signal?: AbortSignal }
) => {
  if (await isBibleSeeded()) {
    onProgress?.(100);

    return true;
  }

  // A stalled connection must not spin the progress screen forever: abort
  // after the timeout so the shell shows retry instead. The caller aborts via
  // options.signal on unmount or retry, so two seeds never overlap.
  const download = new AbortController();
  const timeoutId = setTimeout(() => {
    download.abort(new DOMException("Download timed out", "TimeoutError"));
  }, DOWNLOAD_TIMEOUT_MS);
  options?.signal?.addEventListener("abort", () => {
    clearTimeout(timeoutId);
    download.abort(options.signal?.reason);
  });

  let response: Response;

  try {
    response = await fetch(BIBLE_URL, { signal: download.signal });
  } finally {
    clearTimeout(timeoutId);
  }

  if (!response.ok) {
    throw new Error(`Failed to load Bible: ${response.status}`);
  }

  if (response.body === null) {
    throw new Error("Unable to read response stream");
  }

  const total = Number(response.headers.get("content-length")) || 0;

  onProgress?.(total > 0 ? 0 : null);

  const { chapterCounts, verses } = readBible(
    parseBiblePayload(await response.json())
  );

  onProgress?.(PARSED_PERCENT);

  if (chapterCounts.length === 0 || verses.length === 0) {
    throw new Error("Bible data is empty");
  }

  // WARNING: seed only after a good download and parse, or a failure destroys the old data.
  await clearBibleSeed();
  await resetTrigramIndex().catch((error: unknown) => {
    recordLastCrash("Trigram reset failed", String(error));
  });
  clearSnapshotCache();
  clearSearchCache();

  try {
    await putVerses(verses);
  } catch (singleError) {
    // Single-txn fast path failed (notably iOS Safari abort on 31k rows):
    // fall back to the 1000-row chunks older installs survive. The original
    // error is preserved when the fallback also fails.
    try {
      for (let start = 0; start < verses.length; start += SEED_CHUNK_SIZE) {
        const end = Math.min(start + SEED_CHUNK_SIZE, verses.length);

        // eslint-disable-next-line no-await-in-loop, react-doctor/async-await-in-loop -- chunks must commit serially
        await putVerses(verses.slice(start, end));
      }
    } catch (chunkError) {
      recordLastCrash("Bible seed failed", String(chunkError));
      throw chunkError instanceof Error ? chunkError : singleError;
    }
  }

  onProgress?.(SAVED_PERCENT);

  if ((await db.verses.count()) !== verses.length) {
    throw new Error("Bible seed incomplete");
  }

  await markBibleSeeded(chapterCounts);

  if (typeof window !== "undefined") {
    const onTrigramError = (error: unknown) => {
      recordLastCrash("Trigram build failed", String(error));
    };
    const idle = window.requestIdleCallback?.bind(window);

    if (idle === undefined) {
      window.setTimeout(
        () => void buildTrigramIndex().catch(onTrigramError),
        2000
      );
    } else {
      idle(() => void buildTrigramIndex().catch(onTrigramError));
    }
  }

  onProgress?.(100);

  return true;
};
